import { randomInt } from 'node:crypto';
import { matchName, MAX_WHO_WROTE_CARDS, nameKey, SubmissionValueSchema, type AboutPlayer, type BeforeAnswer } from '@party/contracts';
import type { StageRun } from '../../generated/prisma/client.js';
import type { GameDefinition, StageDefinition } from '../definition.js';
import { allStages } from '../graph.js';
import type { Transaction } from '../model.js';
import type { Award } from '../teams/teams.js';
import { moreCards, readWhoWrote, uploaded, type WhoWroteState } from './who-wrote.js';

/**
 * Quiz about a player (the `aboutplayer` scene in definition.ts). Answers people gave about themselves (typed in the
 * scene's writing rounds, or given before the game) become cards: a card asks its question about its person, and
 * everyone else picks that person's own answer among other people's answers to the same question. Like Who wrote this?
 * (who-wrote.ts), each card is its own run of the scene and Next opens the scene again for the next card; the run
 * state is the same, plus each card's `options` (answer ids, the card's own among them), picked and shuffled once.
 *
 * A card's person is the player who typed it, or for an answer given before the game the player with that name
 * (`matched`), else the person from the file (never a player: nobody sits out, nobody earns for them).
 */
type AboutStage = Extract<StageDefinition, { kind: 'aboutplayer' }>;
interface Answer { id: string; text: string; subjectId: string; playerId: string | null; question: string; group: string; name?: string }

const shuffle = <T>(list: T[]) => { for (let at = list.length - 1; at > 0; at--) { const other = randomInt(at + 1); [list[at], list[other]] = [list[other]!, list[at]!]; } return list; };
const promptOf = (definition: GameDefinition | null, nodeKey: string, stageKey: string) => {
  const stage = definition && allStages(definition).find(entry => entry.nodeKey === nodeKey && entry.stage.key === stageKey)?.stage;
  return stage && 'prompt' in stage && typeof stage.prompt === 'string' ? stage.prompt : '';
};

/** Typed answers from the given runs (or with the given ids), with the question their round asked (with the game's definition). */
async function typed(tx: Transaction, definition: GameDefinition | null, where: { runIds: string[] } | { ids: string[] }): Promise<Answer[]> {
  const rows = await tx.submission.findMany({ where: 'ids' in where ? { id: { in: where.ids } } : { stageRunId: { in: where.runIds }, slotKey: 'answer', playerId: { not: null } },
    select: { id: true, playerId: true, value: true, stageRunId: true }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }] });
  const runs = new Map((await tx.stageRun.findMany({ where: { id: { in: [...new Set(rows.map(row => row.stageRunId))] } }, select: { id: true, nodeKey: true, stageKey: true } })).map(run => [run.id, run]));
  return rows.flatMap(row => {
    const value = SubmissionValueSchema.safeParse(row.value); const run = runs.get(row.stageRunId);
    if (!row.playerId || !run || !value.success || value.data.kind !== 'text') return [];
    return [{ id: row.id, text: value.data.text, subjectId: row.playerId, playerId: row.playerId, question: promptOf(definition, run.nodeKey, run.stageKey), group: run.id }];
  });
}
/** Answers given before the game, each about its player (`matched`) or its own person. */
const given = (list: BeforeAnswer[], matched: Record<string, string> | undefined, fallback: string): Answer[] => list.map(answer => {
  const playerId = matched?.[answer.personId] ?? null;
  return { id: answer.id, text: answer.text, subjectId: playerId ?? answer.personId, playerId, question: answer.question || fallback,
    group: `q:${nameKey(answer.question)}`, ...(playerId ? {} : { name: answer.name }) };
});

/**
 * The cards as the scene opens: every answer that has at least one other person's answer to the same question to mix
 * it with, shuffled, at most MAX_WHO_WROTE_CARDS; each with `choices` options at most. `previous`: the run of the card
 * before, when the scene goes on.
 */
export async function openAboutPlayer(tx: Transaction, sessionId: string, definition: GameDefinition, stage: AboutStage, previous: StageRun | null): Promise<WhoWroteState> {
  const before = previous ? readWhoWrote(previous.presentation) : null;
  if (before && moreCards(before)) return { ...before, index: before.index + 1 };
  const sources: string[] = [];
  for (const source of stage.sources) {
    const run = await tx.stageRun.findFirst({ where: { sessionId, nodeKey: source.nodeKey, stageKey: source.stageKey }, orderBy: { number: 'desc' }, select: { id: true } });
    if (run) sources.push(run.id);
  }
  const answers = sources.length ? await typed(tx, definition, { runIds: sources }) : [];
  const matched: Record<string, string> = {};
  if (stage.beforeGame) {
    const list = await uploaded(tx, sessionId);
    const players = await tx.sessionPlayer.findMany({ where: { sessionId, leftAt: null }, select: { id: true, displayName: true }, orderBy: { joinedAt: 'asc' } });
    for (const answer of list) if (!matched[answer.personId]) { const player = matchName(answer.name, players); if (player) matched[answer.personId] = player.id; }
    answers.push(...given(list, matched, stage.prompt));
  }
  const groups = new Map<string, Answer[]>();
  for (const answer of answers) groups.set(answer.group, [...groups.get(answer.group) ?? [], answer]);
  const options: Record<string, string[]> = {};
  for (const answer of answers) {
    // Other people's answers to the same question, each text once and never the same as this one.
    const texts = new Set([nameKey(answer.text)]); const others: string[] = [];
    for (const other of shuffle([...groups.get(answer.group)!])) {
      if (other.subjectId === answer.subjectId || texts.has(nameKey(other.text))) continue;
      texts.add(nameKey(other.text)); others.push(other.id);
      if (others.length >= stage.choices - 1) break;
    }
    if (others.length) options[answer.id] = shuffle([answer.id, ...others]);
  }
  const cards = shuffle(Object.keys(options)).slice(0, MAX_WHO_WROTE_CARDS);
  return { sources, cards, index: 0, options: Object.fromEntries(cards.map(id => [id, options[id]!])), ...(Object.keys(matched).length ? { matched } : {}) };
}

/** The card on show and its options, in their order. Null when there is none (or one of its answers is gone). */
async function cardOf(tx: Transaction, sessionId: string, definition: GameDefinition | null, stage: AboutStage, state: WhoWroteState): Promise<{ card: Answer; options: Answer[]; answerIndex: number } | null> {
  const id = state.cards[state.index]; const ids = id ? state.options?.[id] : undefined;
  if (!id || !ids) return null;
  const found = new Map((await typed(tx, definition, { ids })).map(answer => [answer.id, answer]));
  if (found.size < ids.length) for (const answer of given((await uploaded(tx, sessionId)).filter(entry => ids.includes(entry.id)), state.matched, stage.prompt)) found.set(answer.id, answer);
  const options = ids.map(option => found.get(option));
  const card = found.get(id);
  return card && options.every(Boolean) ? { card, options: options as Answer[], answerIndex: ids.indexOf(id) } : null;
}

/** Who answers this card: every player in the room except its person. */
export async function aboutPlayerEligible(tx: Transaction, sessionId: string, definition: GameDefinition, stage: AboutStage, state: WhoWroteState, playerIds: string[]): Promise<string[]> {
  const found = await cardOf(tx, sessionId, definition, stage, state);
  return found ? playerIds.filter(id => id !== found.card.playerId) : [];
}

/** A pick: one of the card's options. */
export function checkPick(run: StageRun, index: number): boolean {
  const state = readWhoWrote(run.presentation); const id = state?.cards[state.index];
  return Boolean(id && index < (state?.options?.[id]?.length ?? 0));
}

/** What one screen sees of the card on show: the right option only once revealed, or to the person themselves. */
export async function aboutPlayerView(tx: Transaction, run: StageRun, definition: GameDefinition, stage: AboutStage, viewer: string | null, revealed: boolean): Promise<AboutPlayer | null> {
  const state = readWhoWrote(run.presentation); if (!state) return null;
  const found = await cardOf(tx, run.sessionId, definition, stage, state); if (!found) return null;
  const own = viewer !== null && viewer === found.card.playerId;
  return { index: state.index, total: state.cards.length, subjectId: found.card.subjectId, ...(found.card.name ? { name: found.card.name } : {}), question: found.card.question,
    options: found.options.map(option => option.text), ...(own ? { own: true as const } : {}), ...(revealed || own ? { answerIndex: found.answerIndex } : {}) };
}

/** The picks on a card, in the order they came in. */
async function picksOn(tx: Transaction, runId: string) {
  const rows = await tx.submission.findMany({ where: { stageRunId: runId, slotKey: 'answer' }, select: { id: true, playerId: true, value: true }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }] });
  return rows.flatMap(row => { const value = SubmissionValueSchema.safeParse(row.value); return row.playerId && value.success && value.data.kind === 'pick' ? [{ id: row.id, playerId: row.playerId, index: value.data.index }] : []; });
}
export async function aboutPlayerReveal(tx: Transaction, run: StageRun, stage: AboutStage) {
  const state = readWhoWrote(run.presentation); const found = state ? await cardOf(tx, run.sessionId, null, stage, state) : null;
  if (!found) return null;
  return { kind: 'aboutPlayer' as const, answerIndex: found.answerIndex, picks: (await picksOn(tx, run.id)).map(({ playerId, index }) => ({ playerId, index })) };
}

/**
 * At the reveal: points for each right pick, and for the card's person per player who knew them (only a person who
 * is a player in the room). Keys per card, so a card pays once.
 */
export async function aboutPlayerAwards(tx: Transaction, run: StageRun, stage: AboutStage): Promise<Award[]> {
  const state = readWhoWrote(run.presentation); const found = state ? await cardOf(tx, run.sessionId, null, stage, state) : null;
  if (!found) return [];
  const right = (await picksOn(tx, run.id)).filter(pick => pick.index === found.answerIndex);
  const awards: Award[] = right.map(pick => ({ playerId: pick.playerId, amountMilli: BigInt(stage.awardMilli), stageRunId: run.id, awardKey: `answer:${pick.id}`, reason: 'Knew the answer' }));
  if (right.length && found.card.playerId) awards.push({ playerId: found.card.playerId, amountMilli: BigInt(stage.knownMilli) * BigInt(right.length), stageRunId: run.id, awardKey: `known:${run.id}`, reason: `Known by ${right.length}` });
  return awards.filter(award => award.amountMilli > 0n);
}
