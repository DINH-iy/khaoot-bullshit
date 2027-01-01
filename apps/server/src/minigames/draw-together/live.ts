import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { clipStroke, DRAW_FRAMES_MAX, edgeAround, edgeMarks, GameIdSchema, MAX_DRAWING_POINTS, StrokeSchema, type Drawing, type DrawTogetherSettings, type Stroke } from '@party/contracts';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { minigameRules, versionDefinition } from '../../game/definition.js';
import { locateRunStage } from '../../game/graph.js';
import { readMinigameRun } from '../shared/rules.js';
import { drawerNow, teamOf, type StoredPart, type TogetherTable } from './rules.js';
import { rememberEdges } from './edge-memory.js';
import { graceMs } from './play.js';

/**
 * The lines while they are being drawn: checked against the part they belong to, cut off at its edge, and passed on to
 * the drawer's own team only (with *Only the edge* the strip around each one's own part; with *Nothing* not at all).
 * Kept in memory until the part is handed in, so a phone that comes back gets the whole paper again, and what a phone
 * that went silent had drawn still counts.
 */
const StrokeMessage = z.object({ stageRunId: GameIdSchema, turn: z.number().int().min(0).max(99), paper: z.number().int().min(0).max(255), part: z.number().int().min(0).max(255), frame: z.number().int().min(0).max(DRAW_FRAMES_MAX - 1),
  strokeId: z.number().int().min(0).max(599), stroke: StrokeSchema.nullable(), count: z.number().int().min(0).max(600) }).strict();
type Message = z.infer<typeof StrokeMessage>;
const SyncMessage = z.object({ stageRunId: GameIdSchema }).strict();
interface Round { stageRunId: string; table: TogetherTable; settings: DrawTogetherSettings }
const PARTS_KEPT = 1000;

export function createTogetherLive() {
  const parts = new Map<string, Map<number, Map<number, Stroke[]>>>();
  const key = (stageRunId: string, part: Pick<StoredPart, 'turn' | 'paper' | 'part'> & { teamId: string }) => `${stageRunId}:${part.teamId}:${part.turn}:${part.paper}:${part.part}`;
  const points = (frames: Map<number, Map<number, Stroke[]>>) => { let sum = 0; for (const strokes of frames.values()) for (const list of strokes.values()) for (const stroke of list) sum += stroke.p.length / 2; return sum; };
  return {
    /** Keeps a line (its pieces inside the part); returns them, or null when the part is full. */
    keep(stageRunId: string, part: StoredPart, message: Message): Stroke[] | null {
      const id = key(stageRunId, part); const frames = parts.get(id) ?? new Map<number, Map<number, Stroke[]>>(); const strokes = frames.get(message.frame) ?? new Map<number, Stroke[]>();
      for (const strokeId of [...strokes.keys()]) if (strokeId >= message.count) strokes.delete(strokeId);
      const pieces = message.stroke ? clipStroke(message.stroke, part) : [];
      if (message.stroke) { strokes.delete(message.strokeId); frames.set(message.frame, strokes); if (points(frames) + message.stroke.p.length / 2 > MAX_DRAWING_POINTS * DRAW_FRAMES_MAX) return null; strokes.set(message.strokeId, pieces); }
      frames.set(message.frame, strokes); parts.set(id, frames); if (parts.size > PARTS_KEPT) parts.delete(parts.keys().next().value!);
      return pieces;
    },
    lines(stageRunId: string, part: StoredPart): { frame: number; strokeId: number; strokes: Stroke[]; count: number }[] {
      return [...parts.get(key(stageRunId, part)) ?? []].flatMap(([frame, strokes]) => { const count = Math.max(-1, ...strokes.keys()) + 1; return [...strokes].sort(([a], [b]) => a - b).map(([strokeId, list]) => ({ frame, strokeId, strokes: list, count })); });
    },
    /** What was drawn in a part, as pictures (without empty ones at the end). */
    drawings(stageRunId: string, part: StoredPart, frames: number): Drawing[] {
      const kept = parts.get(key(stageRunId, part)); if (!kept) return [];
      const list = Array.from({ length: frames }, (_, frame): Drawing => ({ v: 1, strokes: [...kept.get(frame) ?? []].sort(([a], [b]) => a - b).flatMap(([, strokes]) => strokes).slice(0, 600) }));
      while (list.length && !list.at(-1)!.strokes.length) list.pop();
      return list;
    },
  };
}
export type TogetherLive = ReturnType<typeof createTogetherLive>;
export const togetherLive = createTogetherLive();

/** What `viewer` may see of a line in `part`: all of it, the strip around their own part, or nothing. */
export function shownTo(table: TogetherTable, settings: DrawTogetherSettings, part: StoredPart, viewer: string, strokes: readonly Stroke[]): Stroke[] {
  if (settings.way === 'each' && drawerNow(part) !== viewer) return [];
  if (drawerNow(part) === viewer || settings.sees === 'everything') return [...strokes];
  if (settings.sees === 'nothing') return [];
  const own = table.parts.filter(entry => entry.turn === part.turn && entry.teamId === part.teamId && entry.paper === part.paper && drawerNow(entry) === viewer);
  return own.flatMap(entry => strokes.flatMap(stroke => clipStroke(stroke, edgeAround(entry))));
}

export function connectTogether(io: Server, socket: Socket, sessionId: string, playerId: string, running: (sessionId: string) => Promise<{ stageRunId: string; together: { table: TogetherTable; settings: DrawTogetherSettings } | null } | null>) {
  const round = async (stageRunId: string): Promise<Round | null> => { const current = await running(sessionId); return current?.together && current.stageRunId === stageRunId ? { stageRunId, ...current.together } : null; };
  // A growing line at most every 80 ms; a finished line or an undo right after one may come through too.
  let last = 0; let burst = 0;
  socket.on('together.stroke', (input: unknown) => {
    const at = Date.now(); if (at - last < 80) { if (++burst > 3) return; } else { burst = 0; last = at; }
    const parsed = StrokeMessage.safeParse(input); if (!parsed.success) return; const message = parsed.data;
    void round(message.stageRunId).then(current => {
      if (!current || current.table.phase !== 'draw' || current.table.turn !== message.turn || (message.frame > 0 && !current.settings.moving)) return;
      const team = teamOf(current.table, playerId); const part = current.table.parts.find(entry => entry.turn === message.turn && entry.teamId === team?.teamId && entry.paper === message.paper && entry.part === message.part);
      // Only your own part: a line for someone else's is refused.
      if (!team || !part || drawerNow(part) !== playerId) return;
      const pieces = togetherLive.keep(message.stageRunId, part, message); if (!pieces) return;
      if (current.settings.sees === 'nothing' || current.settings.way === 'each') return;
      for (const mate of team.members) if (mate !== playerId) {
        const strokes = shownTo(current.table, current.settings, part, mate, pieces);
        io.to(`player:${sessionId}:${mate}`).emit('together.live', { stageRunId: message.stageRunId, turn: message.turn, paper: message.paper, part: message.part, frame: message.frame, strokeId: message.strokeId, strokes, count: message.count });
      }
    }).catch(() => undefined);
  });
  let synced = 0;
  socket.on('together.sync', (input: unknown, answer?: unknown) => {
    const reply = typeof answer === 'function' ? answer as (result: unknown) => void : null; const at = Date.now();
    const parsed = SyncMessage.safeParse(input); if (!parsed.success || !reply || at - synced < 200) { reply?.({ ok: false }); return; } synced = at;
    void round(parsed.data.stageRunId).then(current => {
      const team = current ? teamOf(current.table, playerId) : undefined;
      if (!current || !team) { reply({ ok: false }); return; }
      const lines = current.table.parts.filter(part => part.turn === current.table.turn && part.teamId === team.teamId).flatMap(part =>
        togetherLive.lines(current.stageRunId, part).map(line => ({ turn: part.turn, paper: part.paper, part: part.part, ...line, strokes: shownTo(current.table, current.settings, part, playerId, line.strokes) })));
      reply({ ok: true, lines });
    }).catch(() => reply({ ok: false }));
  });
}

interface Service { execute: (actor: { role: 'host'; creatorId: string }, command: object) => Promise<unknown> }
/**
 * The round's own clock, twice a second: the step whose time is up goes on, phones that are gone (or back) and people who
 * joined are noted, and a part that was drawn but never handed in is stored from its live lines.
 */
export async function tickTogether(client: PrismaClient, service: Service, connected: (sessionId: string) => ReadonlySet<string>, store: (sessionId: string, playerId: string, stageRunId: string, drawing: Drawing) => Promise<string>, now = new Date()): Promise<void> {
  const stages = await client.stageRun.findMany({ where: { status: 'ACTIVE', session: { status: 'RUNNING' }, OR: [true, false].map(auto => ({ presentation: { path: ['minigame', 'together', 'auto'], equals: auto } })) },
    include: { session: { select: { hostId: true, gameVersion: { select: { id: true, definition: true } }, players: { where: { leftAt: null }, select: { id: true, joinedAt: true } } } } }, take: 100 });
  for (const stage of stages) {
    const table = readMinigameRun(stage.presentation)?.together; if (!table || table.phase === 'end') continue;
    const execute = (command: object) => service.execute({ role: 'host', creatorId: stage.session.hostId }, { formatVersion: 1, sessionId: stage.sessionId, commandId: randomUUID(), stageRunId: stage.id, ...command });
    try {
      const here = connected(stage.sessionId); const players = stage.session.players;
      const away = table.teams.flatMap(team => team.members).filter(id => !players.some(player => player.id === id) || !here.has(id)).sort();
      const joined = players.some(player => player.joinedAt > stage.openedAt && !teamOf(table, player.id));
      if (table.phase !== 'blocked' && (joined || away.join() !== [...table.away].sort().join())) { await execute({ type: 'together.act', action: 'away', players: away }); continue; }
      if (!stage.deadlineAt) continue; const late = now.getTime() - stage.deadlineAt.getTime();
      if (table.phase === 'draw' && late >= graceMs(table) - 1500) {
        const entry = locateRunStage(versionDefinition(stage.session.gameVersion), stage); if (entry?.stage.kind !== 'minigame') continue;
        const settings = minigameRules(entry.stage).settings as DrawTogetherSettings;
        for (const part of table.parts.filter(part => part.turn === table.turn && !part.done)) {
          const drawings = togetherLive.drawings(stage.id, part, settings.moving ? DRAW_FRAMES_MAX : 1); if (!drawings.length) continue;
          const assets: string[] = []; for (const drawing of drawings) assets.push(await store(stage.sessionId, drawerNow(part), stage.id, drawing));
          rememberEdges(assets[0]!, edgeMarks(drawings[0]!.strokes, part));
          await execute({ type: 'together.act', action: 'done', turn: part.turn, paper: part.paper, part: part.part, assets, playerId: drawerNow(part) }).catch(() => undefined); // handed in meanwhile
        }
      }
      if (late >= graceMs(table)) await execute({ type: 'stage.timeout' });
    } catch { /* paused, moved on or closed meanwhile: the next pass reads it again */ }
  }
}
