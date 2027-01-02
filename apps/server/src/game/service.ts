import { performance } from 'node:perf_hooks';
import { AWARD_SECONDS, CommandReceiptSchema, GameCommandSchema, OPEN_INVITES_DEFAULT, hostPhoneMay, PLAYER_COMMANDS, SessionChangedSchema, SessionProgressSchema, SessionClockSchema, SessionOwnProgressSchema, SessionPlaySchema, type CommandReceipt, type SessionOwnProgress, type GameErrorCode } from '@party/contracts';
import { answerProgress, clockChange, onlyAnswersSince } from './answer-progress.js';
import { authorizeRead, readForCommand } from './command-read.js';
import type { Prisma, PrismaClient, SessionStatus } from '../generated/prisma/client.js';
import { applyCommand } from './commands.js';
import { closeSoonWhenAllIn, type AllInRead } from './auto-close.js';
import type { LiveSignals } from '../minigames/tap-race/live.js';
import { assertExecutable, contentHash, parseDefinition, gameDefinition } from './definition.js';
import { startingRoomSettings } from './room-settings.js';
import { GameError, requireGame } from './errors.js';
import type { Clock } from './timing.js';
import { actorKey, checkRevision, requireHost, TrustedActorSchema, type TrustedActor } from './model.js';
import { payGameChips } from '../side-games/earnings.js';
import { freshAwardKeys } from './undo.js';
import { roomQueue, RoomQueueFull } from './room-queue.js';
import { answerDesk, type AnswerRefusal, type DeskWriter, type OwnAnswer } from './answer-desk.js';
import { onlyPlayChanged } from '../minigames/shared/notice.js';

/** ACCEPTED: an answer confirmed from memory, written behind it (answer-desk.ts); a refusal after that comes as `answerRefused`. */
export interface CommandObservation { type: string; outcome: 'COMMITTED' | 'REPLAYED' | 'ACCEPTED' | GameErrorCode; durationMs: number }

/**
 * `live`: optional signals from connected phones that help judge minigame results (see minigames/tap-race/live.ts).
 * `afterCommit`: work that follows a committed command off the game's path (a Who wrote this? round's results file).
 */
export interface AfterCommit { whoWroteDone?: (sessionId: string, runId: string) => void;
  /** Answers confirmed from memory were written (the room's notice is in the outbox). */
  answersWritten?: (sessionId: string, count: number) => void;
  /** An answer confirmed from memory that the room refused after all when it was written: tell that player's phone. */
  answerRefused?: (sessionId: string, playerId: string, refusal: AnswerRefusal) => void;
  answersFailed?: (sessionId: string, error: unknown) => void }
const stepAnswers = (tx: Prisma.TransactionClient, stageRunId: string) => tx.submission.count({ where: { stageRunId, slotKey: 'answer' } });

export function createGameService(client: PrismaClient, observe?: (event: CommandObservation) => void, clock: Clock = () => new Date(), live?: LiveSignals, afterCommit?: AfterCommit) {
  const writer: DeskWriter = { client, live, refused: (...args) => afterCommit?.answerRefused?.(...args), written: (...args) => afterCommit?.answersWritten?.(...args), failed: (...args) => afterCommit?.answersFailed?.(...args) };
  return {
    /** Answers still in memory for a room's views and receipts (answer-desk.ts), and the write of all of them (a planned stop). */
    desk: { pending: answerDesk.pending, receipt: answerDesk.receipt, settleAll: answerDesk.settleAll },
    /**
     * `told.ownProgress`: an answer that changed nothing but the count, with the answer as the answering phone's view shows it (answer-progress.ts); called once it is committed.
     * `told.receivedAt`: when the command reached the server, if that was before now.
     * `told.early`: a player's answer may be confirmed from memory and written behind (answer-desk.ts); it is called with
     * the answer as the phone's view shows it, before the receipt comes back. Without it every command is saved first.
     */
    async execute(trustedActor: TrustedActor, input: unknown, told?: { ownProgress?: (progress: SessionOwnProgress) => void; early?: (own: OwnAnswer) => void; receivedAt?: Date }): Promise<CommandReceipt> {
      const start = performance.now();
      // Receipt time decides deadlines (and a buzz's early lock); lock or database delay never makes an on-time answer
      // late. `told.receivedAt`: when the command reached the server (network.ts), before its sign-in was checked.
      const receivedAt = told?.receivedAt ?? clock();
      let type = 'invalid';
      let outcome: CommandObservation['outcome'] = 'GAME_UNAVAILABLE';
      try {
        const parsed = GameCommandSchema.safeParse(input);
        requireGame(parsed.success, 'INVALID_COMMAND');
        const actor = TrustedActorSchema.safeParse(trustedActor);
        requireGame(actor.success, 'FORBIDDEN');
        const command = parsed.data;
        type = command.type;
        const key = actorKey(actor.data);
        const requestHash = contentHash(command);
        if (told?.early && command.type === 'submission.submit' && actor.data.role === 'player') {
          const taken = await answerDesk.take(writer, actor.data, command, key, requestHash, receivedAt);
          if (taken) { outcome = 'ACCEPTED'; try { told.early(taken.own); } catch { /* the phone reads its room */ } return taken.receipt; }
        }
        // Any other command waits for the room's answers still in memory (answer-desk.ts), and answers go the usual way meanwhile.
        const release = answerDesk.hold(command.sessionId);
        const committed = await (async () => { try { await answerDesk.settle(command.sessionId);
        // Its room's turn first (room-queue.ts): waiting here holds no database connection; the host's commands go first.
        return await roomQueue.run(command.sessionId, actor.data.role === 'host', () => client.$transaction(async tx => {
          // The transaction's time limits, then one DB-owned lock for every command writer, including creation before
          // a session row exists (hash collisions only serialize unrelated rooms): one trip to the database, not three.
          // set_config(…, true) is SET LOCAL; the limits are set before the lock is waited for (left to right).
          await tx.$queryRaw`SELECT set_config('lock_timeout', '1500ms', true), set_config('statement_timeout', '2500ms', true), pg_advisory_xact_lock(hashtextextended(${command.sessionId}, 0))::text AS locked`;
          // The room, its latest round and a player's sign-in, in one trip after the lock (command-read.ts).
          const read = await readForCommand(tx, command.sessionId, actor.data, new Date());
          let session = read.session;
          const creating = !session;
          if (!session) {
            requireGame(command.type === 'session.create', 'NOT_FOUND');
            requireHost(actor.data);
            requireGame(actor.data.role === 'host', 'FORBIDDEN');
            const version = await tx.gameVersion.findUnique({ where: { id: command.gameVersionId }, include: { game: true } });
            requireGame(version && version.game.creatorId === actor.data.creatorId && !version.game.archivedAt, 'FORBIDDEN');
            const definition = parseDefinition(version.definition);
            requireGame(version.definitionFormat === definition.formatVersion && contentHash(definition) === version.contentHash, 'INVALID_DEFINITION');
            assertExecutable(definition);
            // A new room starts with side games on and chips off unless the game says otherwise; the host can switch both.
            // The game's own room settings (scores, reactions, break votes, closing a round) are its starting values.
            session = await tx.gameSession.create({ data: { id: command.sessionId, gameVersionId: version.id, hostId: actor.data.creatorId, mode: command.mode, state: { sideGames: definition.sideGames ?? true, chips: definition.chips ?? false, openInvites: definition.openInvites ?? OPEN_INVITES_DEFAULT, quickTimeSeconds: definition.quickTimeSeconds ?? 30, getReadySeconds: definition.getReadySeconds ?? 0, idleCloseMinutes: definition.idleCloseMinutes ?? 0, keepOpen: false, autoRevealSeconds: definition.autoRevealSeconds ?? null, birthdayVote: definition.birthdayVote ?? false, awardAuto: definition.finale?.auto ?? true, awardSeconds: definition.finale?.seconds ?? AWARD_SECONDS.standard, ...startingRoomSettings(definition) } }, include: { gameVersion: true } });
          }
          await authorizeRead(tx, session, actor.data, read);
          if (!PLAYER_COMMANDS.includes(command.type)) requireHost(actor.data);
          if (actor.data.role === 'host' && actor.data.actingPlayerId) requireGame(hostPhoneMay(command), 'FORBIDDEN');
          if ((command.type === 'stage.autoReveal' || command.type === 'stage.cardFailed')) requireGame(actor.data.role === 'host' && !actor.data.credentialProof && !actor.data.actingPlayerId, 'FORBIDDEN');
          const previous = await tx.gameCommand.findUnique({ where: { sessionId_actorKey_commandKey: { sessionId: session.id, actorKey: key, commandKey: command.commandId } } });
          if (previous) {
            requireGame(previous.requestHash === requestHash, 'COMMAND_KEY_REUSED');
            return { receipt: CommandReceiptSchema.parse(previous.result), replayed: true };
          }
          requireGame(command.type !== 'session.create' || creating, 'INVALID_STATE');
          // The host's round commands are taken when only answers came in after what the host saw (answer-progress.ts).
          if ('expectedRevision' in command && command.expectedRevision !== session.revision && await onlyAnswersSince(tx, session, command)) checkRevision(session, { ...command, expectedRevision: session.revision } as typeof command);
          else checkRevision(session, command);
          // Fetched and checked (format, content hash) once per saved version: gameDefinition in definition.ts.
          const definition = await gameDefinition(tx, session.gameVersionId);
          assertExecutable(definition);
          // A player's answer: the round as it was, to tell whether the answer changed anything but the count (answer-progress.ts).
          const runBefore = (actor.data.role === 'player' && command.type === 'submission.submit') || (actor.data.role === 'host' && command.type === 'stage.timer') ? read.run : undefined;
          const sessionBefore = { state: session.state, status: session.status };
          // The run just read is the one the command checks (a copy: the command may change its own).
          let allIn: AllInRead | null = null;
          // A step game's move: its round's answers before it (a side that finishes adds one, which the room must read).
          const stepsBefore = (command.type === 'minigame.move' || command.type === 'minigame.decide') && read.run?.id === command.stageRunId ? await stepAnswers(tx, command.stageRunId) : null;
          const effect = await applyCommand(tx, session, definition, actor.data, command, receivedAt, live, structuredClone(read.run));
          if ((command.type === 'submission.submit' || command.type === 'minigame.move' || command.type === 'minigame.decide' || command.type === 'undercover.act') && effect.stageRunId) allIn = await closeSoonWhenAllIn(tx, session, definition, effect.stageRunId, receivedAt);
          const revision = session.revision + 1;
          const result = CommandReceiptSchema.parse({ formatVersion: 1, commandId: command.commandId, sessionId: session.id, revision, type: command.type, stageRunId: effect.stageRunId, submissionId: effect.submissionId });
          // The command's record, the room's new revision and its audit row in one trip (they do not depend on each other);
          // the room as the command left it comes back for answer-progress.ts (no second read). Audit stores references,
          // not jokes, answers or correct-choice data.
          const details = { stageRunId: effect.stageRunId, submissionId: effect.submissionId, ...(effect.decision ? { routeDecision: { optionKey: effect.decision.voteSnapshot.optionKey, reason: effect.decision.reason } } : {}) };
          const [written] = await tx.$queryRaw<{ commandId: string; id: string; state: Prisma.JsonValue; status: SessionStatus }[]>`
            WITH saved AS (
              INSERT INTO game_commands ("sessionId", "commandKey", "actorKey", type, "requestHash", result, undo)
              VALUES (${session.id}::uuid, ${command.commandId}::uuid, ${key}, ${type}, ${requestHash}, ${JSON.stringify(result)}::jsonb, ${effect.undo ? JSON.stringify(effect.undo) : null}::jsonb)
              RETURNING id),
            room AS (UPDATE game_sessions SET revision = ${revision}, "updatedAt" = ${new Date()} WHERE id = ${session.id}::uuid RETURNING id, state, status::text AS status),
            audit AS (INSERT INTO audit_events ("sessionId", "commandId", revision, kind, details) SELECT ${session.id}::uuid, saved.id, ${revision}, ${type}, ${JSON.stringify(details)}::jsonb FROM saved)
            SELECT saved.id AS "commandId", room.id, room.state, room.status FROM saved, room`;
          const saved = { id: written!.commandId }; const sessionAfter = { id: written!.id, state: written!.state, status: written!.status };
          if (effect.verdict) await tx.answerVerdict.create({ data: { ...effect.verdict, sessionId: session.id, commandId: saved.id, revision } });
          if (effect.judgments?.length) await tx.stageJudgment.createMany({ data: effect.judgments.map(judgment => ({ ...judgment, sessionId: session.id, commandId: saved.id })) });
          // The route outcome references this command; the database allows exactly one per route run.
          if (effect.decision) await tx.routeDecision.create({ data: { ...effect.decision, voteSnapshot: effect.decision.voteSnapshot, sessionId: session.id, commandId: saved.id } });
          if (effect.awards?.length) await tx.scoreEntry.createMany({ data: (await freshAwardKeys(tx, session.id, effect.awards, command.commandId, effect.keysAreNew)).map(award => ({ sessionId: session.id, commandId: saved.id,
            recipientPlayerId: award.playerId ?? null, recipientTeamId: award.teamId ?? null, lineupId: award.lineupId ?? null,
            stageRunId: award.stageRunId, amountMilli: award.amountMilli, awardKey: award.awardKey, reason: award.reason, kind: award.kind ?? 'AWARD', reversesEntryId: award.reversesEntryId ?? null })) });
          // The game just ended: players earn their chips (rooms with chips on), now that the last points are saved.
          if ((command.type === 'stage.advance' || command.type === 'stage.timeout') && (await tx.gameSession.findUniqueOrThrow({ where: { id: session.id }, select: { status: true } })).status === 'FINISHED') await payGameChips(tx, session.id, definition);
          const changed = SessionChangedSchema.parse({ formatVersion: 1, type: 'session.changed', sessionId: session.id, revision });
          const found = runBefore && actor.data.role === 'player' ? await answerProgress(tx, definition, runBefore, sessionBefore, session.id, effect.submissionId ?? null, allIn && { ...allIn, session: sessionAfter }) : null;
          const progress = found ? { stageRunId: found.stageRunId, submittedCount: found.submittedCount, answeredIds: found.answeredIds } : null;
          const clock = runBefore && command.type === 'stage.timer' ? await clockChange(tx, definition, runBefore, sessionBefore, session.id) : null;
          // A move that changed nothing but one part of its round's play (Draw together's table; a step game's sides, no side
          // finished; a player's move on a quiz board): each phone is sent that part as its own view shows it (shared/notice.ts).
          let runAfter: Awaited<ReturnType<typeof tx.stageRun.findUnique>> = null;
          const part = command.type === 'together.act' ? 'together' as const : stepsBefore !== null ? 'steps' as const
            : command.type.startsWith('quizBoard.') && actor.data.role === 'player' ? 'quizBoard' as const : null;
          const partOnly = part && effect.stageRunId && !effect.awards?.length && !effect.verdict && !effect.judgments?.length && !effect.decision
            && sessionAfter.status === sessionBefore.status && JSON.stringify(sessionAfter.state) === JSON.stringify(sessionBefore.state)
            && (part !== 'steps' || stepsBefore === await stepAnswers(tx, effect.stageRunId))
            // A quiz board's command says so itself (it writes only the board unless the board ended): no read inside the room's lock.
            && (part === 'quizBoard' ? effect.boardOnly === true : onlyPlayChanged(read.run, runAfter = await tx.stageRun.findUnique({ where: { id: effect.stageRunId } }), part));
          const play = partOnly ? SessionPlaySchema.parse({ ...changed, type: 'session.play', stageRunId: effect.stageRunId, part,
            ...(runAfter ? { clock: { deadlineAt: runAfter.deadlineAt?.toISOString() ?? null, pausedRemainingMs: runAfter.pausedRemainingMs } } : {}) }) : null;
          // The other phones hear only the new count; the one that answered reads its room (audienceKey names it).
          // More time on an open question: the phones hear only the new end.
          const players = progress && actor.data.role === 'player'
            ? { audienceKey: `progress:${actor.data.playerId}`, type: 'session.progress', payload: SessionProgressSchema.parse({ ...changed, type: 'session.progress', ...progress }) }
            : clock ? { audienceKey: 'players', type: 'session.clock', payload: SessionClockSchema.parse({ ...changed, type: 'session.clock', ...clock }) }
            : play ? { audienceKey: 'players', type: 'session.play', payload: play }
            : { audienceKey: 'players', type: changed.type, payload: changed };
          // The host's screen and the shared screen gain only the count too (checked for every built-in game by
          // test/database/game/answer-progress): told as much, they do not read the room after every answer either.
          const screens = progress ? { type: 'session.progress', payload: SessionProgressSchema.parse({ ...changed, type: 'session.progress', ...progress }) } : { type: changed.type, payload: changed };
          await tx.outboxEvent.createMany({ data: [
            { sessionId: session.id, revision, eventIndex: 0, audience: 'HOST', audienceKey: 'host', ...screens },
            { sessionId: session.id, revision, eventIndex: 1, audience: 'DISPLAY', audienceKey: 'display', ...screens },
            { sessionId: session.id, revision, eventIndex: 2, audience: 'PLAYER', ...players },
          ] });
          const ownProgress = progress && found?.own ? SessionOwnProgressSchema.parse({ ...changed, type: 'session.progress', ...progress, ownSubmission: found.own }) : undefined;
          return { receipt: result, replayed: false, whoWroteDone: effect.whoWroteDone, ownProgress };
        }, { maxWait: 2000, timeout: 5000 })); // READ COMMITTED, as every connection starts (database/client.ts)
        } finally { release(); } })();
        outcome = committed.replayed ? 'REPLAYED' : 'COMMITTED';
        if (!committed.replayed && 'whoWroteDone' in committed && committed.whoWroteDone) {
          try { afterCommit?.whoWroteDone?.(committed.receipt.sessionId, committed.whoWroteDone); } catch { /* isolated follow-up */ }
        }
        if (!committed.replayed && 'ownProgress' in committed && committed.ownProgress) {
          try { told?.ownProgress?.(committed.ownProgress); } catch { /* the phone reads its room instead */ }
        }
        return committed.receipt;
      } catch (error) {
        const safe = error instanceof GameError ? error : new GameError('GAME_UNAVAILABLE', { cause: error instanceof RoomQueueFull ? 'room queue full' : error });
        outcome = safe.code;
        throw safe;
      } finally {
        // A telemetry outage must not turn an already committed action into an
        // apparent failure. Observers receive no submitted values or credentials.
        try { observe?.({ type, outcome, durationMs: performance.now() - start }); } catch { /* isolated observer */ }
      }
    },
  };
}
