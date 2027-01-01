import { visiblePoints } from '../scoring/visible-points.js';
import { COLORED_NEXT_SCENES, NEXT_SCENE_FRESH_COLORS, NEXT_SCENES, NEXT_SCENE_SLACK_MS, NEXT_SCENE_WAIT_MS, nextSceneMs, NextSceneViewSchema, type NextSceneFit, type NextSceneView, type NextUp } from '@party/contracts';
import type { GameSession, PrismaClient, StageRun } from '../../generated/prisma/client.js';
import { isVoteSource, type GameDefinition, versionDefinition } from '../definition.js';
import { locateRunStage, nextStage, type Located } from '../graph.js';
import type { Transaction } from '../model.js';
import type { Award } from '../teams/teams.js';
import { moreCards, readWhoWrote } from '../show/who-wrote.js';
import { moreGeoPlaces } from '../../minigames/where-in-the-world/places.js';
import { roundCardOf } from '../rounds.js';
import { timerColumns } from '../timing.js';
import { choose, fitOf, focusOf, ownEntrance, pickPlayers } from './choose.js';

/** The animation a run (or, for the end awards, the room's state) keeps; undefined: none. */
export function readNextScene(stored: unknown): NextSceneView | undefined {
  const parsed = NextSceneViewSchema.safeParse((stored as { nextScene?: unknown } | null)?.nextScene);
  return parsed.success ? parsed.data : undefined;
}
/** How often the host asked for another one; kept with the run the room is about to leave. */
const turnOf = (presentation: unknown) => { const turn = (presentation as { nextSceneTurn?: unknown } | null)?.nextSceneTurn; return typeof turn === 'number' && Number.isInteger(turn) && turn > 0 ? turn : 0; };

/** The latest animation of this room. Scenes without one in between do not count, so it never comes twice in a row. */
async function lastOne(tx: Pick<Transaction, 'stageRun'>, sessionId: string): Promise<NextSceneView | undefined> {
  const run = await tx.stageRun.findFirst({ where: { sessionId, OR: NEXT_SCENES.map(key => ({ presentation: { path: ['nextScene', 'key'], equals: key } })) }, orderBy: { number: 'desc' }, select: { presentation: true } });
  return readNextScene(run?.presentation);
}

/** The colours of the latest animations that fill the screen with one, so the next one is another. */
async function lastColors(tx: Pick<Transaction, 'stageRun'>, sessionId: string): Promise<number[]> {
  const runs = await tx.stageRun.findMany({ where: { sessionId, OR: COLORED_NEXT_SCENES.map(key => ({ presentation: { path: ['nextScene', 'key'], equals: key } })) }, orderBy: { number: 'desc' }, take: NEXT_SCENE_FRESH_COLORS, select: { presentation: true } });
  return runs.flatMap(run => readNextScene(run.presentation)?.color ?? []);
}

/** Where the room comes from: the run it leaves (null: the lobby), and points that same step gives but has not stored yet. */
export interface Leaving { run: StageRun | null; awards: Award[] }
/**
 * The animation to a scene that opens now (`next` null: the end awards), or null when the game chose none, the next part
 * of the same scene opens, or a round comes with its own graphic.
 */
export async function nextSceneFor(tx: Transaction, sessionId: string, definition: GameDefinition, leaving: Leaving, next: Located | null, lineupId: string | null, now: Date): Promise<NextSceneView | null> {
  if (next && (ownEntrance(next.stage) || leaving.run?.nodeKey === next.nodeKey)) return null;
  const fit: NextSceneFit = !next ? 'end' : !leaving.run && fitOf(next.stage) !== 'round' ? 'first' : fitOf(next.stage);
  if (!(next?.stage.presentation?.nextScene ?? definition.presentation?.nextScene)) return null;
  const last = await lastOne(tx, sessionId); const seed = leaving.run?.id ?? sessionId;
  const chosen = choose({ game: definition.presentation, scene: next?.stage.presentation, fit, last: last?.key ?? null, colors: await lastColors(tx, sessionId), seed, turn: turnOf(leaving.run?.presentation) });
  if (!chosen) return null;
  const [players, runs, session] = await Promise.all([
    tx.sessionPlayer.findMany({ where: { sessionId, leftAt: null }, select: { id: true }, orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }] }),
    tx.stageRun.findMany({ where: { sessionId }, select: { nodeKey: true }, distinct: ['nodeKey'] }),
    tx.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { state: true } }),
  ]);
  const lineup = lineupId ?? leaving.run?.lineupId ?? null;
  const members = lineup ? await tx.teamMember.findMany({ where: { lineupId: lineup }, select: { teamId: true, playerId: true } }) : [];
  const playerIds = pickPlayers(players.map(player => player.id), chosen.key, last?.playerIds ?? [], new Map(members.map(member => [member.playerId, member.teamId])), seed);
  let focusId: string | undefined;
  if (chosen.key === 'closeup') {
    // Secret scores stay secret: then nobody can tell who leads from whom the circle closes on.
    const open = (session.state as { showScores?: unknown } | null)?.showScores !== false;
    focusId = focusOf(playerIds, open ? await totals(tx, sessionId, players.map(player => player.id), leaving.awards) : null, seed);
  }
  const ms = nextSceneMs(chosen.key, chosen.choice.speed);
  // Every screen loads the next scene's pictures first, for at most a second; the scene's clock waits that long too.
  const wait = next && (next.stage.media || next.stage.slideImages?.length) ? NEXT_SCENE_WAIT_MS : 0;
  return { key: chosen.key, ms, at: now.toISOString(), until: new Date(now.getTime() + ms + wait + NEXT_SCENE_SLACK_MS).toISOString(), color: chosen.color, flip: chosen.flip, playerIds,
    ...(focusId ? { focusId } : {}), fit: next ? pictureOf(next) : 'end', ...(next?.stage.kind === 'minigame' && !next.stage.draw ? { game: next.stage.game } : {}), ...(next ? { number: runs.length + 1 } : {}) };
}
/** What kind of scene comes, for its picture (from the lobby too, where `first` only decides which animations fit). */
const pictureOf = (next: Located) => fitOf(next.stage);

/** Points everybody can see: of revealed rounds and the host's corrections, with what this step gives. */
async function totals(tx: Transaction, sessionId: string, ids: string[], given: Award[]) {
  const rows = await tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId, recipientPlayerId: { in: ids }, ...visiblePoints }, _sum: { amountMilli: true }, orderBy: { recipientPlayerId: 'asc' } });
  const sums = new Map(rows.map(row => [row.recipientPlayerId!, row._sum.amountMilli ?? 0n]));
  for (const award of given) if (award.playerId && ids.includes(award.playerId)) sums.set(award.playerId, (sums.get(award.playerId) ?? 0n) + award.amountMilli);
  return sums;
}

/** How long the scene's own clock waits for its animation. */
export const leadOf = (view: NextSceneView | null, now: Date) => view ? Date.parse(view.until) - now.getTime() : 0;

/** `nextScene.skip`: the scene shows at once on every screen, and a clock that waited for the animation starts now. */
export async function skipNextScene(tx: Transaction, session: GameSession, definition: GameDefinition, now: Date): Promise<string | null> {
  if (session.status === 'FINISHED') {
    const view = readNextScene(session.state);
    if (view && !view.skipped && Date.parse(view.until) > now.getTime()) await tx.gameSession.update({ where: { id: session.id }, data: { state: { ...(session.state as object), nextScene: { ...view, skipped: true } } } });
    return null;
  }
  const run = await tx.stageRun.findFirst({ where: { sessionId: session.id }, orderBy: { number: 'desc' } });
  const view = readNextScene(run?.presentation); const left = view ? Date.parse(view.until) - now.getTime() : 0;
  if (!run || !view || view.skipped || left <= 0) return run?.id ?? null;
  const stored = run.presentation as Record<string, unknown>;
  const shown: Record<string, unknown> = { ...stored, nextScene: { ...view, skipped: true } };
  // A running minigame keeps the moments it was dealt (they only start once the animation would have been over).
  // So does an older scene behind its round card, which has seconds of its own.
  const scene = locateRunStage(definition, run)?.stage;
  const moves = !stored['minigame'] && Boolean(scene && !roundCardOf(scene));
  const sooner = (at: unknown) => new Date(Math.max(now.getTime(), Date.parse(String(at)) - left)).toISOString();
  if (moves) for (const key of ['drawingStartsAt', 'roundStartedAt']) if (typeof stored[key] === 'string') shown[key] = sooner(stored[key]);
  const explain = stored['explain'] as { since?: unknown } | undefined;
  if (moves && typeof explain?.since === 'string') shown['explain'] = { ...explain, since: sooner(explain.since) };
  const clock = moves && run.status === 'ACTIVE' ? run.deadlineAt ? timerColumns(Math.max(0, run.deadlineAt.getTime() - now.getTime() - left), false, now)
    : run.pausedRemainingMs !== null ? timerColumns(Math.max(0, run.pausedRemainingMs - left), true, now) : {} : {};
  await tx.stageRun.update({ where: { id: run.id }, data: { presentation: shown as object, ...clock } });
  return run.id;
}

type Reading = Pick<Transaction, 'stageRun' | 'gameSession'>;
/**
 * What Next brings, once a round's result is on and the way on is certain; null while it is not, and when nothing is left
 * to chance. Reads only: the same seed gives the scene that opens the same one.
 */
export async function readNextUp(tx: Reading, sessionId: string): Promise<{ up: NextUp; run: StageRun } | null> {
  const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { status: true, gameVersion: { select: { id: true, definition: true } } } });
  if (session.status !== 'RUNNING' && session.status !== 'PAUSED') return null;
  const run = await tx.stageRun.findFirst({ where: { sessionId }, orderBy: { number: 'desc' }, include: { decision: { select: { selectedEdgeKey: true, destinationNodeKey: true } } } });
  if (!run?.revealedAt) return null;
  const definition = versionDefinition(session.gameVersion);
  const entry = locateRunStage(definition, run);
  if (!entry || isVoteSource(definition, entry.nodeKey, entry.stage.key) || moreCards(readWhoWrote(run.presentation)) || moreGeoPlaces(run.presentation)) return null;
  const next = nextStage(definition, run, run.decision ? { selectedEdgeKey: run.decision.selectedEdgeKey, destinationNodeKey: run.decision.destinationNodeKey } : null);
  if (next === 'DECISION_PENDING') return null;
  const scene = next === 'END' ? null : next;
  if (scene && (scene.nodeKey === run.nodeKey || ownEntrance(scene.stage))) return null;
  const fit = scene ? fitOf(scene.stage) : 'end';
  const chosen = choose({ game: definition.presentation, scene: scene?.stage.presentation, fit, last: (await lastOne(tx, sessionId))?.key ?? null, colors: await lastColors(tx, sessionId), seed: run.id, turn: turnOf(run.presentation) });
  if (!chosen?.surprise) return null;
  return { run, up: { nodeKey: scene?.nodeKey ?? null, key: chosen.key, color: chosen.color, flip: chosen.flip, fit, another: chosen.another } };
}
export const nextUpFor = async (client: PrismaClient, sessionId: string) => (await readNextUp(client, sessionId))?.up ?? null;

/** `nextScene.another`: a different one that fits. Returns the run it is kept with, or null when there is nothing to change. */
export async function anotherNextScene(tx: Transaction, sessionId: string, stageRunId: string): Promise<string | null> {
  const found = await readNextUp(tx, sessionId);
  if (!found || found.run.id !== stageRunId || !found.up.another) return null;
  await tx.stageRun.update({ where: { id: stageRunId }, data: { presentation: { ...(found.run.presentation as object), nextSceneTurn: turnOf(found.run.presentation) + 1 } } });
  return stageRunId;
}
