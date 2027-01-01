import type { BenchQuestion } from '@party/contracts';
import type { GameSession, PrismaClient } from '../generated/prisma/client.js';
import { requireGame } from './errors.js';
import { topologicalOrder } from './graph.js';
import { kindOf, nameOf } from './running-order.js';
import type { Transaction } from './model.js';
import { type GameDefinition, versionDefinition } from './definition.js';
import type { Award } from './teams/teams.js';

/**
 * Question navigation on the test bench (`stage.jump`): the person testing a game goes to the next or previous
 * question, or straight to any one. Bench rooms only (isBenchRoom): a real game with real players never jumps, so its
 * history only ever moves forward.
 *
 * A jump ends the question on screen as the host's Next would (closed, revealed, its points given), and opens a fresh
 * run of the chosen one: no answers, the full time. Points that question gave before are taken back with REVERSAL
 * entries, so playing a question again replaces its points instead of adding them twice. History is never edited.
 */
export async function requireBenchRoom(tx: Transaction, session: GameSession): Promise<void> {
  const state = (session.state ?? {}) as { roomClosed?: boolean; nextRoom?: string | null };
  requireGame(await isBenchRoom(tx, session), 'FORBIDDEN');
  requireGame(!state.roomClosed && !state.nextRoom, 'INVALID_STATE');
}

/**
 * A room where jumping is allowed: a practice room (an editor rehearsal, Try this question, a minigame tryout), or a
 * live room on the test bench whose players are all bench phones (nobody real is playing it).
 */
export async function isBenchRoom(tx: Pick<Transaction, 'sessionPlayer'>, session: Pick<GameSession, 'id' | 'mode' | 'state'>): Promise<boolean> {
  if (session.mode === 'REHEARSAL') return true;
  const state = (session.state ?? {}) as { testBench?: unknown; benchPlayers?: unknown };
  if (state.testBench !== true) return false;
  const bench = new Set(Array.isArray(state.benchPlayers) ? state.benchPlayers.filter((id): id is string => typeof id === 'string') : []);
  const players = await tx.sessionPlayer.findMany({ where: { sessionId: session.id, leftAt: null }, select: { id: true } });
  return players.length > 0 && players.every(player => bench.has(player.id));
}

/**
 * Every question of the game in playing order (scenes in flow order, then each scene's parts), for the bench's
 * picker and its previous / next buttons. Like the running order, a question is named by its scene and kind; its
 * prompt comes along cut short, for the bench bar's list only (outside the host screen, which a room may look at).
 */
export function benchQuestions(definition: GameDefinition): BenchQuestion[] {
  const order = topologicalOrder(definition) ?? definition.nodes.map(node => node.key);
  const nodes = new Map(definition.nodes.map(node => [node.key, node]));
  return order.flatMap(key => {
    const node = nodes.get(key); if (!node) return [];
    const first = node.stages[0]!; const title = nameOf(first);
    return node.stages.map((stage, index) => { const prompt = shortPrompt(stage);
      return { nodeKey: node.key, stageKey: stage.key, kind: kindOf(first), part: index + 1, parts: node.stages.length,
        ...(title ? { title } : {}), ...(first.kind === 'minigame' && !first.draw ? { game: first.game } : {}), ...(prompt ? { prompt } : {}) }; });
  });
}

/** A part's question on one line, at most 120 characters (an info card's title when it has no question). */
function shortPrompt(stage: GameDefinition['nodes'][number]['stages'][number]): string {
  const raw = 'prompt' in stage && typeof stage.prompt === 'string' && stage.prompt.trim() ? stage.prompt : stage.kind === 'info' ? stage.title : '';
  const line = raw.replace(/\s+/g, ' ').trim();
  return line.length > 120 ? `${line.slice(0, 119).trimEnd()}…` : line;
}

/** The REVERSAL entries that cancel what earlier runs of this question still count (each entry once, never twice). */
export async function replacedPoints(tx: Transaction, sessionId: string, nodeKey: string, stageKey: string): Promise<Award[]> {
  const runs = await tx.stageRun.findMany({ where: { sessionId, nodeKey, stageKey }, select: { id: true } });
  if (!runs.length) return [];
  const standing = await tx.scoreEntry.findMany({ where: { sessionId, stageRunId: { in: runs.map(run => run.id) }, kind: { in: ['AWARD', 'ADJUSTMENT'] },
    corrections: { none: { kind: 'REVERSAL' } } }, orderBy: { awardKey: 'asc' } });
  return standing.map(entry => ({
    ...(entry.recipientPlayerId ? { playerId: entry.recipientPlayerId } : { teamId: entry.recipientTeamId! }), ...(entry.lineupId ? { lineupId: entry.lineupId } : {}),
    amountMilli: -entry.amountMilli, stageRunId: entry.stageRunId, awardKey: `${entry.awardKey}:replay:${entry.id}`, reason: 'Question played again', kind: 'REVERSAL', reversesEntryId: entry.id }));
}

/** The bench's questions for a room's host, where jumping is allowed (bench rooms only; none for a real game). */
export async function readBenchQuestions(client: PrismaClient, sessionId: string): Promise<BenchQuestion[] | null> {
  const session = await client.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { id: true, mode: true, state: true, gameVersion: { select: { id: true, definition: true } } } });
  return await isBenchRoom(client, session) ? benchQuestions(versionDefinition(session.gameVersion)) : null;
}
