import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { GameIdSchema, GEO_PROBES_MAX, GeoPointSchema, geoRule, hotWord, measurePin, StrokeSchema, type GeoAnswer, type MinigameSettings } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import { minigameRules, gameDefinition } from '../game/definition.js';
import { locateRunStage } from '../game/graph.js';
import { EligibilitySchema } from '../game/model.js';
import { readMinigameRun } from '../minigames/shared/rules.js';
import { relayPlan, TURN_GRACE_MS } from '../minigames/relay-drawing/relay.js';
import { connectTogether } from '../minigames/draw-together/live.js';
import type { TogetherTable } from '../minigames/draw-together/rules.js';
import { teamContext } from '../game/teams/teams.js';
import { freezeLive, liveNeed } from '../minigames/where-in-the-world/live.js';
import type { Transaction } from '../game/model.js';
import type { Live } from '../minigames/tap-race/live.js';
import type { Principal } from './gateway.js';
import { announcedRevision } from '../game/read-share.js';

const TapsSchema = z.object({ stageRunId: GameIdSchema, count: z.number().int().min(0).max(600_000) }).strict();
// A stroke being drawn in Pass the pencil, sent while it grows. `count`: how many strokes the drawer has now (undo makes it smaller).
// `from`: only the points from there on (the stroke as it grows); without it, the whole stroke (finished, or an older app).
const LiveStrokeSchema = z.object({ stageRunId: GameIdSchema, turn: z.number().int().min(0).max(63), strokeId: z.number().int().min(0).max(599), stroke: StrokeSchema.nullable(), count: z.number().int().min(0).max(600), from: z.number().int().min(0).max(1998).optional() }).strict()
  .refine(message => message.from === undefined || (message.stroke !== null && message.from % 2 === 0 && message.from + message.stroke.p.length <= 2000));
type LiveStroke = z.infer<typeof LiveStrokeSchema>;
/** A message that waits for its turn, with the next one of the same stroke: new points join those that wait, anything else takes their place. */
export function mergeStroke(waiting: LiveStroke | undefined, next: LiveStroke): LiveStroke {
  if (!waiting?.stroke || next.stroke === null || next.from === undefined || next.turn !== waiting.turn) return next;
  // A gap (a message lost on the way): the finished stroke fills it.
  if (next.from !== (waiting.from ?? 0) + waiting.stroke.p.length) return next;
  const { from: _from, ...rest } = next; const stroke = { ...next.stroke, p: [...waiting.stroke.p, ...next.stroke.p] };
  return waiting.from === undefined ? { ...rest, stroke } : { ...rest, from: waiting.from, stroke };
}
// Where in the world? in teams: a spot a player points at, held on the map (page 48, board 08).
const PointSchema = z.object({ stageRunId: GameIdSchema, at: GeoPointSchema }).strict();
// Street view with Only the host looking around (page 45, board 02): where the host looks, for the shared screens.
const LookSchema = z.object({ stageRunId: GameIdSchema, imageId: z.string().regex(/^(\d{1,24}|g[0-3])$/), x: z.number().min(-1).max(2), y: z.number().min(-1).max(2), bearing: z.number().min(-360).max(720), zoom: z.number().min(0).max(4) }).strict();
// The host turned the results' map with the mouse: where it looks, for the shared screens.
const TurnSchema = z.object({ stageRunId: GameIdSchema, since: z.string().max(40), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), zoom: z.number().min(-24).max(24) }).strict();
// A phone whose street did not load (page 48, board 14): the host hears how many.
const StreetFailSchema = z.object({ stageRunId: GameIdSchema }).strict();
// Hot & cold (page 44): a tap on the map, answered with how warm it is.
const ProbeSchema = z.object({ stageRunId: GameIdSchema, at: GeoPointSchema }).strict();
interface Running { live: ReturnType<typeof liveNeed>; hot: { answer: GeoAnswer; within: number; showKm: boolean } | null; stageRunId: string; game: string; seconds: number; startsAt: string; goAt: string | null; players: Set<string>; relay: { plan: ReturnType<typeof relayPlan>; teamOf: Map<string, string> } | null;
  team: { teamOf: Map<string, string>; members: Map<string, string[]> } | null; together: { table: TogetherTable; settings: MinigameSettings<'draw-together'> } | null }

/**
 * Live minigame traffic next to the durable commands: round-trip pings to
 * phones, the running tap count of a tap race (shown on screens as race bars),
 * and the moment of GO in a reaction duel, announced only when it happens.
 */
export function registerMinigameEvents(io: Server, client: PrismaClient, live: Live, log: { warn: (data: object, message: string) => void }) {
  // What is running per room, read at most once a second per room, and once per revision when asked fresh. A read on its
  // way is shared: taps, probes and strokes that came while it was read each started their own (20–40 a second in a room).
  const cache = new Map<string, { at: number; revision: number | undefined; running: Promise<Running | null> }>();
  const running = (sessionId: string, fresh = false): Promise<Running | null> => {
    const hit = cache.get(sessionId); const revision = announcedRevision(sessionId);
    if (hit && Date.now() - hit.at < 1000 && (!fresh || (revision !== undefined && hit.revision === revision))) return hit.running;
    const read = readRunning(sessionId);
    cache.set(sessionId, { at: Date.now(), revision, running: read }); if (cache.size > 1024) cache.delete(cache.keys().next().value!);
    // A failed read is not kept.
    read.catch(() => { if (cache.get(sessionId)?.running === read) cache.delete(sessionId); });
    return read;
  };
  const readRunning = async (sessionId: string): Promise<Running | null> => {
    const stage = await client.stageRun.findFirst({ where: { sessionId, status: 'ACTIVE', session: { status: 'RUNNING' } }, orderBy: { number: 'desc' }, include: { session: { select: { gameVersionId: true } } } });
    let result: Running | null = null;
    const run = stage ? readMinigameRun(stage.presentation) : null;
    if (stage && run) {
      const entry = locateRunStage(await gameDefinition(client, stage.session.gameVersionId), stage);
      if (entry?.stage.kind === 'minigame') {
        const rules = minigameRules(entry.stage); const eligible = EligibilitySchema.safeParse(stage.eligibility);
        const context = rules.game === 'relay-drawing' || rules.game === 'where-in-the-world' ? await teamContext(client as unknown as Transaction, stage) : null;
        const geo = rules.game === 'where-in-the-world' ? rules.settings as MinigameSettings<'where-in-the-world'> : null;
        result = { live: geo ? liveNeed(geo, stage.presentation) : null, hot: geo?.play === 'hot-cold' ? { answer: geo.answer, within: geoRule(geo.rules, 'within'), showKm: geo.rules?.showKm !== false } : null, stageRunId: stage.id, game: rules.game, seconds: rules.game === 'tap-race' ? (rules.settings as { seconds: number }).seconds : 0, startsAt: run.startsAt, goAt: run.goAt, players: new Set(eligible.success ? eligible.data.playerIds : []),
          relay: context && rules.game === 'relay-drawing' ? { plan: relayPlan(context, rules.settings as MinigameSettings<'relay-drawing'>, run), teamOf: context.teamOf } : null,
          team: context && rules.game === 'where-in-the-world' && context.answers === 'everyone' ? { teamOf: context.teamOf, members: context.members } : null,
          together: rules.game === 'draw-together' && run.together ? { table: run.together, settings: rules.settings as MinigameSettings<'draw-together'> } : null };
      }
    }
    return result;
  };

  // GO is announced to the room at its moment; one timer per reaction run.
  const scheduled = new Map<string, ReturnType<typeof setTimeout>>();
  const scheduleGo = async (sessionId: string) => {
    const current = await running(sessionId, true);
    if (!current?.goAt) return;
    const key = `${current.stageRunId}:${current.goAt}`; if (scheduled.has(key)) return;
    // A pause (or the host closing the stage) may have happened since: announce GO only while this exact run still plays.
    const announce = async () => {
      const now = await running(sessionId, true);
      if (now?.stageRunId === current.stageRunId && now.goAt === current.goAt) io.to(`session:${sessionId}`).emit('minigame.go', { stageRunId: current.stageRunId, goAt: current.goAt });
    };
    const timer = setTimeout(() => { scheduled.delete(key); void announce().catch(() => log.warn({ event: 'minigame_go_unavailable' }, 'Could not announce GO')); },
      Math.max(0, Date.parse(current.goAt) - Date.now()));
    timer.unref(); scheduled.set(key, timer);
    for (const old of [...scheduled.keys()].slice(0, Math.max(0, scheduled.size - 256))) { clearTimeout(scheduled.get(old)!); scheduled.delete(old); }
  };

  // Race bars: at most four updates a second per race.
  const lastProgress = new Map<string, number>();
  const broadcastProgress = (sessionId: string, stageRunId: string) => {
    const at = Date.now(); if (at - (lastProgress.get(stageRunId) ?? 0) < 250) return; lastProgress.set(stageRunId, at);
    if (lastProgress.size > 256) lastProgress.delete(lastProgress.keys().next().value!);
    io.to(`session:${sessionId}`).emit('minigame.progress', { stageRunId, counts: live.progress(stageRunId) });
  };

  // Each connected phone's ping, by room: measured on connecting, every few seconds, and at once when a minigame starts,
  // so fresh delays are known before anyone plays (also right after a restart, when every room resumes with a countdown).
  const fetching = new Set<string>();
  const pingers = new Map<string, Set<() => void>>(); const started = new Map<string, string>();
  return {
    /** Call after a room changed: a minigame that just (re)started gets fresh delay measurements, and a reaction duel its GO. */
    roomChanged(sessionId: string) {
      void running(sessionId, true).then(current => {
        // Where & how many with live data: fetched once when the place starts (live.ts), never on the game's path.
        if (current?.live && !fetching.has(current.stageRunId)) {
          fetching.add(current.stageRunId); if (fetching.size > 256) fetching.delete(fetching.values().next().value!);
          void freezeLive(client, sessionId, current.stageRunId, current.live).catch(() => log.warn({ event: 'geo_live_unavailable' }, 'Could not keep a live value'));
        }
        if (!current || started.get(sessionId) === current.startsAt) return;
        started.set(sessionId, current.startsAt); if (started.size > 1024) started.delete(started.keys().next().value!);
        for (const ping of pingers.get(sessionId) ?? []) ping();
      }).catch(() => undefined);
      void scheduleGo(sessionId).catch(() => log.warn({ event: 'minigame_go_unavailable' }, 'Could not schedule GO'));
    },
    connect(socket: Socket, principal: Principal) {
      if (principal.actor.role === 'host' && !principal.actor.actingPlayerId) {
        const hostSession = principal.sessionId; let lastLook = 0; let lastTurn = 0;
        socket.on('geo.look', (input: unknown) => {
          const at = Date.now(); if (at - lastLook < 100) return;
          const parsed = LookSchema.safeParse(input); if (!parsed.success) return; lastLook = at;
          void running(hostSession).then(current => {
            if (current?.game !== 'where-in-the-world' || current.stageRunId !== parsed.data.stageRunId) return;
            io.to(`display:${hostSession}`).volatile.emit('geo.look', parsed.data);
          }).catch(() => undefined);
        });
        // Only passed on to this room's own shared screens, which leave it if it is not their round; nothing is read or kept.
        socket.on('geo.turn', (input: unknown) => {
          const at = Date.now(); if (at - lastTurn < 50) return;
          const parsed = TurnSchema.safeParse(input); if (!parsed.success) return; lastTurn = at;
          io.to(`display:${hostSession}`).emit('geo.turn', parsed.data);
        });
        return () => {};
      }
      if (principal.actor.role !== 'player') return () => {};
      const playerId = principal.actor.playerId; const sessionId = principal.sessionId;
      // Round trips measured by the server itself, so a phone cannot report a made-up delay (it can only be slower).
      const measure = () => { const start = performance.now(); socket.timeout(3000).emit('room.ping', {}, (error: Error | null) => { if (!error) live.recordLatency(sessionId, playerId, performance.now() - start); }); };
      const ping = setInterval(measure, 4000); ping.unref(); measure();
      const room = pingers.get(sessionId) ?? new Set(); room.add(measure); pingers.set(sessionId, room);
      // Live strokes: only the team's drawer for the running turn, at most ~12 updates a second, passed on to the team and the screens.
      // One that comes sooner waits for its turn (the latest per stroke): a finished stroke or an undo is never dropped.
      let lastStroke = 0; let strokeTimer: NodeJS.Timeout | undefined; const waiting = new Map<number, LiveStroke>();
      const flushStrokes = () => { strokeTimer = undefined; lastStroke = Date.now(); const due = [...waiting.values()]; waiting.clear(); for (const message of due) relayStroke(message, lastStroke); };
      let strokeSecond = 0; let strokesThisSecond = 0;
      socket.on('drawing.stroke', (input: unknown) => {
        // A phone sends about 10 a second; a flood is ignored before it is even read.
        const second = Math.floor(Date.now() / 1000); if (second !== strokeSecond) { strokeSecond = second; strokesThisSecond = 0; }
        if (++strokesThisSecond > 40) return;
        const parsed = LiveStrokeSchema.safeParse(input); if (!parsed.success) return;
        const at = Date.now(); const wait = 80 - (at - lastStroke);
        if (wait <= 0 && !strokeTimer) { lastStroke = at; relayStroke(parsed.data, at); return; }
        if (!waiting.has(parsed.data.strokeId) && waiting.size >= 8) return;
        const merged = mergeStroke(waiting.get(parsed.data.strokeId), parsed.data); waiting.delete(parsed.data.strokeId); waiting.set(parsed.data.strokeId, merged);
        strokeTimer ??= setTimeout(flushStrokes, Math.max(0, wait));
      });
      function relayStroke(data: LiveStroke, at: number) {
        void running(sessionId).then(current => {
          const relay = current?.relay; if (!relay || current.stageRunId !== data.stageRunId) return;
          const teamId = relay.teamOf.get(playerId); const window = relay.plan.turnWindow(data.turn);
          if (!teamId || data.turn >= relay.plan.turns || relay.plan.drawerOf(teamId, data.turn) !== playerId || at < window.from - 2000 || at > window.until + TURN_GRACE_MS) return;
          // Only the drawer's team sees its picture grow on their phones; the host and the shared screen see every team's.
          const mates = [...relay.teamOf].filter(([id, team]) => team === teamId && id !== playerId).map(([id]) => `player:${sessionId}:${id}`);
          io.to([`host:${sessionId}`, `display:${sessionId}`, ...mates]).emit('drawing.live', { ...data, teamId, playerId });
        }).catch(() => undefined);
      }
      connectTogether(io, socket, sessionId, playerId, running);
      // Pointing at a spot: passed on only to the player's own teammates, at most one a second. Never stored.
      let lastPoint = 0;
      socket.on('geo.point', (input: unknown) => {
        const at = Date.now(); if (at - lastPoint < 1000) return;
        const parsed = PointSchema.safeParse(input); if (!parsed.success) return; lastPoint = at;
        void running(sessionId).then(current => {
          const team = current?.team; if (!team || current.stageRunId !== parsed.data.stageRunId || !current.players.has(playerId)) return;
          const teamId = team.teamOf.get(playerId); if (!teamId) return;
          for (const mate of team.members.get(teamId) ?? []) if (mate !== playerId) io.to(`player:${sessionId}:${mate}`).volatile.emit('geo.point', { ...parsed.data, playerId });
        }).catch(() => undefined);
      });
      // Hot & cold: each tap is measured here (the hidden city never leaves the server) and answered Warmer, Colder or
      // Hot!, with the km when the round shows them. The shared screens see the tap without the word (page 44, board 11),
      // and not once it is Hot! (that would show where the city is). The taps count from the phone's answer, read again
      // when it is judged; these replies are only what the phone shows. At most four a second.
      let lastProbe = 0; const previousKm = new Map<string, number>(); const probes = new Map<string, number>();
      socket.on('geo.probe', (input: unknown, answer?: unknown) => {
        const reply = typeof answer === 'function' ? answer as (result: unknown) => void : null;
        const at = Date.now(); if (at - lastProbe < 250) { reply?.({ ok: false }); return; } lastProbe = at;
        const parsed = ProbeSchema.safeParse(input); if (!parsed.success) { reply?.({ ok: false }); return; }
        void running(sessionId).then(current => {
          const hot = current?.hot;
          if (!hot || current.stageRunId !== parsed.data.stageRunId || !current.players.has(playerId) || Date.now() < Date.parse(current.startsAt)) { reply?.({ ok: false }); return; }
          const n = (probes.get(current.stageRunId) ?? 0) + 1; if (n > GEO_PROBES_MAX) { reply?.({ ok: false }); return; }
          probes.set(current.stageRunId, n);
          const km = measurePin(hot.answer, parsed.data.at).km; const word = hotWord(km, previousKm.get(current.stageRunId) ?? null, hot.within);
          previousKm.set(current.stageRunId, km);
          reply?.({ ok: true, word, ...(hot.showKm ? { km: Math.round(km) } : {}) });
          io.to(`display:${sessionId}`).to(`host:${sessionId}`).emit('geo.probe', { stageRunId: current.stageRunId, playerId, n, found: word === 'hot', ...(word === 'hot' ? {} : { at: parsed.data.at }) });
        }).catch(() => reply?.({ ok: false }));
      });
      let streetFailed = '';
      socket.on('geo.streetFail', (input: unknown) => {
        const parsed = StreetFailSchema.safeParse(input); if (!parsed.success || streetFailed === parsed.data.stageRunId) return; streetFailed = parsed.data.stageRunId;
        void running(sessionId).then(current => {
          if (current?.game !== 'where-in-the-world' || current.stageRunId !== parsed.data.stageRunId || !current.players.has(playerId)) return;
          io.to(`host:${sessionId}`).emit('geo.streetFail', { stageRunId: parsed.data.stageRunId, playerId });
        }).catch(() => undefined);
      });
      let lastTap = 0;
      socket.on('minigame.taps', (input: unknown) => {
        const at = Date.now(); if (at - lastTap < 100) return; lastTap = at;
        const parsed = TapsSchema.safeParse(input); if (!parsed.success) return;
        void running(sessionId).then(current => {
          if (!current || current.game !== 'tap-race' || current.stageRunId !== parsed.data.stageRunId || !current.players.has(playerId)) return;
          if (live.recordTaps(current.stageRunId, current.startsAt, current.seconds, playerId, parsed.data.count) !== null) broadcastProgress(sessionId, current.stageRunId);
        }).catch(() => undefined);
      });
      return () => { clearInterval(ping); clearTimeout(strokeTimer); room.delete(measure); if (!room.size) pingers.delete(sessionId); };
    },
    close() { for (const timer of scheduled.values()) clearTimeout(timer); scheduled.clear(); },
  };
}
