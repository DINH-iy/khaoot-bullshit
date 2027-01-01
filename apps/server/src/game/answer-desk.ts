import { randomUUID } from 'node:crypto';
import { CommandReceiptSchema, SessionChangedSchema, SessionProgressSchema, voteChoices, type CommandReceipt, type GameCommand, type GameErrorCode, type SubmissionValue } from '@party/contracts';
import type { GameSession, PrismaClient, Prisma, StageRun } from '../generated/prisma/client.js';
import { answerProgress } from './answer-progress.js';
import { closeSoonWhenAllIn } from './auto-close.js';
import { readForCommand } from './command-read.js';
import { drawingStartsAt, validateValue } from './commands.js';
import { gameDefinition, minigameRules, type GameDefinition, type StageDefinition } from './definition.js';
import { NO_FAIRNESS } from '../minigames/shared/fairness.js';
import { judgeResult, readMinigameRun } from '../minigames/shared/rules.js';
import type { LiveSignals } from '../minigames/tap-race/live.js';
import { GameError } from './errors.js';
import { readExplain } from './explain.js';
import { locateRunStage } from './graph.js';
import { EligibilitySchema, VotePresentationSchema, type Transaction, type TrustedActor } from './model.js';
import { roomQueue } from './room-queue.js';
import { earned } from './scoring/place-awards.js';
import { checkPick } from './show/about-player.js';
import { mostLikelyView } from './show/most-likely.js';
import { guessAuthors } from './show/who-wrote.js';
import { readForming, readStagePlay, route, teamContext, type Award } from './teams/teams.js';
import { acceptsUntil, graceFor } from './timing.js';

/**
 * The answer desk (AGENTS.md, owner 1 Jan 2027): a player's answer to an open question is confirmed from the room as the
 * server holds it in memory, and written to the database behind it, with the other answers that came in meanwhile, in one
 * transaction a few times a second. One by one, forty answers on a Raspberry Pi kept the room's queue busy for 8–13 s
 * (load test, 1 Jan 2027) and the last phone waited that long for its tick.
 *
 * Only what the desk can check entirely from memory: a question (collect) answered with a choice, number, text or order
 * or an uploaded picture, video or drawing (its file read with it),
 * a vote, a guess at Who wrote this?, a pick in Quiz about a player, a vote in Most likely to… and a minigame's one
 * result whose round shows only who is done (DESK_MINIGAMES, judged as it comes in), by a player alone (no team round, no
 * vote on a team round's answers), the first answer of that player. Anything else goes the usual way (service.ts), and
 * so does every answer while another command of the room is waiting or running. Every other command first waits for the
 * room's answers still in memory (settle), so a close, reveal, timeout or next never overtakes an answer confirmed
 * before it. The writer checks every answer again under the room's lock; one it must refuse after all (the player left,
 * the round was changed by something else) is told to that phone (`refused`). A planned stop writes everything first
 * (settleAll); only a crash loses the answers of the last moment.
 */

/** How long an answer waits in memory for others to join its write. */
export const FLUSH_MS = 100;
const MAX_BATCH = 64;
/** A host's command waits this long at most for the room's answers to be written; then it is refused as busy. */
const SETTLE_MS = 5000;
const ATTEMPTS = 5;
const EARLY_VALUES: ReadonlySet<string> = new Set(['choice', 'number', 'text', 'order', 'media', 'drawing', 'vote', 'vote-list', 'author', 'pick', 'likely', 'minigame']);
/** The uploaded file an answer names (a picture, video or drawing), or null. */
const storedId = (value: SubmissionValue) => value.kind === 'media' || value.kind === 'drawing' ? value.assetId : null;
/** Files a round's answers may name: uploaded by that player for that round, not yet an answer's, not removed (commands.ts). */
type Files = Map<string, { kind: string; playerId: string }>;
/**
 * Minigames with one result per player that no later move replaces and that earns nothing until the reveal, whose running
 * view shows only who is done (answer-progress.ts COUNTED_MINIGAMES, without Heads or Tails and Where in the world?,
 * whose guess or pin can change).
 */
const DESK_MINIGAMES: ReadonlySet<string> = new Set(['tap-race', 'stop-clock', 'count-the-dots', 'match-the-angle', 'cut-the-line', 'reaction', 'perfect-circle']);

type Submit = Extract<GameCommand, { type: 'submission.submit' }>;
type Player = Extract<TrustedActor, { role: 'player' }>;
export interface OwnAnswer { stageRunId: string; ownSubmission: { id: string; value: SubmissionValue } }
export interface AnswerRefusal { commandId: string; stageRunId: string; submissionId: string; code: GameErrorCode }
/** Who writes a room's answers: the service that took them (its database and what it is told). */
export interface DeskWriter {
  client: PrismaClient;
  /** What connected phones tell about a minigame's play (its fairness checks, as the usual way uses them). */
  live?: LiveSignals | undefined;
  refused?: (sessionId: string, playerId: string, refusal: AnswerRefusal) => void;
  written?: (sessionId: string, count: number) => void;
  failed?: (sessionId: string, error: unknown) => void;
}
interface Taken { command: Submit; value: SubmissionValue; actorKey: string; playerId: string; requestHash: string; receivedAt: Date; submissionId: string; receipt: CommandReceipt; own: OwnAnswer; attempts: number }
/**
 * What a round's answers are checked against beyond the round itself: a vote the answers it is on (null when they were a
 * team round's), a guess the scene's authors, Most likely to… who is in the room. Null: the desk does not take this round.
 */
type Extra = { kind: 'collect' | 'aboutplayer' | 'minigame' } | { kind: 'vote'; answers: Map<string, { playerId: string | null; teamId: string | null }> }
  | { kind: 'whowrote'; authors: Set<string> } | { kind: 'mostlikely'; seated: Set<string> };
interface Round { session: GameSession; run: StageRun | null; definition: GameDefinition; extra: Extra | null }
/** The room as the desk checks answers against: read in one transaction, with its version (room_versions). */
interface Gate extends Round { epoch: number; version: bigint | null; answered: Set<string> }
interface Room { hold: number; epoch: number; pending: Taken[]; inflight: Taken[]; gate?: Gate | undefined; building?: Promise<Gate | null> | undefined; timer?: ReturnType<typeof setTimeout> | undefined; flushing?: Promise<void> | undefined; writer?: DeskWriter; idle: (() => void)[]; released: (() => void)[] }

const rooms = new Map<string, Room>();
const roomOf = (sessionId: string) => { let room = rooms.get(sessionId); if (!room) rooms.set(sessionId, room = { hold: 0, epoch: 0, pending: [], inflight: [], idle: [], released: [] }); return room; };
const quiet = (room: Room) => !room.pending.length && !room.inflight.length && !room.flushing;
const forget = (sessionId: string, room: Room) => { if (quiet(room) && !room.hold && !room.gate && !room.building && !room.released.length && rooms.get(sessionId) === room) rooms.delete(sessionId); };
const waiting = (room: Room) => [...room.inflight, ...room.pending];

/** A round's extra facts (Extra), read with the room: null when the desk does not take it. */
async function prepare(tx: Transaction, session: GameSession, run: StageRun | null, definition: GameDefinition): Promise<Extra | null> {
  if (!run || run.status !== 'ACTIVE' || (run.lineupId && readStagePlay(run.presentation))) return null;
  const stage = locateRunStage(definition, run)?.stage;
  if (stage?.kind === 'collect' || stage?.kind === 'aboutplayer') return { kind: stage.kind };
  if (stage?.kind === 'minigame') return DESK_MINIGAMES.has(stage.game) && readMinigameRun(run.presentation) ? { kind: 'minigame' } : null;
  if (stage?.kind === 'whowrote') { const authors = await guessAuthors(tx, run); return authors ? { kind: 'whowrote', authors: new Set(authors) } : null; }
  if (stage?.kind === 'mostlikely') return { kind: 'mostlikely', seated: new Set((await tx.sessionPlayer.findMany({ where: { sessionId: session.id, leftAt: null }, select: { id: true } })).map(player => player.id)) };
  if (stage?.kind !== 'vote') return null;
  const ballot = VotePresentationSchema.safeParse(run.presentation); if (!ballot.success) return null;
  const source = await tx.stageRun.findUnique({ where: { id: ballot.data.sourceStageRunId } });
  if (!source || source.sessionId !== session.id || await teamContext(tx, source)) return null;
  const rows = await tx.submission.findMany({ where: { sessionId: session.id, stageRunId: source.id, slotKey: 'answer' }, select: { id: true, playerId: true, teamId: true } });
  return { kind: 'vote', answers: new Map(rows.map(row => [row.id, { playerId: row.playerId, teamId: row.teamId }])) };
}

/**
 * Whether an answer stands against the room as read: null when it does, the refusal otherwise, 'other' when the desk
 * does not take this kind of answer or round. The same checks as the usual way (commands.ts, submission.submit).
 */
function answerCheck(round: Round, playerId: string, command: Submit, receivedAt: Date, files: Files): GameErrorCode | 'other' | null {
  const { session, run, definition, extra } = round; const value = command.value;
  if (!EARLY_VALUES.has(value.kind)) return 'other';
  if (session.status !== 'RUNNING' || !run || run.id !== command.stageRunId || run.nodeKey !== session.currentNodeKey) return 'INVALID_STATE';
  const entry = locateRunStage(definition, run);
  if (!entry) return 'INVALID_STATE';
  if (run.status !== 'ACTIVE') return 'INVALID_STATE';
  if (!extra || extra.kind !== entry.stage.kind) return 'other';
  if (run.deadlineAt && receivedAt.getTime() > acceptsUntil(run.deadlineAt, graceFor(entry.stage))) return 'TOO_LATE';
  if (readForming(run.presentation) || readExplain(run.presentation)) return 'INVALID_STATE';
  const eligible = EligibilitySchema.safeParse(run.eligibility);
  if (!eligible.success) return 'INVALID_STATE';
  if (!eligible.data.playerIds.includes(playerId)) return 'INELIGIBLE';
  const startsAt = drawingStartsAt(run.presentation);
  if (startsAt && receivedAt.getTime() < Date.parse(startsAt)) return 'INVALID_STATE';
  if (extra.kind === 'minigame') return value.kind === 'minigame' ? null : 'INVALID_SUBMISSION';
  if (extra.kind === 'whowrote') return value.kind === 'author' && value.playerId !== playerId && extra.authors.has(value.playerId) ? null : 'INVALID_SUBMISSION';
  if (extra.kind === 'aboutplayer') return value.kind === 'pick' && checkPick(run, value.index) ? null : 'INVALID_SUBMISSION';
  if (extra.kind === 'mostlikely') return value.kind === 'likely' && value.playerId !== playerId && mostLikelyView(run) && extra.seated.has(value.playerId) ? null : 'INVALID_SUBMISSION';
  if (extra.kind === 'vote') {
    const chosen = votedOn(entry.stage, extra, value);
    if (!chosen) return 'INVALID_SUBMISSION';
    // Answers a team gave (no player) are paid the usual way; a vote is never for your own answer.
    if (chosen.some(answer => !answer.playerId)) return 'other';
    return chosen.some(answer => answer.playerId === playerId) ? 'INVALID_SUBMISSION' : null;
  }
  try { validateValue(value, entry.stage); } catch (error) { return error instanceof GameError ? error.code : 'INVALID_SUBMISSION'; }
  // An upload answers only the round it was made for, by the player who made it, once, and of a kind the round takes.
  const stored = storedId(value);
  if (stored) {
    const file = files.get(stored); const input = entry.stage.kind === 'collect' ? entry.stage.input : null;
    if (!file || file.playerId !== playerId || !input) return 'INVALID_SUBMISSION';
    if (value.kind === 'media' && (file.kind === 'DRAWING' || input.kind !== 'media' || !input.accept.includes(file.kind.toLowerCase() as never))) return 'INVALID_SUBMISSION';
    if (value.kind === 'drawing' && (file.kind !== 'DRAWING' || input.kind !== 'drawing')) return 'INVALID_SUBMISSION';
  }
  return null;
}
async function readFiles(tx: Transaction, sessionId: string, stageRunId: string | null, ids: string[]): Promise<Files> {
  if (!ids.length || !stageRunId) return new Map();
  const rows = await tx.asset.findMany({ where: { id: { in: ids }, sessionId, stageRunId, submissionId: null, purpose: 'ANSWER', removedAt: null }, select: { id: true, kind: true, playerId: true } });
  return new Map(rows.map(row => [row.id, { kind: row.kind, playerId: row.playerId }]));
}

/** The answers a vote is for, in its order, when it is a vote this scene takes (commands.ts, vote); null otherwise. */
function votedOn(stage: StageDefinition, extra: Extract<Extra, { kind: 'vote' }>, value: SubmissionValue) {
  if (stage.kind !== 'vote') return null;
  const ids = voteChoices(value); const mode = stage.voteMode ?? 'single'; const limit = mode === 'single' ? 1 : stage.voteLimit ?? 3;
  if (!ids.length || ids.length > limit || new Set(ids).size !== ids.length || (mode === 'single' ? value.kind !== 'vote' : value.kind !== 'vote-list')) return null;
  const chosen = ids.map(id => { const answer = extra.answers.get(id); return answer ? { id, ...answer } : null; });
  return chosen.every(answer => answer !== null) ? chosen as { id: string; playerId: string | null; teamId: string | null }[] : null;
}

/** The points an answer earns as it comes in: a right choice or order, or the votes' points to the answers voted for. */
function answerAwards(stage: StageDefinition, extra: Extra | null, runId: string, item: Taken): Award[] {
  if (extra?.kind === 'vote' && stage.kind === 'vote') {
    const chosen = votedOn(stage, extra, item.command.value) ?? []; const mode = stage.voteMode ?? 'single'; const limit = mode === 'single' ? 1 : stage.voteLimit ?? 3;
    return chosen.flatMap((answer, index) => route({ amountMilli: BigInt(stage.awardPerVoteMilli) * BigInt(mode === 'ranked' ? limit - index : 1), stageRunId: runId,
      awardKey: `vote:${item.submissionId}:${answer.id}`, reason: 'Vote received' }, { playerId: answer.playerId, teamId: answer.teamId }, null));
  }
  const result = earned(stage, item.value);
  return result ? route({ ...result, stageRunId: runId, awardKey: `answer:${item.submissionId}` }, { playerId: item.playerId }, null) : [];
}

const HOST: TrustedActor = { role: 'host', creatorId: '00000000-0000-4000-8000-000000000000' };
async function readGate(client: PrismaClient, sessionId: string, epoch: number): Promise<Gate | null> {
  // One statement: the room, its round and its version as one moment (command-read.ts reads the first two).
  return client.$transaction(async tx => {
    const read = await readForCommand(tx, sessionId, HOST, new Date());
    if (!read.session) return null;
    const [facts] = await tx.$queryRaw<{ version: bigint | null; answered: string[] }[]>`
      SELECT (SELECT version FROM room_versions WHERE "sessionId" = ${sessionId}::uuid) AS version,
        ARRAY(SELECT "actorKey" FROM submissions WHERE "stageRunId" = ${read.run?.id ?? null}::uuid AND "slotKey" = 'answer') AS answered`;
    const definition = await gameDefinition(tx, read.session.gameVersionId);
    return { epoch, version: facts?.version ?? null, session: read.session, run: read.run, definition, extra: await prepare(tx, read.session, read.run, definition), answered: new Set(facts?.answered ?? []) };
  }, { isolationLevel: 'RepeatableRead', maxWait: 2000, timeout: 5000 });
}

export const answerDesk = {
  /**
   * Takes a player's answer when the desk can confirm it from memory: its receipt, and the answer as the phone's view
   * shows it. Null: it goes the usual way. The same command again (same id) gets its first receipt.
   */
  async take(writer: DeskWriter, actor: Player, command: Submit, key: string, requestHash: string, receivedAt: Date): Promise<Taken | null> {
    if (!EARLY_VALUES.has(command.value.kind) || (actor.credentialProof && actor.credentialProof.kind !== 'player')) return null;
    let room = roomOf(command.sessionId);
    const again = () => { const same = waiting(room).find(item => item.actorKey === key && item.command.commandId === command.commandId);
      if (same && same.requestHash !== requestHash) throw new GameError('COMMAND_KEY_REUSED'); return same; };
    const first = again(); if (first) return first;
    // Its uploaded file, read before the room's checks so nothing waits between them and taking the answer.
    const stored = storedId(command.value);
    const files = stored ? await readFiles(writer.client, command.sessionId, command.stageRunId, [stored]).catch(() => null) : new Map() as Files;
    if (!files) return null;
    // Another command of the room is waiting or running (the host's +10 s during the answers): the answer waits for it, as
    // it would in the room's queue, and then the room is read again. Sent the usual way instead, a burst of answers on a
    // Raspberry Pi went one by one again for as long as the host's command took (load test, 1 Jan 2027).
    const until = Date.now() + SETTLE_MS;
    for (let tries = 0; ; tries++) {
      if (tries > 4 || Date.now() > until) { forget(command.sessionId, room); return null; }
      if (room.hold) {
        const current = room; let timer: ReturnType<typeof setTimeout> | undefined; let wake = () => {};
        await new Promise<void>(resolve => { wake = resolve; current.released.push(wake); timer = setTimeout(resolve, Math.max(0, until - Date.now())); });
        clearTimeout(timer); current.released = current.released.filter(other => other !== wake);
        room = roomOf(command.sessionId); continue;
      }
      if (!room.gate) {
        const current = room; const epoch = current.epoch;
        current.building ??= readGate(writer.client, command.sessionId, epoch).then(gate => { if (gate && current.epoch === epoch && !current.hold) current.gate = gate; return current.gate ?? null; },
          () => null).finally(() => { current.building = undefined; });
        const built = await current.building;
        room = roomOf(command.sessionId);
        if (!built && !room.hold && room === current && current.epoch === epoch) { forget(command.sessionId, room); return null; } // no such room, or the database could not read it
      }
      if (room.gate && !room.hold && room.gate.epoch === room.epoch) break;
    }
    const gate = room.gate; const repeat = again(); if (repeat) return repeat;
    if (!gate) return null;
    if (gate.answered.has(key) || waiting(room).some(item => item.actorKey === key && item.command.stageRunId === command.stageRunId)
      || answerCheck(gate, actor.playerId, command, receivedAt, files) !== null) return null;
    const value = judged(writer, gate, actor.playerId, command, receivedAt); if (!value) return null;
    const submissionId = randomUUID();
    const receipt = CommandReceiptSchema.parse({ formatVersion: 1, commandId: command.commandId, sessionId: command.sessionId, revision: gate.session.revision, type: command.type, stageRunId: command.stageRunId, submissionId });
    const taken: Taken = { command, value, actorKey: key, playerId: actor.playerId, requestHash, receivedAt, submissionId, receipt, own: { stageRunId: command.stageRunId, ownSubmission: { id: submissionId, value: shown(gate, value) } }, attempts: 0 };
    room.pending.push(taken); room.writer = writer;
    room.timer ??= setTimeout(() => { room.timer = undefined; void flush(command.sessionId, room); }, FLUSH_MS);
    return taken;
  },
  /**
   * Another command of the room is coming: answers go the usual way until it is done, and the room is read again after
   * it. Returns the release, called once the command is done (saved or refused).
   */
  hold(sessionId: string): () => void {
    const room = roomOf(sessionId); room.hold++; room.epoch++; room.gate = undefined;
    let released = false;
    return () => { if (released) return; released = true; room.hold--; room.epoch++; room.gate = undefined;
      if (!room.hold) for (const wake of room.released.splice(0)) wake();
      forget(sessionId, room); };
  },
  /** Waits until the room's answers in memory are written (a command that must come after them). */
  async settle(sessionId: string, limitMs = SETTLE_MS): Promise<void> {
    const room = rooms.get(sessionId); if (!room || quiet(room)) return;
    if (room.timer) { clearTimeout(room.timer); room.timer = undefined; }
    void flush(sessionId, room);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = await Promise.race([new Promise<true>(resolve => room.idle.push(() => resolve(true))), new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), limitMs); })]);
    clearTimeout(timer);
    if (!done) throw new GameError('GAME_UNAVAILABLE', { cause: 'answers not written in time' });
  },
  /** Every room's answers in memory, written: a planned stop. */
  async settleAll(limitMs = 10_000): Promise<void> {
    await Promise.all([...rooms.keys()].map(sessionId => answerDesk.settle(sessionId, limitMs).catch(() => undefined)));
  },
  /** A player's answer still in memory, for their room's view (network.ts): it shows as theirs until it is written. */
  pending(sessionId: string, playerId: string): OwnAnswer | null {
    const room = rooms.get(sessionId); const found = room && waiting(room).find(item => item.playerId === playerId);
    return found ? found.own : null;
  },
  /** The receipt of a command still in memory (room.receipt), for one of the given actor keys. */
  receipt(sessionId: string, keys: string[], commandId: string): CommandReceipt | null {
    const room = rooms.get(sessionId);
    return room ? waiting(room).find(item => keys.includes(item.actorKey) && item.command.commandId === commandId)?.receipt ?? null : null;
  },
  /** Answers waiting in memory (diagnostics, tests). */
  waiting(sessionId: string) { const room = rooms.get(sessionId); return room ? waiting(room).length : 0; },
};

/**
 * The answer as it is saved: as sent, or a minigame's result judged now, at its receipt time, with the phone's fairness
 * signals (commands.ts, minigame). Null: the judge refuses it, and the usual way says why.
 */
function judged(writer: DeskWriter, round: Round, playerId: string, command: Submit, receivedAt: Date): SubmissionValue | null {
  if (round.extra?.kind !== 'minigame' || command.value.kind !== 'minigame') return command.value;
  const entry = round.run && locateRunStage(round.definition, round.run); const run = round.run && readMinigameRun(round.run.presentation);
  if (!entry || entry.stage.kind !== 'minigame' || !run || !round.run) return null;
  const rules = minigameRules(entry.stage);
  const fair = writer.live ? { latencyMs: writer.live.latencyMs(round.session.id, playerId), taps: writer.live.taps(round.run.id, run.startsAt, playerId) } : NO_FAIRNESS;
  try { return { kind: 'minigame', ...judgeResult(rules.game, rules.settings, run, command.value, receivedAt, fair) }; } catch { return null; }
}
/** A minigame's result as its player's view shows it before the reveal (views.ts): Count the dots shows the guess, not how far off. */
function shown(round: Round, value: SubmissionValue): SubmissionValue {
  const stage = round.run && locateRunStage(round.definition, round.run)?.stage;
  return stage?.kind === 'minigame' && stage.game === 'count-the-dots' && value.kind === 'minigame' ? { kind: 'minigame', value: value.dotGuess ?? 0 } : value;
}

function flush(sessionId: string, room: Room): Promise<void> {
  room.flushing ??= (async () => {
    while (room.pending.length) {
      const batch = room.pending.splice(0, MAX_BATCH); room.inflight = batch;
      const writer = room.writer!;
      try { await writeBatch(writer, sessionId, room, batch); }
      catch (error) {
        // One answer the database will not take must not hold the others: each goes alone; one that keeps failing is
        // tried again a few times, then refused to its phone (it may be sent again).
        writer.failed?.(sessionId, error);
        for (const item of batch) {
          try { await writeBatch(writer, sessionId, room, [item]); }
          catch (single) {
            writer.failed?.(sessionId, single);
            if (++item.attempts < ATTEMPTS) { room.pending.unshift(item); await new Promise(resolve => setTimeout(resolve, 200 * item.attempts)); }
            else refuse(writer, sessionId, item, 'GAME_UNAVAILABLE');
          }
        }
      }
      room.inflight = [];
    }
  })().finally(() => {
    room.flushing = undefined;
    if (room.pending.length) { void flush(sessionId, room); return; }
    const idle = room.idle.splice(0); for (const wake of idle) wake();
    forget(sessionId, room);
  });
  return room.flushing;
}

function refuse(writer: DeskWriter, sessionId: string, item: Taken, code: GameErrorCode) {
  try { writer.refused?.(sessionId, item.playerId, { commandId: item.command.commandId, stageRunId: item.command.stageRunId, submissionId: item.submissionId, code }); } catch { /* the phone reads its room */ }
}

/**
 * The room's answers in one transaction under its lock: each checked again, then one insert of all the answers, their
 * commands, their points and their audit rows, one new revision and one notice (the count only when nothing else changed).
 */
async function writeBatch(writer: DeskWriter, sessionId: string, room: Room, batch: Taken[]) {
  const { client } = writer;
  const result = await roomQueue.run(sessionId, false, () => client.$transaction(async tx => {
    await tx.$queryRaw`SELECT set_config('lock_timeout', '1500ms', true), set_config('statement_timeout', '2500ms', true), pg_advisory_xact_lock(hashtextextended(${sessionId}, 0))::text AS locked`;
    const read = await readForCommand(tx, sessionId, HOST, new Date());
    const session = read.session; const run = read.run;
    if (!session) return { refused: batch.map(item => ({ item, code: 'NOT_FOUND' as GameErrorCode })), saved: [] as Taken[], before: null, after: null, progress: false };
    const definition = await gameDefinition(tx, session.gameVersionId);
    const round: Round = { session, run, definition, extra: await prepare(tx, session, run, definition) };
    const players = batch.map(item => item.playerId); const keys = batch.map(item => item.actorKey); const commands = batch.map(item => item.command.commandId);
    const [facts] = await tx.$queryRaw<{ version: bigint | null; seated: string[]; answered: string[]; done: string[] }[]>`
      SELECT (SELECT version FROM room_versions WHERE "sessionId" = ${sessionId}::uuid) AS version,
        ARRAY(SELECT id::text FROM session_players WHERE "sessionId" = ${sessionId}::uuid AND id = ANY(${players}::uuid[]) AND "leftAt" IS NULL) AS seated,
        ARRAY(SELECT "actorKey" FROM submissions WHERE "stageRunId" = ${run?.id ?? null}::uuid AND "slotKey" = 'answer' AND "actorKey" = ANY(${keys}::text[])) AS answered,
        ARRAY(SELECT "actorKey" || ' ' || "commandKey"::text FROM game_commands WHERE "sessionId" = ${sessionId}::uuid AND "commandKey" = ANY(${commands}::uuid[])) AS done`;
    const files = await readFiles(tx, sessionId, run?.id ?? null, batch.flatMap(item => storedId(item.command.value) ?? []));
    const seated = new Set(facts!.seated); const answered = new Set(facts!.answered); const done = new Set(facts!.done);
    const saved: Taken[] = []; const refused: { item: Taken; code: GameErrorCode }[] = [];
    for (const item of batch) {
      if (done.has(`${item.actorKey} ${item.command.commandId}`)) continue; // written before (a retry after a lost commit)
      const check = !seated.has(item.playerId) ? 'FORBIDDEN' : answered.has(item.actorKey) ? 'ALREADY_SUBMITTED' : answerCheck(round, item.playerId, item.command, item.receivedAt, files);
      if (check) refused.push({ item, code: check === 'other' ? 'INVALID_STATE' : check });
      else { saved.push(item); answered.add(item.actorKey); }
    }
    if (!saved.length || !run) return { refused, saved: [], before: facts!.version, after: facts!.version, progress: true };
    const revision = session.revision + 1; const entry = locateRunStage(definition, run)!;
    const receipts = new Map(saved.map(item => [item.command.commandId, { ...item.receipt, revision }]));
    // Each answer keeps the moment it came in: speed places go by it.
    await tx.submission.createMany({ data: saved.map(item => ({ id: item.submissionId, sessionId, stageRunId: run.id, actorKey: item.actorKey, playerId: item.playerId, value: item.value as Prisma.InputJsonValue, receivedAt: item.receivedAt })) });
    // Each upload becomes its answer's file.
    const linked = saved.flatMap(item => { const stored = storedId(item.command.value); return stored ? [[stored, item.submissionId] as const] : []; });
    if (linked.length) await tx.$executeRaw`UPDATE assets a SET "submissionId" = v.sub FROM unnest(${linked.map(pair => pair[0])}::uuid[], ${linked.map(pair => pair[1])}::uuid[]) AS v(asset, sub) WHERE a.id = v.asset`;
    const rows = await tx.gameCommand.createManyAndReturn({ data: saved.map(item => ({ sessionId, commandKey: item.command.commandId, actorKey: item.actorKey, type: item.command.type, requestHash: item.requestHash, result: receipts.get(item.command.commandId)! as Prisma.InputJsonValue })), select: { id: true, commandKey: true } });
    const commandOf = new Map(rows.map(row => [row.commandKey, row.id]));
    await tx.auditEvent.createMany({ data: saved.map((item, eventIndex) => ({ sessionId, commandId: commandOf.get(item.command.commandId)!, revision, eventIndex, kind: item.command.type, details: { stageRunId: run.id, submissionId: item.submissionId } })) });
    const awards = saved.flatMap(item => answerAwards(entry.stage, round.extra, run.id, item).map(award => ({ award, commandId: commandOf.get(item.command.commandId)! })));
    if (awards.length) await tx.scoreEntry.createMany({ data: awards.map(({ award, commandId }) => ({ sessionId, commandId, recipientPlayerId: award.playerId ?? null, recipientTeamId: award.teamId ?? null, lineupId: award.lineupId ?? null, stageRunId: award.stageRunId, amountMilli: award.amountMilli, awardKey: award.awardKey, reason: award.reason, kind: award.kind ?? 'AWARD' })) });
    const allIn = await closeSoonWhenAllIn(tx, session, definition, run.id, saved[saved.length - 1]!.receivedAt);
    const [written] = await tx.$queryRaw<{ id: string; state: Prisma.JsonValue; status: string }[]>`
      UPDATE game_sessions SET revision = ${revision}, "updatedAt" = ${new Date()} WHERE id = ${sessionId}::uuid RETURNING id, state, status::text AS status`;
    const found = await answerProgress(tx, definition, run, { state: session.state, status: session.status }, sessionId, null, allIn && { ...allIn, session: written! });
    const changed = SessionChangedSchema.parse({ formatVersion: 1, type: 'session.changed', sessionId, revision });
    // Nothing but the count changed: every screen and phone hears the count, the answering phones too (they show their
    // own answer already, from the desk's confirmation). Otherwise the full notice.
    const notice = found ? { type: 'session.progress', payload: SessionProgressSchema.parse({ ...changed, type: 'session.progress', stageRunId: found.stageRunId, submittedCount: found.submittedCount, answeredIds: found.answeredIds }) } : { type: changed.type, payload: changed };
    await tx.outboxEvent.createMany({ data: [
      { sessionId, revision, eventIndex: 0, audience: 'HOST', audienceKey: 'host', ...notice },
      { sessionId, revision, eventIndex: 1, audience: 'DISPLAY', audienceKey: 'display', ...notice },
      { sessionId, revision, eventIndex: 2, audience: 'PLAYER', audienceKey: 'players', ...notice },
    ] });
    const [end] = await tx.$queryRaw<{ version: bigint | null }[]>`SELECT version FROM room_versions WHERE "sessionId" = ${sessionId}::uuid`;
    return { refused, saved, before: facts!.version, after: end?.version ?? null, progress: Boolean(found), revision };
  }, { maxWait: 2000, timeout: 5000 }));
  for (const { item, code } of result.refused) refuse(writer, sessionId, item, code);
  // The room in memory follows: its new revision and who answered, unless something else changed it (its version moved
  // by another writer, or the round changed with these answers): then it is read again for the next answer.
  const gate = room.gate;
  if (gate && gate.epoch === room.epoch) {
    if (!result.progress || gate.version === null || result.before !== gate.version) room.gate = undefined;
    else if ('revision' in result && result.revision !== undefined) { gate.session = { ...gate.session, revision: result.revision }; for (const item of result.saved) gate.answered.add(item.actorKey); gate.version = result.after; }
  }
  if (result.saved.length) writer.written?.(sessionId, result.saved.length);
}
