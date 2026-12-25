import { randomInt, randomUUID } from 'node:crypto';
import { drawVoteMs, type DrawTogetherSettings } from '@party/contracts';
import type { StageRun } from '../../generated/prisma/client.js';
import { requireGame } from '../../game/errors.js';
import type { Transaction } from '../../game/model.js';
import type { StageDefinition } from '../../game/definition.js';
import { minigameRules } from '../../game/definition.js';
import { teamContext } from '../../game/teams/teams.js';
import { timerColumns } from '../../game/timing.js';
import { readMinigameRun } from '../shared/rules.js';
import { dealIdeas, ideaPool } from './ideas.js';
import { edgesOf } from './edge-memory.js';
import { answeredShows, drawerNow, goOn, openTogether, PART_GRACE_MS, PICK_MS, teamOf, togetherMove, withMembers, type Step, type TogetherMove, type TogetherTable } from './rules.js';

/** Draw together in a room: reads and saves the round's table around the pure moves of rules.ts. */
type MinigameStage = Extract<StageDefinition, { kind: 'minigame' }>;
export const togetherSettings = (stage: MinigameStage) => minigameRules(stage).settings as DrawTogetherSettings;
export const isTogether = (stage: StageDefinition): stage is MinigameStage & { game: 'draw-together' } => stage.kind === 'minigame' && stage.game === 'draw-together';

/** Ideas played in this room before (this round's own are in its table). */
async function playedIdeas(tx: Transaction, sessionId: string): Promise<string[]> {
  const runs = await tx.stageRun.findMany({ where: { sessionId, OR: [true, false].map(auto => ({ presentation: { path: ['minigame', 'together', 'auto'], equals: auto } })) }, select: { presentation: true }, orderBy: { number: 'desc' }, take: 60 });
  return runs.flatMap(run => readMinigameRun(run.presentation)?.together?.teams.flatMap(team => team.idea ? [team.idea] : []) ?? []);
}
/** Deals the round as it starts: the teams of its lineup with whoever is here, and their ideas. Other rounds are unchanged. */
export async function withTogether<T extends object | undefined>(tx: Transaction, sessionId: string, stage: StageDefinition, presentation: T, lineupId: string | null, roomState: unknown): Promise<T> {
  const run = readMinigameRun(presentation);
  if (!isTogether(stage) || !run || run.together) return presentation;
  const settings = togetherSettings(stage); const context = await teamContext(tx, { lineupId, presentation });
  const present = new Set((await tx.sessionPlayer.findMany({ where: { sessionId, leftAt: null }, select: { id: true } })).map(player => player.id));
  const teams = [...context?.members ?? []].map(([teamId, members]) => ({ teamId, members: members.filter(id => present.has(id)), captainId: context!.captainOf.get(teamId) ?? null }));
  const count = teams.filter(team => team.members.length).length;
  const ideas = dealIdeas(ideaPool(settings, roomState, await playedIdeas(tx, sessionId), count, randomInt), count, settings.choices);
  const auto = await tx.arcadeRound.count({ where: { sessionId } }) > 0;
  return { ...presentation, minigame: { ...(presentation as { minigame: object }).minigame, together: openTogether(settings, teams, ideas, auto) } } as T;
}
/** The first step's clock: the countdown and then picking an idea. Null when the round cannot start (one team). */
export function openingMs(presentation: unknown, now: Date): number | null {
  const run = readMinigameRun(presentation); if (!run?.together || run.together.phase !== 'pick') return null;
  return Math.max(0, Date.parse(run.startsAt) - now.getTime()) + PICK_MS;
}

/** The table with the moment the voting starts, which follows the clock (more time, or a pause, moves it). */
export function tableNow(stage: Pick<StageRun, 'presentation' | 'deadlineAt'>, settings: DrawTogetherSettings): TogetherTable | null {
  const table = readMinigameRun(stage.presentation)?.together; if (!table) return null;
  return { ...table, voteAt: table.phase === 'guess' && stage.deadlineAt ? new Date(stage.deadlineAt.getTime() - drawVoteMs(settings.guessSeconds)).toISOString() : null };
}
/** How long after its time a step still waits: for pictures under way, or a guess under way; the rest goes on at once. */
export const graceMs = (table: TogetherTable) => table.phase === 'draw' ? PART_GRACE_MS : table.phase === 'guess' || table.phase === 'judge' ? 1000 : 0;

/** Who joined the room after the round opened gets a place in the smallest team, from now on. */
async function joiners(tx: Transaction, stage: StageRun, table: TogetherTable): Promise<TogetherTable> {
  const late = await tx.sessionPlayer.findMany({ where: { sessionId: stage.sessionId, leftAt: null, joinedAt: { gt: stage.openedAt } }, select: { id: true }, orderBy: { joinedAt: 'asc' } });
  return late.filter(player => !teamOf(table, player.id)).reduce((next, player) => {
    const smallest = next.teams.reduce((best, team) => team.members.length < best.members.length ? team : best);
    return withMembers(next, new Map([[smallest.teamId, [player.id]]]));
  }, table);
}
export interface Played { ended: boolean; presentation: object }
async function save(tx: Transaction, stage: StageRun, step: Step, now: Date): Promise<Played> {
  const stored = stage.presentation as Record<string, unknown>; const presentation = { ...stored, minigame: { ...stored['minigame'] as object, together: { ...step.table, voteAt: null } } };
  await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: presentation as object, ...(step.timer === undefined ? {} : timerColumns(step.timer, false, now)) } });
  return { ended: step.table.phase === 'end', presentation };
}
/** One move by a player (`actor`), or by the host or the server (null). */
export async function actTogether(tx: Transaction, stage: StageRun, definition: MinigameStage, roomState: unknown, move: TogetherMove, actor: string | null, now: Date): Promise<Played> {
  const settings = togetherSettings(definition); const found = tableNow(stage, settings); requireGame(found, 'INVALID_STATE');
  const run = readMinigameRun(stage.presentation)!; requireGame(now.getTime() >= Date.parse(run.startsAt) - 1000 || move.action === 'away', 'INVALID_STATE');
  const table = move.action === 'away' || (actor && !teamOf(found!, actor)) ? await joiners(tx, stage, found!) : found!;
  // The server hands in the part of a phone that went silent, for whoever was drawing it.
  const drawer = actor ?? (move.action === 'done' ? move.playerId ?? null : null);
  if (move.action === 'done') {
    const part = table.parts.find(entry => entry.turn === move.turn && entry.paper === move.paper && entry.part === move.part && drawerNow(entry) === drawer);
    requireGame(table.phase === 'draw' && part, 'INVALID_STATE');
    requireGame(new Set(move.assets).size === (move.assets?.length ?? 0), 'INVALID_SUBMISSION');
    for (const [frame, assetId] of (move.assets ?? []).entries()) {
      const asset = await tx.asset.findFirst({ where: { id: assetId, sessionId: stage.sessionId, stageRunId: stage.id, kind: 'DRAWING', removedAt: null }, include: { submission: { select: { slotKey: true } } } });
      const slot = `draw-${move.turn}-${move.paper}-${move.part}-${frame}-${assetId.slice(0, 8)}`;
      // A picture handed in before (Change, then Done again without touching it) is already this part's own.
      requireGame(asset && asset.playerId === drawer && (!asset.submission || part!.assets.includes(assetId)), 'INVALID_SUBMISSION');
      if (asset!.submission) continue;
      const saved = await tx.submission.create({ data: { id: randomUUID(), sessionId: stage.sessionId, stageRunId: stage.id, actorKey: `player:${drawer}`, slotKey: slot, playerId: drawer, value: { kind: 'drawing', assetId } } });
      await tx.asset.update({ where: { id: assetId }, data: { submissionId: saved.id } });
    }
  }
  const ideas = move.action === 'ideas' ? ideaPool(settings, roomState, [...await playedIdeas(tx, stage.sessionId), ...table.dealt], 1, randomInt).slice(0, settings.choices) : undefined;
  return save(tx, stage, togetherMove(table, settings, move, drawer, now, { edges: move.action === 'done' ? edgesOf(move.assets?.[0]) : undefined, ideas }), now);
}
/** The clock of the step ran out. */
export async function timeUpTogether(tx: Transaction, stage: StageRun, definition: MinigameStage, now: Date): Promise<Played> {
  const settings = togetherSettings(definition); const table = tableNow(stage, settings);
  requireGame(table && stage.deadlineAt && now.getTime() >= stage.deadlineAt.getTime() + graceMs(table), 'INVALID_STATE');
  return save(tx, stage, goOn(table!, settings, now), now);
}
/** The host stops the round: only drawings that were answered count. */
export async function stopTogether(tx: Transaction, stage: StageRun, now: Date): Promise<Played> {
  const table = readMinigameRun(stage.presentation)?.together; requireGame(table, 'INVALID_STATE');
  return save(tx, stage, { table: { ...table!, phase: 'end', phaseMs: null, order: table!.order.slice(0, answeredShows(table!)) }, timer: null }, now);
}
