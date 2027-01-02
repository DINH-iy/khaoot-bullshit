import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { testSeat } from './test-seat.js';
import { io, type Socket } from 'socket.io-client';
import { createLiveStrokes } from '../drawing/live-strokes.js';
import { createTogetherLines } from '../minigames/draw-together/live-lines.js';
import { createReactionStore } from '../room-extras/reactions.js';
import { createPoolAimStore } from '../head-to-head/eight-ball/live-aim.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { quietRefusal, refusalText } from './refusals.js';
import { withPush } from '../quiz-board/live.js';
import { estimateClockOffset, type ClockSample } from './clock-offset.js';
import { isUnavailablePageError } from '../navigation.js';
import { deviceLog, note, sendGameOver, setLogRoom } from '../diagnostics/recorder.js';
const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);
/** How often an action the server was too busy for goes again by itself (1, 2, 4, then every 5 s: about half a minute). */
const BUSY_RETRIES = 8;
/** A phone loads a change after a random 100–300 ms, and never later than 1 s after the first change it heard of. */
const PHONE_SPREAD_MS = [100, 300] as const; const PHONE_MAX_WAIT_MS = 1000;
// A phone's own move whose change the server tells as a play notice when it changed only that part of the round (at most
// 300 ms held, then the next publishing round): how long the phone waits for it before it reads the room.
const PLAY_NOTICE_WAIT_MS = 800;
const playNoticeFollows = (command: GameCommand) => command.type === 'together.act' || command.type === 'minigame.move' || command.type.startsWith('quizBoard.');
/** The host and the shared screen load a change at once, then at most this often while changes keep coming. */
const SCREEN_GAP_MS = 150;
/** With heartbeats saying the room has not moved, it is still read this often: a few things change without a new revision. */
const SLOW_SYNC_MS = 60_000;
import { MapTurnSchema, type MapTurn } from '../minigames/where-in-the-world/host-turn.js';
import { StreetLookSchema, type StreetLook } from '../minigames/where-in-the-world/street-look.js';
import { QuizBoardPushSchema, SessionProgressSchema, SessionOwnProgressSchema, SessionOwnAnswerSchema, SessionAnswerRefusedSchema, SessionClockSchema, SessionPlayViewSchema, type QuizBoardPush, MediaControlSchema, MediaStatusSchema, type MediaControl, type MediaStatus, type MediaReady, MusicProgressSchema, type MusicProgress, CommandReceiptSchema, GameCommandSchema, GameErrorCodeSchema, type TogetherStroke, HeartbeatReplySchema, RoomFilesSchema, type FilesState, type RoomFiles, RoomSnapshotSchema, SessionChangedSchema, type GameCommand, type PoolAim, type RoomReply, type RoomSnapshot, type HotWord } from '@party/contracts';

/** How long an action may wait for the server before it shows as “Not confirmed yet”. */
const LATE_MS = 2500;

/** How long a lost connection waits before the screens say so (it usually comes back within this). */
export const CONNECTION_GRACE_MS = 3000;
const LOST = new Set(['Disconnected — reconnecting', 'Connection unavailable']);

export function useRoom(sessionId: string | undefined, display = false) {
  const [loaded, setSnapshot] = useState<RoomSnapshot>(); const [boardNow, setBoardNow] = useState<QuizBoardPush | null>(null);
  // A quiz board's buzzers, a moment before the room itself is loaded again.
  const snapshot = useMemo(() => withPush(loaded, boardNow), [loaded, boardNow]);
  const [connection, setConnection] = useState('Connecting');
  // What the screens show: a lost connection only after CONNECTION_GRACE_MS, so a short blip that comes back by itself
  // does not flash "Disconnected" (owner, 15 Dec 2026). `connection` stays exact: nothing can be sent while it is lost.
  const [shownConnection, setShownConnection] = useState(connection);
  useEffect(() => {
    if (!LOST.has(connection)) { setShownConnection(connection); return; }
    const timer = setTimeout(() => setShownConnection(connection), CONNECTION_GRACE_MS);
    return () => clearTimeout(timer);
  }, [connection]);
  const [deniedSession, setDeniedSession] = useState<string>();
  const [seatTaken, setSeatTaken] = useState(false);
  const [message, setMessage] = useState(''); const [samples, setSamples] = useState<number[]>([]); const [reconnects, setReconnects] = useState(0); const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState<GameCommand>(); const [saving, setSaving] = useState(false);
  // The action waits longer than LATE_MS for the server (or the connection is down): “Not confirmed yet” (board HostRoomRetry).
  const [late, setLate] = useState(false); const lateTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined); const [clockOffset, setClockOffset] = useState(0); const [confirmMs, setConfirmMs] = useState<number | null>(null); const [savedAt, setSavedAt] = useState<number | null>(null);
  // Live minigame signals: GO the moment it happens, and the running tap counts of a race.
  // Counts challenge updates pushed to this phone; the challenges sheet reloads when it changes.
  const [displayMusic, setDisplayMusic] = useState<MusicProgress>();
  const [challengeTick, setChallengeTick] = useState(0);
  const [points, setPoints] = useState<{ stageRunId: string; playerId: string; at: { lat: number; lon: number }; until: number }[]>([]);
  // Street view (page 45): where the host looks (shared screens, Only the host), and which phones could not load it (the host).
  const [look, setLook] = useState<StreetLook | null>(null);
  // Where the host turned the results' map to (the shared screens).
  const [turn, setTurn] = useState<MapTurn | null>(null);
  const [streetFails, setStreetFails] = useState<{ stageRunId: string; playerIds: string[] } | null>(null);
  // Hot & cold (page 44, board 11): everyone's last tap for the shared screen (never the warm words), by player.
  const [probes, setProbes] = useState<{ stageRunId: string; taps: Record<string, { n: number; found: boolean; at?: { lat: number; lon: number } }> } | null>(null);
  const [go, setGo] = useState<{ stageRunId: string; goAt: string; receivedAt: number } | null>(null); const [progress, setProgress] = useState<{ stageRunId: string; counts: { playerId: string; count: number }[] } | null>(null);
  // The soundboard: the latest sound to play (screens), and until when this phone waits before its next one (server time).
  // The host's latest play, pause or restart for the shared screen's media.
  const [mediaControl, setMediaControl] = useState<(MediaControl & { id: number }) | null>(null);
  const [mediaStatus, setMediaStatus] = useState<MediaStatus | null>(null);
  // How far the phones and the shared screen are with the game's big files (page 56); only the host's screens hear it.
  const [roomFiles, setRoomFiles] = useState<RoomFiles>();
  const [soundEvent, setSoundEvent] = useState<{ id: number; playerId: string; sound: number } | null>(null); const [soundUntil, setSoundUntil] = useState(0);
  const [liveStrokes] = useState(createLiveStrokes); const [togetherLines] = useState(createTogetherLines); const [reactions] = useState(createReactionStore); const [poolAims] = useState(createPoolAimStore);
  const socketRef = useRef<Socket | undefined>(undefined); const pendingRef = useRef<GameCommand | undefined>(undefined); const sendRef = useRef<(command: GameCommand) => void>(() => {});
  // What the host was looking at when acting: used to decide whether a conflicting action is still meant.
  const latestRef = useRef<RoomSnapshot | undefined>(undefined); const basisRef = useRef('');
  const basisOf = (state: RoomSnapshot | undefined) => state ? `${state.view.status}:${state.view.stage?.id ?? ''}:${state.view.stage?.status ?? ''}:${state.view.stage?.revealed ?? ''}` : '';
  const storageKey = `party_pending_${sessionId ?? ''}`;
  const remember = useCallback((command?: GameCommand) => {
    pendingRef.current = command; setPending(command);
    if (!command) { clearTimeout(lateTimer.current); setLate(false); }
    try { if (command) localStorage.setItem(storageKey, JSON.stringify(command)); else localStorage.removeItem(storageKey); }
    catch { setMessage(r('noRetain')); }
  }, [storageKey]);
  useEffect(() => {
    // Another room (back to the lobby): nothing of the previous room may show or act in the meantime.
    setSnapshot(undefined);
    setDisplayMusic(undefined); setRoomFiles(undefined);
    setDeniedSession(undefined); setSeatTaken(false);
    if (!sessionId) return;
    try { const saved = localStorage.getItem(storageKey); if (saved && saved.length < 6000) { const parsed = GameCommandSchema.safeParse(JSON.parse(saved)); if (parsed.success && parsed.data.sessionId === sessionId) { pendingRef.current = parsed.data; setPending(parsed.data); setLate(true); } } } catch { /* Online submission remains available. */ }
    let mounted = true; let syncing = false; let syncAgain = false; let reconciled = false; let connections = 0; let debounce: ReturnType<typeof setTimeout> | undefined; let firstAsk: number | undefined; let lastScreenSync = 0; let lastSynced = 0;
    // A failed sync tries again by itself (0.5 s, then up to 3 s apart): otherwise a screen whose sync failed (a busy server
    // as every screen loads the end of the game) keeps the old screen until something else changes, which may be never.
    let syncRetry: ReturnType<typeof setTimeout> | undefined; let syncFailures = 0; let syncMessage = '';
    // The phone's clock against the server's: from heartbeats once there are any (see clock-offset.ts), until then from a snapshot.
    let clockSamples: ClockSample[] = [];
    let sawPlaying = false; let admissionRetries = 0; let admissionTimer: ReturnType<typeof setTimeout> | undefined;
    // An action the server did not confirm in time is sent again by itself, with the same command id: the server
    // answers a repeat with its first receipt, so it can never happen twice. A confirmation or a refusal ends it.
    let retryTimer: ReturnType<typeof setTimeout> | undefined; let retries = 0;
    const retryLater = (command: GameCommand) => {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => { if (mounted && socket.connected && pendingRef.current?.commandId === command.commandId) transmit(command); }, Math.min(5000, 1000 * 2 ** retries++));
    };
    const markLate = (command: GameCommand, now = false) => {
      clearTimeout(lateTimer.current);
      if (now) { setLate(true); return; }
      lateTimer.current = setTimeout(() => { if (mounted && pendingRef.current?.commandId === command.commandId) setLate(true); }, LATE_MS);
    };
    // Its own connection (forceNew): sharing the page's earlier one (the editor's live editing, opened before this room's
    // cookie existed) would sign in with that connection's cookies, which may not hold this room's (Game preview).
    const socket = io({ autoConnect: false, forceNew: true, auth: { sessionId, ...(display ? { display: true } : {}), ...(testSeat ? { seat: testSeat } : {}) }, reconnectionAttempts: Infinity, reconnectionDelay: 500, reconnectionDelayMax: 5000, timeout: 8000,
      // Straight onto a WebSocket (no long-polling start and upgrade); a network that blocks it falls back to polling.
      transports: ['websocket', 'polling'], tryAllTransports: true }); socketRef.current = socket;
    // A phone this room refused stays out: nothing below connects it again.
    let refused = false;
    const denyAccess = (cause: unknown) => {
      // A seat taken over on another phone says so (board StDenied); any other refusal leaves the room quietly.
      const code = cause instanceof Error ? cause.message : cause;
      if (code === 'SEAT_TAKEN') setSeatTaken(true);
      refused = true; setSnapshot(undefined); setDeniedSession(sessionId);
    };
    // Commands go in the device log with their answer and time; syncs only when they fail or are slow,
    // heartbeats only as round-trip figures (they come every 10 seconds).
    const logged = (event: string, input: unknown, code: string, ms: number) => {
      if (event === 'room.heartbeat') { if (code === 'ok') deviceLog.heartbeat.add(ms); else note({ kind: 'command', what: event, code, ms }); return; }
      if (event === 'room.sync' && code === 'ok' && ms < 1500) return;
      const type = event === 'room.command' && typeof (input as { type?: unknown } | null)?.type === 'string' ? ` ${(input as { type: string }).type}` : '';
      if (code === 'ok') deviceLog.requests.add(ms);
      note({ kind: 'command', what: `${event}${type}`, code, ms });
    };
    const emit = <T,>(event: string, input: unknown): Promise<T> => new Promise((resolve, reject) => {
      if (!socket.connected) { note({ kind: 'command', what: event, code: 'not connected' }); reject(new Error(r('notConnected'))); return; }
      const start = performance.now();
      socket.timeout(5000).emit(event, input, (error: Error | null, reply: RoomReply<T>) => {
        const ms = Math.round(performance.now() - start);
        logged(event, input, error ? 'timeout' : !reply ? 'invalid reply' : reply.ok ? 'ok' : reply.error.code, ms);
        if (error) reject(Object.assign(new Error(r('notConfirmedReconnect')), { timedOut: true }));
        else if (!reply?.ok) reject(new Error(reply && !reply.ok ? reply.error.code : r('invalidReply'))); else resolve(reply.data);
      });
    });
    const transmit = (command: GameCommand, attempt = 0) => {
      if (!socket.connected) { setSaving(false); setMessage(r('retained')); markLate(command, true); return; }
      setSaving(true); const start = performance.now();
      markLate(command, retries > 0);
      void emit('room.command', command).then(data => {
        const receipt = CommandReceiptSchema.parse(data);
        if (!mounted || receipt.commandId !== pendingRef.current?.commandId) return;
        retries = 0; clearTimeout(retryTimer);
        // Buttons stay disabled until the screen shows the result, so a quick next press is based on the new state.
        // A confirmed action needs no message; its timing goes to the connection details.
        // The screen already shows the room as it was after this action (the answer's own notice): nothing to read.
        remember(); setMessage(''); setConfirmMs(Math.round(performance.now() - start)); setSavedAt(Date.now());
        if (receipt.revision <= (latestRef.current?.view.revision ?? -1)) return undefined;
        // A phone's own move in Draw together, a step game or on a quiz board: its notice (room.play, server
        // minigames/shared/notice.ts) follows the confirmation a moment later with the new view; the room is read only
        // if it does not come.
        return latestRef.current?.role === 'player' && playNoticeFollows(command) ? untilRevision(receipt.revision).then(shown => shown ? undefined : sync()) : sync();
      }).catch(error => {
        if (!mounted) return;
        // Every saved answer advances the room revision, so a host action often
        // arrives one revision late. If the round is otherwise as the host saw it,
        // the same action is re-sent against the new revision instead of failing.
        if (error instanceof Error && error.message === 'REVISION_CONFLICT' && 'expectedRevision' in command && basisRef.current && attempt < 3) {
          void emit('room.sync', { sessionId }).then(data => {
            const state = RoomSnapshotSchema.parse(data); if (!mounted) return;
            latestRef.current = state; setSnapshot(state);
            // A bench jump (go to that question) means the same whatever the round was doing, so it is always sent again.
            if (command.type !== 'stage.jump' && basisOf(state) !== basisRef.current) { remember(); setMessage(r('changedBefore')); return; }
            const next = { ...command, commandId: crypto.randomUUID(), expectedRevision: state.view.revision } as GameCommand;
            remember(next); transmit(next, attempt + 1);
          }).catch(() => { if (mounted) { remember(); setMessage(r('notConfirmedCheck')); requestSync(); } });
          return;
        }
        // No answer in time, or the server was too busy for it (its queue full, no database connection in time): the action
        // stays and goes again by itself, with the same id, so it never counts twice (owner, 1 Jan 2027: nothing gets lost).
        const busy = error instanceof Error && (error.message === 'GAME_UNAVAILABLE' || error.message === 'RATE_LIMITED') && retries < BUSY_RETRIES;
        if ((error as { timedOut?: boolean }).timedOut || busy) { markLate(command, true); retryLater(command); } else { retries = 0; clearTimeout(retryTimer); }
        if (busy) { setMessage(r('busyRetrying')); return; }
        setMessage(quietRefusal(command.type, error) ? '' : refusalText(error, 'notConfirmed'));
        // A refusal from the server (any of its codes but a failure of its own) ends the action: it is not kept, so the screen never waits on it.
        if (error instanceof Error && error.message !== 'GAME_UNAVAILABLE' && GameErrorCodeSchema.safeParse(error.message).success) { remember(); requestSync(); }
      }).finally(() => { if (mounted) setSaving(false); });
    };
    sendRef.current = transmit;
    const reconcile = async (state: RoomSnapshot) => {
      const command = pendingRef.current; if (!command) return;
      const data = await emit<{ receipt: unknown }>('room.receipt', { commandId: command.commandId }); if (!mounted) return;
      if (data.receipt) { const receipt = CommandReceiptSchema.parse(data.receipt); if (receipt.commandId === command.commandId) { remember(); setMessage(r('restored')); } }
      else if (command.type === 'submission.submit' && state.view.stage?.id === command.stageRunId && state.view.stage.status === 'ACTIVE' && state.view.status === 'RUNNING') transmit(command);
      // A host action kept while the connection was down goes now, with the same id; the server refuses it if the room moved on.
      else if ('expectedRevision' in command && command.type !== 'session.create') transmit(command);
      else setMessage(r('previous'));
    };
    // Whether the view reaches this revision within PLAY_NOTICE_WAIT_MS (checked every 50 ms).
    const untilRevision = (revision: number) => new Promise<boolean>(resolve => {
      const start = Date.now();
      const check = () => { if (!mounted || (latestRef.current?.view.revision ?? -1) >= revision) resolve(true); else if (Date.now() - start >= PLAY_NOTICE_WAIT_MS) resolve(false); else setTimeout(check, 50); };
      check();
    });
    const sync = async () => {
      if (!mounted || !socket.connected) return; if (syncing) { syncAgain = true; return; } syncing = true;
      try {
        const state = RoomSnapshotSchema.parse(await emit('room.sync', { sessionId })); if (!mounted) return;
        if (syncFailures && syncMessage) setMessage(current => current === syncMessage ? '' : current); // up to date again: its message goes too
        syncMessage = ''; syncFailures = 0; clearTimeout(syncRetry); lastSynced = Date.now();
        // The same room again (same revision, nothing else changed but the server's time): the screen keeps what it has, nothing renders again.
        setSnapshot(previous => { const next = !previous || state.view.revision > previous.view.revision ? state : state.view.revision === previous.view.revision ? (sameRoom(previous, state) ? previous : state) : previous; latestRef.current = next; return next; });
        setLogRoom(sessionId, state.role, state.selfPlayerId);
        // The whole log once the game is over, from a device that saw it played (not one opening an old room).
        if (state.view.status !== 'FINISHED') sawPlaying = true; else if (sawPlaying) sendGameOver(sessionId);
        if (!clockSamples.length) setClockOffset(Date.parse(state.view.serverTime) - Date.now());
        if (!reconciled) { reconciled = true; await reconcile(state); }
      } catch (error) {
        if (!mounted) return;
        if (isUnavailablePageError(error)) denyAccess(error);
        else {
          syncMessage = refusalText(error, 'syncFailed'); setMessage(syncMessage);
          clearTimeout(syncRetry); syncRetry = setTimeout(requestSync, Math.min(3000, 500 * 2 ** Math.min(syncFailures++, 3)));
        }
      }
      finally { syncing = false; if (syncAgain) { syncAgain = false; requestSync(); } }
    };
    // The host and the shared screen load a change at once, then at most every SCREEN_GAP_MS while changes keep coming.
    // Phones follow a moment later, spread out (owner, 16 Dec 2026; shorter since 1 Jan 2027), so the screen everyone
    // watches is never queued behind every phone; a phone's wait is never pushed back past PHONE_MAX_WAIT_MS.
    function requestSync() {
      const now = Date.now();
      if (latestRef.current?.role === 'player') {
        firstAsk ??= now;
        if (debounce) clearTimeout(debounce);
        const wait = Math.min(PHONE_SPREAD_MS[0] + Math.floor(Math.random() * (PHONE_SPREAD_MS[1] - PHONE_SPREAD_MS[0])), Math.max(0, firstAsk + PHONE_MAX_WAIT_MS - now));
        debounce = setTimeout(() => { debounce = undefined; firstAsk = undefined; void sync(); }, wait);
        return;
      }
      if (debounce) return; // a sync is already on its way
      const wait = Math.max(0, lastScreenSync + SCREEN_GAP_MS - now);
      const go = () => { debounce = undefined; lastScreenSync = Date.now(); void sync(); };
      if (wait === 0) go(); else debounce = setTimeout(go, wait);
    }
    // Two heartbeats in a row with no answer: the connection only seems open (a phone's Wi-Fi changed). It is made again
    // at once, and the room loads, instead of waiting for the server's ping to notice.
    let unanswered = 0;
    // Answers the room's latest revision when the server knows it (undefined otherwise: then the room is read to be sure).
    const heartbeat = async (): Promise<number | undefined> => {
      if (!socket.connected || document.hidden) return; const nonce = String(Date.now()); const start = performance.now(); const sentAt = Date.now();
      try {
        const reply = HeartbeatReplySchema.parse(await emit('room.heartbeat', { nonce, revision: true })); if (!mounted) return; unanswered = 0; if (reply.nonce !== nonce) return;
        const roundTripMs = performance.now() - start; setSamples(previous => [...previous.slice(-59), roundTripMs]);
        clockSamples = [...clockSamples.slice(-7), { sentAt, roundTripMs, serverTime: Date.parse(reply.serverTime) }];
        const offset = estimateClockOffset(clockSamples); if (offset !== null) setClockOffset(offset);
        return reply.revision;
      }
      catch (error) {
        if (!mounted) return;
        if (isUnavailablePageError(error)) denyAccess(error);
        else setMessage(r('checkFailed'));
        if ((error as { timedOut?: boolean }).timedOut && ++unanswered >= 2 && !refused) {
          unanswered = 0; note({ kind: 'connection', what: 'no heartbeat answer: reconnecting' }); socket.disconnect().connect();
        }
        return undefined;
      }
    };
    socket.io.on('reconnect_attempt', count => { if (mounted) setAttempt(count); });
    socket.on('connect', () => { if (!mounted) return; setAttempt(0); note({ kind: 'connection', what: connections ? 'reconnected' : 'connected' }); if (connections) deviceLog.reconnects++; admissionRetries = 0; if (admissionTimer) clearTimeout(admissionTimer); connections++; setReconnects(value => value + (connections > 1 ? 1 : 0)); setConnection('Connected'); reconciled = false; void sync(); void heartbeat(); });
    socket.on('disconnect', reason => {
      if (!mounted) return; note({ kind: 'connection', what: 'disconnected', code: reason.slice(0, 60) });
      setConnection('Disconnected — reconnecting'); setSaving(false);
      // A forced disconnect can mean this seat was revoked. Ask the server before deciding where to go.
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('connect_error', (error: Error & { data?: { code?: string } }) => {
      if (!mounted) return; setConnection('Connection unavailable'); note({ kind: 'connection', what: 'could not connect', code: (error.data?.code ?? error.message).slice(0, 60) });
      if (isUnavailablePageError(error.data?.code)) { denyAccess(error.data?.code); return; }
      setMessage(r('unreachable'));
      // Socket.IO retries transport failures itself, but namespace middleware
      // rejection needs an explicit bounded retry for temporary DB/rate failures.
      if (error.data && ++admissionRetries <= 20) {
        if (admissionTimer) clearTimeout(admissionTimer);
        admissionTimer = setTimeout(() => { if (mounted && !socket.connected) socket.connect(); }, Math.min(5000, 500 * 2 ** Math.min(admissionRetries, 4)));
      }
    });
    const syncIfNew = (input: unknown, run: () => void) => {
      const event = SessionChangedSchema.safeParse(input);
      if (event.success && event.data.sessionId === sessionId && event.data.revision > (latestRef.current?.view.revision ?? -1)) run();
    };
    socket.on('room.changed', input => syncIfNew(input, requestSync));
    // Somebody else answered an open question and nothing else changed (server game/answer-progress.ts): the count and
    // the faces go into the view this phone has. Not the view just before it: the room is read instead.
    socket.on('room.progress', (input: unknown) => {
      const event = SessionProgressSchema.safeParse(input); const current = latestRef.current;
      if (!mounted || !event.success || event.data.sessionId !== sessionId || !current || event.data.revision <= current.view.revision) return;
      const stage = current.view.stage;
      if (event.data.revision !== current.view.revision + 1 || !stage || stage.id !== event.data.stageRunId) { requestSync(); return; }
      const counted: typeof stage = Object.assign({}, stage, { submittedCount: event.data.submittedCount }, stage.answeredIds ? { answeredIds: event.data.answeredIds } : {});
      const next: typeof current = { ...current, view: { ...current.view, revision: event.data.revision, stage: counted } };
      latestRef.current = next; setSnapshot(next);
    });
    // This phone's own answer to an open question, when it changed nothing but the count (server game/answer-progress.ts):
    // sent just before its confirmation, with the answer as the view shows it, so the phone does not read the room.
    socket.on('room.own-progress', (input: unknown) => {
      const event = SessionOwnProgressSchema.safeParse(input); const current = latestRef.current;
      if (!mounted || !event.success || event.data.sessionId !== sessionId || !current || event.data.revision <= current.view.revision) return;
      const stage = current.view.stage;
      if (event.data.revision !== current.view.revision + 1 || !stage || stage.id !== event.data.stageRunId) return; // the confirmation reads the room
      const counted: typeof stage = Object.assign({}, stage, { submittedCount: event.data.submittedCount }, stage.answeredIds ? { answeredIds: event.data.answeredIds } : {});
      const next: typeof current = { ...current, view: { ...current.view, revision: event.data.revision, stage: counted, ownSubmission: event.data.ownSubmission } };
      latestRef.current = next; setSnapshot(next);
    });
    // This phone's answer, confirmed from the room as the server holds it in memory (server game/answer-desk.ts): sent just
    // before its confirmation. It goes into the view as it is (no new revision); the count comes when the answers are written.
    socket.on('room.own-answer', (input: unknown) => {
      const event = SessionOwnAnswerSchema.safeParse(input); const current = latestRef.current;
      if (!mounted || !event.success || event.data.sessionId !== sessionId || !current || current.view.stage?.id !== event.data.stageRunId) return;
      const next: typeof current = { ...current, view: { ...current.view, ownSubmission: event.data.ownSubmission } };
      latestRef.current = next; setSnapshot(next);
    });
    // Such an answer the room refused after all when it was written (rare): it leaves the view, the phone says so and reads its room.
    socket.on('room.answer-refused', (input: unknown) => {
      const event = SessionAnswerRefusedSchema.safeParse(input); const current = latestRef.current;
      if (!mounted || !event.success || event.data.sessionId !== sessionId || !current || current.view.ownSubmission?.id !== event.data.submissionId) return;
      const next: typeof current = { ...current, view: { ...current.view, ownSubmission: null } };
      latestRef.current = next; setSnapshot(next); setMessage(r('answerRefused')); requestSync();
    });
    // The host gave an open question more time and nothing else changed (server game/answer-progress.ts): the new end.
    socket.on('room.clock', (input: unknown) => {
      const event = SessionClockSchema.safeParse(input); const current = latestRef.current;
      if (!mounted || !event.success || event.data.sessionId !== sessionId || !current || event.data.revision <= current.view.revision) return;
      const stage = current.view.stage;
      if (event.data.revision !== current.view.revision + 1 || !stage || stage.id !== event.data.stageRunId) { requestSync(); return; }
      const timed: typeof stage = Object.assign({}, stage, { deadlineAt: event.data.deadlineAt, pausedRemainingMs: event.data.pausedRemainingMs });
      const next: typeof current = { ...current, view: { ...current.view, revision: event.data.revision, stage: timed } };
      latestRef.current = next; setSnapshot(next);
    });
    // A move that changed only one part of its round's play (server minigames/shared/notice.ts): Draw together's table,
    // a step game's sides or a quiz board, as this phone's own view shows it (what a full read would give it).
    socket.on('room.play', (input: unknown) => {
      const event = SessionPlayViewSchema.safeParse(input); const current = latestRef.current;
      if (!mounted || !event.success || event.data.sessionId !== sessionId || !current || event.data.revision <= current.view.revision) return;
      const stage = current.view.stage; const data = event.data;
      // A run of such changes comes as its last one (server rooms/play-runs.ts): a view anywhere in it takes it.
      if (current.view.revision < (data.from ?? data.revision) - 1 || !stage || stage.id !== data.stageRunId || (data.part !== 'quizBoard' && !stage.minigame)) { requestSync(); return; }
      const timed: typeof stage = data.clock ? { ...stage, deadlineAt: data.clock.deadlineAt, pausedRemainingMs: data.clock.pausedRemainingMs } : stage;
      const played: typeof stage = data.part === 'quizBoard' ? { ...timed, quizBoard: data.quizBoard }
        : { ...timed, minigame: { ...stage.minigame!, ...(data.part === 'together' ? { together: data.together } : { steps: data.steps }) } };
      const next: typeof current = { ...current, view: { ...current.view, revision: data.revision, stage: played } };
      latestRef.current = next; setSnapshot(next);
    });
    socket.on('room.pool-shot', input => syncIfNew(input, () => { clearTimeout(debounce); debounce = undefined; firstAsk = undefined; void sync(); }));
    socket.on('quiz-board.now', (input: unknown) => { const parsed = QuizBoardPushSchema.safeParse(input); if (mounted && parsed.success) setBoardNow(parsed.data); });
    socket.on('presence.changed', requestSync);
    // The server measures its round trip to this phone; answering at once keeps minigame results fair.
    socket.on('room.ping', (_input: unknown, ack: unknown) => { if (typeof ack === 'function') ack(); });
    socket.on('minigame.go', (data: { stageRunId?: unknown; goAt?: unknown }) => { if (mounted && typeof data?.stageRunId === 'string' && typeof data.goAt === 'string') { setGo({ stageRunId: data.stageRunId, goAt: data.goAt, receivedAt: performance.now() }); requestSync(); } });
    socket.on('drawing.live', (data: unknown) => { if (mounted) liveStrokes.apply(data); });
    socket.on('together.live', (data: unknown) => { if (mounted) togetherLines.apply(data); });
    // A teammate pointing at a spot on the map (page 48, board 08): shown for three seconds, the newest per teammate.
    socket.on('geo.point', (data: { stageRunId?: unknown; playerId?: unknown; at?: { lat?: unknown; lon?: unknown } }) => {
      if (!mounted || typeof data?.stageRunId !== 'string' || typeof data.playerId !== 'string' || typeof data.at?.lat !== 'number' || typeof data.at.lon !== 'number') return;
      const point = { stageRunId: data.stageRunId, playerId: data.playerId, at: { lat: data.at.lat, lon: data.at.lon }, until: Date.now() + 3000 };
      setPoints(current => [...current.filter(item => item.playerId !== point.playerId && item.until > Date.now()), point].slice(-32));
      setTimeout(() => { if (mounted) setPoints(current => current.filter(item => item.until > Date.now())); }, 3050);
    });
    socket.on('geo.look', (data: unknown) => { const parsed = StreetLookSchema.safeParse(data); if (mounted && parsed.success) setLook(parsed.data); });
    socket.on('geo.turn', (data: unknown) => { const parsed = MapTurnSchema.safeParse(data); if (mounted && parsed.success) setTurn(parsed.data); });
    socket.on('geo.streetFail', (data: { stageRunId?: unknown; playerId?: unknown }) => {
      if (!mounted || typeof data?.stageRunId !== 'string' || typeof data.playerId !== 'string') return;
      const { stageRunId, playerId } = data as { stageRunId: string; playerId: string };
      setStreetFails(current => current?.stageRunId === stageRunId ? { stageRunId, playerIds: [...new Set([...current.playerIds, playerId])].slice(-512) } : { stageRunId, playerIds: [playerId] });
    });
    socket.on('geo.probe', (data: { stageRunId?: unknown; playerId?: unknown; n?: unknown; found?: unknown; at?: { lat?: unknown; lon?: unknown } }) => {
      if (!mounted || typeof data?.stageRunId !== 'string' || typeof data.playerId !== 'string' || typeof data.n !== 'number') return;
      const at = typeof data.at?.lat === 'number' && typeof data.at.lon === 'number' ? { lat: data.at.lat, lon: data.at.lon } : undefined;
      const tap = { n: data.n, found: data.found === true, ...(at ? { at } : {}) }; const { stageRunId, playerId } = data as { stageRunId: string; playerId: string };
      setProbes(current => ({ stageRunId, taps: { ...(current?.stageRunId === stageRunId ? current.taps : {}), [playerId]: tap } }));
    });
    socket.on('room.files', (data: unknown) => { const parsed = RoomFilesSchema.safeParse(data); if (mounted && parsed.success) setRoomFiles(parsed.data); });
    socket.on('room.reaction', (data: unknown) => { if (mounted) reactions.add(data); });
    socket.on('room.music-progress', (data: unknown) => {
      const progress = MusicProgressSchema.nullable().safeParse(data);
      if (mounted && progress.success) setDisplayMusic(progress.data ?? undefined);
    });
    socket.on('room.mediaControl', (data: unknown) => {
      const parsed = MediaControlSchema.safeParse(data && typeof data === 'object' ? { stageRunId: (data as { stageRunId?: unknown }).stageRunId, action: (data as { action?: unknown }).action } : null);
      const id = (data as { id?: unknown } | null)?.id;
      if (mounted && parsed.success && typeof id === 'number') setMediaControl({ ...parsed.data, id });
    });
    socket.on('room.media-status', (data: unknown) => {
      const parsed = MediaStatusSchema.safeParse(data);
      if (mounted && parsed.success) setMediaStatus(parsed.data);
    });
    socket.on('room.sound', (data: { id?: unknown; playerId?: unknown; sound?: unknown }) => {
      if (mounted && typeof data?.id === 'number' && typeof data.playerId === 'string' && typeof data.sound === 'number') setSoundEvent({ id: data.id, playerId: data.playerId, sound: data.sound });
    });
    const waitUntil = (data: { until?: unknown }) => { if (mounted && typeof data?.until === 'number') setSoundUntil(data.until); };
    socket.on('room.soundSent', waitUntil); socket.on('room.soundBusy', waitUntil);
    socket.on('room.pool-aim', (data: unknown) => { if (mounted) poolAims.add(data); });
    socket.on('minigame.progress', (data: { stageRunId?: unknown; counts?: unknown }) => { if (mounted && typeof data?.stageRunId === 'string' && Array.isArray(data.counts)) setProgress({ stageRunId: data.stageRunId, counts: (data.counts as { playerId: string; count: number }[]).filter(entry => typeof entry?.playerId === 'string' && Number.isInteger(entry.count)).slice(0, 512) }); });
    socket.on('room.error', (error: { code: string }) => {
      if (!mounted) return; note({ kind: 'connection', what: 'room error', code: String(error?.code).slice(0, 60) });
      if (isUnavailablePageError(error.code)) denyAccess(error.code);
      else setMessage(refusalText(new Error(String(error?.code)), 'notConfirmed'));
    });
    socket.on('side.challenge', () => { if (mounted) setChallengeTick(value => value + 1); });
    // Every 10 seconds: a phone that is still not connected tries again (it never gives up while the room is open, so a
    // phone left on weak Wi-Fi comes back by itself; owner, 15 Dec 2026).
    const interval = setInterval(() => { if (!refused && !socket.connected && !socket.active && !document.hidden) socket.connect(); void heartbeat().then(revision => {
      // Read the room only when behind (a missed notice), or now and then for what changes without a revision.
      if (revision === undefined || revision > (latestRef.current?.view.revision ?? -1) || Date.now() - lastSynced >= SLOW_SYNC_MS) requestSync();
    }); }, 10000);
    const foreground = () => { if (!document.hidden) { if (!refused && !socket.connected) socket.connect(); reconciled = false; requestSync(); void heartbeat(); } };
    document.addEventListener('visibilitychange', foreground); window.addEventListener('online', foreground); socket.connect();
    return () => { mounted = false; clearTimeout(retryTimer); clearTimeout(syncRetry); clearTimeout(lateTimer.current); setLogRoom(null); clearInterval(interval); if (debounce) clearTimeout(debounce); if (admissionTimer) clearTimeout(admissionTimer); document.removeEventListener('visibilitychange', foreground); window.removeEventListener('online', foreground); socket.removeAllListeners(); socket.disconnect(); socketRef.current = undefined; };
  }, [sessionId, display, remember, storageKey, liveStrokes, togetherLines, reactions, poolAims]);
  return { snapshot, displayMusic, denied: deniedSession !== undefined && deniedSession === sessionId, seatTaken, attempt, connection, shownConnection, message, samples, reconnects, pending, saving, clockOffset,
    /** The pending action was not confirmed in time (or waits for the connection): it is kept and sent again by itself. */
    late: Boolean(pending) && late, confirmMs, savedAt, go, progress, challengeTick, points, look, turn, streetFails, probes,
    /** Hot & cold: a tap on the map, answered by the server with how warm it is (null: no answer in time). */
    async sendProbe(stageRunId: string, at: { lat: number; lon: number }): Promise<{ word: HotWord; km?: number } | null> {
      const socket = socketRef.current; if (!socket?.connected) return null;
      try { const reply = await socket.timeout(4000).emitWithAck('geo.probe', { stageRunId, at }) as { ok?: boolean; word?: HotWord; km?: number };
        return reply?.ok && reply.word ? { word: reply.word, ...(typeof reply.km === 'number' ? { km: reply.km } : {}) } : null; } catch { return null; }
    },
    /** Where the host looks in a street (Only the host looks around); never stored. */
    sendLook(next: StreetLook) { socketRef.current?.volatile.emit('geo.look', next); },
    /** The host turned the results' map; never stored. Not volatile: the last one says where it stays. */
    sendTurn(next: MapTurn) { socketRef.current?.emit('geo.turn', next); },
    /** This phone could not load the street: the host hears it (page 48, board 14). */
    sendStreetFail(stageRunId: string) { socketRef.current?.emit('geo.streetFail', { stageRunId }); },
    /** Point at a spot for your teammates (a map round in teams); never stored. */
    sendPoint(stageRunId: string, at: { lat: number; lon: number }) { socketRef.current?.volatile.emit('geo.point', { stageRunId, at }); },
    /** A tap race's running count; fire-and-forget, the final result is the saved one. */
    // Not volatile: a report waits for a busy connection instead of being dropped, so the server sees every tap it can.
    sendTaps(stageRunId: string, count: number) { socketRef.current?.emit('minigame.taps', { stageRunId, count }); },
    liveStrokes, reactions, poolAims, soundEvent, soundUntil, mediaControl, mediaStatus,
    /** The host plays, pauses or restarts the scene's media on the shared screen. */
    sendMediaControl(stageRunId: string, action: MediaControl['action']) { socketRef.current?.emit('room.mediaControl', { stageRunId, action }); },
    sendMediaStatus(status: MediaStatus) { socketRef.current?.volatile.emit('room.media-status', status); },
    // The shared screen could not play the video card on show (page 41): the server skips it for the room.
    sendCardFailed(stageRunId: string, cardId: string) { socketRef.current?.emit('room.card-failed', { stageRunId, cardId }); },
    /** A sound of the game's soundboard on the shared screen; the server says when this phone may play the next. */
    sendSound(sound: number) { socketRef.current?.emit('room.sound', { sound }); },
    /** The 8-ball shooter's aim while lining up; dropped when the connection is busy, the next one replaces it. */
    sendMusicProgress(progress: MusicProgress | null) { socketRef.current?.volatile.emit('room.music-progress', progress); },
    sendPoolAim(aim: PoolAim) { socketRef.current?.volatile.emit('room.pool-aim', aim); },
    roomFiles,
    /** How far this phone or shared screen is with the game's big files (page 56). */
    sendFiles(state: FilesState) { if (socketRef.current?.connected) socketRef.current.emit('room.files', state); },
    /** How far the shared screen is with loading the game's files in the lobby (load-game-media.ts), for the host's lobby. */
    sendMediaReady(ready: MediaReady) { if (socketRef.current?.connected) socketRef.current.emit('room.media-ready', ready); },
    /** An emoji or sticker for the shared screen; fire-and-forget (the server limits the pace). */
    sendReaction(reaction: number) { socketRef.current?.volatile.emit('room.react', { reaction }); },
    /** A stroke of a Pass the pencil turn while it is drawn (others see it grow); `stroke: null` with a smaller `count` is an undo. */
    sendStroke(message: { stageRunId: string; turn: number; strokeId: number; stroke: unknown; count: number; from?: number }) { socketRef.current?.volatile.emit('drawing.stroke', message); },
    /** Draw together: the team's lines while they are drawn, a line of your own part, and the whole paper again after a lost connection. */
    togetherLines, sendTogether(message: TogetherStroke) { socketRef.current?.volatile.emit('together.stroke', message); },
    async syncTogether(stageRunId: string): Promise<unknown[] | null> {
      const socket = socketRef.current; if (!socket?.connected) return null;
      try { const reply = await socket.timeout(5000).emitWithAck('together.sync', { stageRunId }) as { ok?: boolean; lines?: unknown }; return reply?.ok && Array.isArray(reply.lines) ? reply.lines : null; } catch { return null; }
    },
    send(command: GameCommand) { if (pendingRef.current && !quietPin(pendingRef.current)) return; basisRef.current = basisOf(latestRef.current); remember(command); sendRef.current(command); }, retry() { if (!pendingRef.current) return; if (socketRef.current && !socketRef.current.connected) socketRef.current.connect(); else sendRef.current(pendingRef.current); },
    discard() { remember(); setMessage(r('discarded')); }, reconnect() { socketRef.current?.disconnect().connect(); },
  };
}

/** A map round's dropped pin, sent by itself (page 48). A player's next action may replace it while it waits: the socket keeps
 *  the order, and Lock in or a new drop carries the pin again. */
function quietPin(command: GameCommand): boolean {
  return command.type === 'submission.submit' && command.value.kind === 'minigame' && command.value.open === true;
}

/** Two snapshots that show the same: equal but for the server's time of sending. */
export function sameRoom(a: RoomSnapshot, b: RoomSnapshot): boolean {
  if (a.view.revision !== b.view.revision) return false;
  const plain = (state: RoomSnapshot) => JSON.stringify({ ...state, view: { ...state.view, serverTime: '' } });
  return plain(a) === plain(b);
}
