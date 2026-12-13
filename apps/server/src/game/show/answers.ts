import { z } from 'zod';
import { GameIdSchema, SubmissionValueSchema, type ShownAnswers } from '@party/contracts';
import type { GameDefinition, StageDefinition } from '../definition.js';
import { locateRunStage } from '../graph.js';
import { requireGame } from '../errors.js';
import type { Transaction } from '../model.js';

/**
 * Show answers: the answers of earlier rounds shown again (see the `answers` scene in definition.ts).
 * Its state lives on the scene's run: the runs it shows (chosen when it opens), the card shown
 * (one at a time, counted over every card) and the cards the host skipped or named.
 */
type AnswersStage = Extract<StageDefinition, { kind: 'answers' }>;
export const AnswersStateSchema = z.object({ answerSources: z.array(GameIdSchema), answerIndex: z.number().int().min(0).optional(),
  skipped: z.array(GameIdSchema).optional(), named: z.array(GameIdSchema).optional() }).passthrough();
type AnswersState = z.infer<typeof AnswersStateSchema>;
type Card = ShownAnswers['entries'][number];

/** When the scene opens: each source's latest run in this room, in the scene's order. A round not played adds nothing. */
export async function openAnswers(tx: Transaction, sessionId: string, stage: AnswersStage): Promise<AnswersState> {
  const runs: string[] = [];
  for (const source of stage.sources) {
    const run = await tx.stageRun.findFirst({ where: { sessionId, nodeKey: source.nodeKey, stageKey: source.stageKey }, orderBy: { number: 'desc' }, select: { id: true } });
    if (run) runs.push(run.id);
  }
  return { answerSources: runs };
}

/**
 * What a card shows of one answer: its text (a quiz answer: the option's label), drawing, or picture or video
 * (a song is left out). Null: nothing to show.
 */
export function cardContent(row: { value: unknown; asset: { id: string; kind: string } | null }, options: { key: string; label: string }[] = []): Card['content'] | null {
  const value = SubmissionValueSchema.safeParse(row.value); if (!value.success) return null;
  if (value.data.kind === 'text') return { kind: 'text', text: value.data.text };
  if (value.data.kind === 'choice') { const key = value.data.choiceKey; const label = options.find(option => option.key === key)?.label; return label ? { kind: 'text', text: label } : null; }
  if (row.asset?.kind === 'DRAWING') return { kind: 'drawing', assetId: row.asset.id };
  return row.asset && row.asset.kind !== 'AUDIO' ? { kind: 'media', assetId: row.asset.id, mediaKind: row.asset.kind.toLowerCase() as 'image' | 'gif' | 'video' } : null;
}

/** Every card in order: the rounds in the scene's order, each round's answers in the order they came in. */
async function answerCards(tx: Transaction, definition: GameDefinition, runIds: string[]): Promise<Card[]> {
  const cards: Card[] = [];
  for (const runId of runIds) {
    const run = await tx.stageRun.findUniqueOrThrow({ where: { id: runId }, select: { nodeKey: true, stageKey: true, presentation: true } });
    const source = locateRunStage(definition, run)?.stage;
    const options = source?.kind === 'collect' && source.input.kind === 'choice' ? source.input.options : [];
    const rows = await tx.submission.findMany({ where: { stageRunId: runId, slotKey: 'answer' }, select: { id: true, playerId: true, teamId: true, value: true, asset: { select: { id: true, kind: true } } }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }] });
    for (const row of rows) {
      const content = cardContent(row, options);
      if (content) cards.push({ submissionId: row.id, content, ...(row.playerId ? { playerId: row.playerId } : {}), ...(row.teamId ? { teamId: row.teamId } : {}) });
    }
  }
  return cards;
}

/**
 * What one screen sees. The host: every card, with who wrote it and which are skipped or named. Everyone else: the cards
 * not skipped (one at a time: up to the one shown), with names as the scene says (`host`: once the host showed them).
 */
export async function answersView(tx: Transaction, definition: GameDefinition, run: { presentation: unknown }, stage: AnswersStage, host: boolean): Promise<ShownAnswers> {
  const state = AnswersStateSchema.safeParse(run.presentation);
  const cards = state.success ? await answerCards(tx, definition, state.data.answerSources) : [];
  const skipped = new Set(state.success ? state.data.skipped ?? [] : []); const named = new Set(state.success ? state.data.named ?? [] : []);
  const index = Math.min(state.success ? state.data.answerIndex ?? 0 : 0, Math.max(0, cards.length - 1));
  const base = { layout: stage.layout, names: stage.names };
  if (host) return { ...base, index, total: cards.length, entries: cards.map(card => ({ ...card, ...(skipped.has(card.submissionId) ? { skipped: true as const } : {}), ...(named.has(card.submissionId) ? { named: true as const } : {}) })) };
  const anonymous = ({ playerId: _player, teamId: _team, ...card }: Card): Card => card;
  const shown = cards.map((card, at) => ({ card, at })).filter(({ card }) => !skipped.has(card.submissionId));
  const upTo = stage.layout === 'one' ? shown.filter(({ at }) => at <= index) : shown;
  const entries = upTo.map(({ card }) => stage.names === 'shown' || (stage.names === 'host' && named.has(card.submissionId)) ? card : anonymous(card));
  return { ...base, index: Math.max(0, entries.length - 1), total: shown.length, entries };
}

/**
 * The host's actions. `answers.show`: the card to show (one at a time; not a skipped one). `answers.card`: skip a
 * card or bring it back (skipping the card on show moves on to the next one, or back when it was the last), or show
 * who wrote it. Returns the run's new presentation.
 */
export async function answersCommand(tx: Transaction, definition: GameDefinition, run: { presentation: unknown }, stage: AnswersStage,
  command: { type: 'answers.show'; index: number } | { type: 'answers.card'; submissionId: string; skipped?: boolean | undefined; named?: true | undefined }): Promise<Record<string, unknown>> {
  const state = AnswersStateSchema.parse(run.presentation);
  const cards = await answerCards(tx, definition, state.answerSources);
  const skipped = new Set(state.skipped ?? []); const named = new Set(state.named ?? []);
  let index = state.answerIndex ?? 0;
  if (command.type === 'answers.show') {
    requireGame(stage.layout === 'one' && command.index < cards.length && !skipped.has(cards[command.index]!.submissionId), 'INVALID_STATE');
    index = command.index;
  } else {
    const at = cards.findIndex(card => card.submissionId === command.submissionId);
    requireGame(at >= 0 && (command.skipped !== undefined || command.named), 'INVALID_SUBMISSION');
    requireGame(!command.named || stage.names === 'host', 'INVALID_STATE');
    if (command.named) named.add(command.submissionId);
    if (command.skipped === true) skipped.add(command.submissionId); else if (command.skipped === false) skipped.delete(command.submissionId);
    if (stage.layout === 'one' && command.skipped && at === index) {
      const next = cards.findIndex((card, position) => position > at && !skipped.has(card.submissionId));
      const back = cards.findLastIndex((card, position) => position < at && !skipped.has(card.submissionId));
      index = next >= 0 ? next : back >= 0 ? back : index;
    }
  }
  return { ...(run.presentation as Record<string, unknown>), answerIndex: index, skipped: [...skipped], named: [...named] };
}
