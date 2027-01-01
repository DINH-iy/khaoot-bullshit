import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { BeforeAnswerSchema, GameIdSchema, MAX_ABOUT_OPTIONS, matchName, MAX_WHO_WROTE_CARDS, SubmissionValueSchema, type BeforeAnswer, type ShownAnswers, type WhoWrote } from '@party/contracts';
import type { PrismaClient, StageRun } from '../../generated/prisma/client.js';
import { GameDefinitionSchema, type StageDefinition } from '../definition.js';
import { allStages } from '../graph.js';
import type { Transaction } from '../model.js';
import type { Award } from '../teams/teams.js';
import { cardContent } from './answers.js';

/**
 * Who wrote this? (the `whowrote` scene in definition.ts). Each card is its own run of the scene: everyone but the
 * card's author guesses who wrote it, the run closes (timer or host), the host reveals the author, and Next opens the
 * scene again for the following card. The cards are picked and shuffled once, as the first card opens, and every run
 * carries them on (`whoWrote` in the run's presentation), with the index of its own card.
 *
 * A card is an answer from one of the scene's rounds (a submission) or, with `beforeGame`, an answer given before the
 * game that the host uploaded in the room (the room's `beforeAnswers`). An uploaded answer's author is the player with
 * that name (`matched`, fixed as the scene opens), else the person themselves: one of the names to pick, never a player.
 */
type WhoWroteStage = Extract<StageDefinition, { kind: 'whowrote' }>;
// The run state is shared with the quiz about a player (about-player.ts), which adds each card's `options`, and Most
// likely to… (most-likely.ts), which keeps each card's statement in `texts`.
const WhoWroteStateSchema = z.object({ whoWrote: z.object({ sources: z.array(GameIdSchema), cards: z.array(GameIdSchema).max(MAX_WHO_WROTE_CARDS), index: z.number().int().min(0),
  matched: z.record(z.string(), GameIdSchema).optional(), options: z.record(z.string(), z.array(GameIdSchema).min(2).max(MAX_ABOUT_OPTIONS)).optional(),
  // Most likely to… (most-likely.ts): each card's statement.
  texts: z.record(z.string(), z.string().max(2000)).optional() }).strict() }).passthrough();
export type WhoWroteState = z.infer<typeof WhoWroteStateSchema>['whoWrote'];
interface Card { id: string; content: ShownAnswers['entries'][number]['content']; authorId: string; playerId: string | null; question?: string; person?: { id: string; name: string } }

export function readWhoWrote(presentation: unknown): WhoWroteState | null {
  const state = WhoWroteStateSchema.safeParse(presentation);
  return state.success ? state.data.whoWrote : null;
}
/** Whether another card follows this run's card. */
export const moreCards = (state: WhoWroteState | null) => Boolean(state && state.index + 1 < state.cards.length);
/** Whether this run is the scene's last card (or the scene had none): its rounds may get their names now. */
export const lastCard = (state: WhoWroteState) => state.index + 1 >= state.cards.length;
/** A run that goes on with the scene's next card: it has no round card or intro of its own (the first card had them). */
export const laterCard = (presentation: unknown) => (readWhoWrote(presentation)?.index ?? 0) > 0;

const AnswersSchema = z.array(BeforeAnswerSchema);
/**
 * The answers given before the game that this room plays: those the host uploaded or picked in the room, else the
 * library spreadsheet the scene comes with (`answersFile`).
 */
export async function uploaded(tx: Transaction, sessionId: string): Promise<BeforeAnswer[]> {
  const session = await tx.gameSession.findUnique({ where: { id: sessionId }, select: { state: true, gameVersion: { select: { definition: true } } } });
  const list = AnswersSchema.safeParse((session?.state as { beforeAnswers?: unknown } | null)?.beforeAnswers);
  if (list.success && list.data.length) return list.data;
  const file = session ? sceneSheet(session.gameVersion.definition) : null;
  return file ? sheetAnswers(tx, file) : [];
}
/** The library spreadsheet a game's Who wrote this? scene comes with, if any. */
function sceneSheet(definition: unknown): string | null {
  const parsed = GameDefinitionSchema.safeParse(definition);
  if (!parsed.success) return null;
  for (const { stage } of allStages(parsed.data)) if ((stage.kind === 'whowrote' || stage.kind === 'aboutplayer') && stage.beforeGame && stage.answersFile) return stage.answersFile;
  return null;
}
/** The answers in a library spreadsheet (none once it was removed from the library). */
export async function sheetAnswers(tx: Pick<Transaction, 'gameMedia'>, id: string): Promise<BeforeAnswer[]> {
  return (await librarySheet(tx, id))?.answers ?? [];
}
/** A library spreadsheet of answers: its name and its answers. Null: not one, or removed. */
export async function librarySheet(tx: Pick<Transaction, 'gameMedia'>, id: string): Promise<{ name: string; answers: BeforeAnswer[] } | null> {
  const row = await tx.gameMedia.findFirst({ where: { id, kind: 'SHEET', removedAt: null }, select: { name: true, answers: true } });
  const list = AnswersSchema.safeParse(row?.answers ?? []);
  return row && list.success && list.data.length ? { name: row.name, answers: list.data } : null;
}

/**
 * The cards as the scene opens: from each round's latest run in this room (a round not played adds nothing), every
 * answer a player wrote that a card can show, and the answers given before the game; shuffled, at most
 * MAX_WHO_WROTE_CARDS. `previous`: the run of the card before, when the scene goes on.
 */
export async function openWhoWrote(tx: Transaction, sessionId: string, stage: WhoWroteStage, previous: StageRun | null): Promise<WhoWroteState> {
  const before = previous ? readWhoWrote(previous.presentation) : null;
  if (before && moreCards(before)) return { ...before, index: before.index + 1 };
  const sources: string[] = []; const cards: string[] = [];
  for (const source of stage.sources) {
    const run = await tx.stageRun.findFirst({ where: { sessionId, nodeKey: source.nodeKey, stageKey: source.stageKey }, orderBy: { number: 'desc' }, select: { id: true } });
    if (!run) continue;
    sources.push(run.id);
    const rows = await tx.submission.findMany({ where: { stageRunId: run.id, slotKey: 'answer', playerId: { not: null } }, select: { id: true, value: true, asset: { select: { id: true, kind: true } } }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }] });
    for (const row of rows) if (cardContent(row)) cards.push(row.id);
  }
  const matched: Record<string, string> = {};
  if (stage.beforeGame) {
    const answers = await uploaded(tx, sessionId);
    const players = await tx.sessionPlayer.findMany({ where: { sessionId, leftAt: null }, select: { id: true, displayName: true }, orderBy: { joinedAt: 'asc' } });
    for (const answer of answers) {
      cards.push(answer.id);
      const player = matched[answer.personId] ? null : matchName(answer.name, players);
      if (player) matched[answer.personId] = player.id;
    }
  }
  // Fisher–Yates, so the cards come in no order a player could read anything from.
  for (let at = cards.length - 1; at > 0; at--) { const other = randomInt(at + 1); [cards[at], cards[other]] = [cards[other]!, cards[at]!]; }
  return { sources, cards: cards.slice(0, MAX_WHO_WROTE_CARDS), index: 0, ...(Object.keys(matched).length ? { matched } : {}) };
}

/** Every card of the scene, as far as it can still be shown (a card whose upload was taken away is gone). */
async function cardsOf(tx: Transaction, sessionId: string, state: WhoWroteState): Promise<Map<string, Card>> {
  const cards = new Map<string, Card>();
  const rows = await tx.submission.findMany({ where: { id: { in: state.cards } }, select: { id: true, playerId: true, value: true, asset: { select: { id: true, kind: true } } } });
  for (const row of rows) { const content = cardContent(row); if (content && row.playerId) cards.set(row.id, { id: row.id, content, authorId: row.playerId, playerId: row.playerId }); }
  if (rows.length < state.cards.length) for (const answer of await uploaded(tx, sessionId)) {
    if (!state.cards.includes(answer.id)) continue;
    const playerId = state.matched?.[answer.personId] ?? null;
    cards.set(answer.id, { id: answer.id, content: { kind: 'text', text: answer.text }, authorId: playerId ?? answer.personId, playerId,
      ...(answer.question ? { question: answer.question } : {}), ...(playerId ? {} : { person: { id: answer.personId, name: answer.name } }) });
  }
  return cards;
}
async function cardOf(tx: Transaction, sessionId: string, state: WhoWroteState): Promise<{ card: Card | null; cards: Map<string, Card> }> {
  const cards = await cardsOf(tx, sessionId, state);
  return { card: cards.get(state.cards[state.index] ?? '') ?? null, cards };
}
/** Everyone who wrote one of the scene's cards (players, and people not in the room): the names to pick from. */
const authorsOf = (cards: Map<string, Card>) => [...new Set([...cards.values()].map(card => card.authorId))].sort();

/** Who answers this card: every player in the room except its author. */
export async function whoWroteEligible(tx: Transaction, sessionId: string, state: WhoWroteState, playerIds: string[]): Promise<string[]> {
  const { card } = await cardOf(tx, sessionId, state);
  return card ? playerIds.filter(id => id !== card.playerId) : [];
}

/** A guess: one of the scene's authors, not the guesser themselves. */
export async function checkGuess(tx: Transaction, run: StageRun, guesserId: string, guessId: string): Promise<boolean> {
  return guessId !== guesserId && Boolean((await guessAuthors(tx, run))?.includes(guessId));
}
/** Whom a guess may name: the scene's authors (null: no cards). Read once for many guesses (game/answer-desk.ts). */
export async function guessAuthors(tx: Transaction, run: StageRun): Promise<string[] | null> {
  const state = readWhoWrote(run.presentation);
  return state ? authorsOf(await cardsOf(tx, run.sessionId, state)) : null;
}

/** What one screen sees of the card on show: the author only once revealed, or to the author themselves. */
export async function whoWroteView(tx: Transaction, run: StageRun, viewer: string | null, revealed: boolean): Promise<WhoWrote | null> {
  const state = readWhoWrote(run.presentation); if (!state) return null;
  const { card, cards } = await cardOf(tx, run.sessionId, state);
  if (!card) return null;
  const own = viewer !== null && viewer === card.playerId;
  const people = [...new Map([...cards.values()].flatMap(entry => entry.person ? [[entry.person.id, entry.person] as const] : [])).values()];
  return { content: card.content, index: state.index, total: state.cards.length, candidates: authorsOf(cards).filter(id => id !== viewer),
    ...(own ? { own: true as const } : {}), ...(revealed || own ? { authorId: card.authorId } : {}),
    ...(card.question ? { question: card.question } : {}), ...(people.length ? { people } : {}) };
}

/** The guesses on a card: who guessed whom, in the order they came in. */
async function guessesOn(tx: Transaction, runId: string) {
  const rows = await tx.submission.findMany({ where: { stageRunId: runId, slotKey: 'answer' }, select: { id: true, playerId: true, value: true }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }] });
  return rows.flatMap(row => { const value = SubmissionValueSchema.safeParse(row.value); return row.playerId && value.success && value.data.kind === 'author' ? [{ id: row.id, playerId: row.playerId, guessId: value.data.playerId }] : []; });
}
export async function whoWroteReveal(tx: Transaction, run: StageRun) {
  const state = readWhoWrote(run.presentation); const card = state ? (await cardOf(tx, run.sessionId, state)).card : null;
  if (!card) return null;
  return { kind: 'whoWrote' as const, authorId: card.authorId, guesses: (await guessesOn(tx, run.id)).map(({ playerId, guessId }) => ({ playerId, guessId })) };
}

/**
 * At the reveal: points for each right guess, and for the author per player who guessed wrong (only an author who is a
 * player in the room). Keys per card, so a card pays once.
 */
export async function whoWroteAwards(tx: Transaction, run: StageRun, stage: WhoWroteStage): Promise<Award[]> {
  const state = readWhoWrote(run.presentation); const card = state ? (await cardOf(tx, run.sessionId, state)).card : null;
  if (!card) return [];
  const guesses = await guessesOn(tx, run.id);
  const right = guesses.filter(guess => guess.guessId === card.authorId);
  const fooled = guesses.length - right.length;
  const awards: Award[] = right.map(guess => ({ playerId: guess.playerId, amountMilli: BigInt(stage.awardMilli), stageRunId: run.id, awardKey: `answer:${guess.id}`, reason: 'Guessed who wrote it' }));
  if (fooled > 0 && card.playerId) awards.push({ playerId: card.playerId, amountMilli: BigInt(stage.foolMilli) * BigInt(fooled), stageRunId: run.id, awardKey: `fooled:${run.id}`, reason: `Fooled ${fooled}` });
  return awards.filter(award => award.amountMilli > 0n);
}

// A room's game never changes, so whether it plays answers given before the game is read once per room (bounded).
const plays = new Map<string, { file: string | null } | null>();
/**
 * Whether this room's game has a Who wrote this? scene with answers given before the game (the host then gets the
 * upload), and the library spreadsheet the scene comes with (`file`, null: none). Null: no such scene.
 */
export async function playsBeforeAnswers(client: PrismaClient, sessionId: string): Promise<{ file: string | null } | null> {
  const known = plays.get(sessionId); if (known !== undefined) return known;
  const session = await client.gameSession.findUnique({ where: { id: sessionId }, select: { gameVersion: { select: { definition: true } } } });
  const definition = session ? GameDefinitionSchema.safeParse(session.gameVersion.definition) : null;
  const result = definition?.success && allStages(definition.data).some(({ stage }) => (stage.kind === 'whowrote' || stage.kind === 'aboutplayer') && stage.beforeGame)
    ? { file: sceneSheet(definition.data) } : null;
  if (plays.size >= 1000) plays.clear();
  plays.set(sessionId, result);
  return result;
}

/**
 * A finished Who wrote this? round as a table, for its results spreadsheet: one row per card (its question, the
 * answer, who wrote it, how many guessed right) and one column per player with whom they guessed. `runId`: the run of
 * the round's last card. Null when the run is not one.
 */
export async function whoWroteResults(client: PrismaClient, sessionId: string, runId: string): Promise<{ title: string; rows: string[][] } | null> {
  const last = await client.stageRun.findFirst({ where: { id: runId, sessionId } });
  const state = last ? readWhoWrote(last.presentation) : null;
  if (!last || !state?.cards.length) return null;
  // The round's runs: one per card, numbered one after the other, all carrying the same cards.
  const runs = await client.stageRun.findMany({ where: { sessionId, nodeKey: last.nodeKey, stageKey: last.stageKey, number: { lte: last.number, gt: last.number - state.cards.length } }, orderBy: { number: 'asc' } });
  const byCard = new Map(runs.flatMap(run => { const own = readWhoWrote(run.presentation); return own && own.cards[0] === state.cards[0] ? [[own.index, run] as const] : []; }));
  const cards = await cardsOf(client, sessionId, state);
  const session = await client.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { gameVersion: { select: { game: { select: { title: true } } } } } });
  const players = await client.sessionPlayer.findMany({ where: { sessionId }, select: { id: true, displayName: true }, orderBy: [{ joinedAt: 'asc' }, { displayName: 'asc' }] });
  const names = new Map<string, string>(players.map(player => [player.id, player.displayName]));
  for (const card of cards.values()) if (card.person) names.set(card.person.id, card.person.name);
  const nameOf = (id: string) => names.get(id) ?? '';
  const shown = (content: Card['content']) => content.kind === 'text' ? content.text : content.kind === 'drawing' ? '(drawing)' : `(${content.mediaKind === 'video' ? 'video' : 'picture'})`;
  const rows = [['Card', 'Question', 'Answer', 'Written by', 'Guessed right', ...players.map(player => player.displayName)]];
  for (const [index, id] of state.cards.entries()) {
    const card = cards.get(id); const run = byCard.get(index);
    if (!card) continue;
    const guesses = run ? await guessesOn(client, run.id) : [];
    const guessed = new Map(guesses.map(guess => [guess.playerId, guess.guessId]));
    rows.push([String(index + 1), card.question ?? '', shown(card.content), nameOf(card.authorId), String(guesses.filter(guess => guess.guessId === card.authorId).length),
      ...players.map(player => player.id === card.playerId ? '(wrote it)' : guessed.has(player.id) ? nameOf(guessed.get(player.id)!) : '')]);
  }
  return { title: session.gameVersion.game.title, rows };
}
