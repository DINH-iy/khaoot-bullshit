import { secretScores } from '../game/teams/team-views.js';
import { announce, announcedRevision, forgetRoom, keepAnnounced, shared } from '../game/read-share.js';
import { Server } from 'socket.io';
import { registerMediaControl } from './media-control.js';
import { registerGettingReady } from './getting-ready.js';
import { createSyncLimit } from './sync-limit.js';
import { z } from 'zod';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { prepareBorders } from '../minigames/where-in-the-world/modes.js';
import { togetherViews } from '../minigames/draw-together/notice.js';
import { stepsViews } from '../minigames/shared/steps/notice.js';
import { boardViews } from '../game/quiz-board/notice.js';
import { playRuns } from './play-runs.js';
import { BeforeAnswersUploadSchema, RoomWordsSchema, CHAT_PICTURE_MAX_BYTES, ChatModerationSchema, ChatSendSchema, ChatGifSendSchema, hostPhoneMay, ClaimRoomSchema, CommandReceiptSchema, ConnectRoomSchema, RoomCodeSchema, RoomLookSchema, RoomSettingsSchema, MusicProgressSchema, MediaStatusSchema, SeatDecisionSchema, SeatListSchema, ExpectedPeopleSchema, GameIdSchema, HeartbeatSchema, paperTone, RoomSnapshotSchema, SessionChangedSchema, SessionProgressSchema, SessionClockSchema, SessionPlaySchema, SessionOwnAnswerSchema, SessionAnswerRefusedSchema, type RoomReply, type RoomSnapshot, PlayerLookSchema, defaultLook } from '@party/contracts';
import type { Config } from '../config.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { TokenVerifier } from '../auth/auth.js';
import { AuthenticationUnavailable } from '../auth/auth.js';
import { GameError } from '../game/errors.js';
import { revealDueStages } from '../game/auto-reveal.js';
import { createGameService } from '../game/service.js';
import { readSessionView } from '../game/views.js';
import { actorKey, authorize } from '../game/model.js';
import { closeExpiredStages } from '../game/timing.js';
import { gameDefinition } from '../game/definition.js';
import { readUndoOffer } from '../game/undo.js';
import { readBenchQuestions } from '../game/bench-jump.js';
import { QUESTION_KINDS, readHostOrder, readQuestionNumber, readSceneNumber } from '../game/running-order.js';
import { nextUpFor } from '../game/next-scene/play.js';
import { quizBoardPush } from '../game/quiz-board/push.js';
import { createArrivalOrder } from './arrival-order.js';
import { librarySheet, playsBeforeAnswers } from '../game/show/who-wrote.js';
import { addSheet, answerSheets, answersWithIds, keepWhoWroteResults } from '../assets/sheets.js';
import { defaultMediaDirectory } from '../assets/media.js';
import { createRoomGateway, lockRoom, recordRoomChange, type Principal } from './gateway.js';
import { lockedRoomSettings, readGameUses, withRoomTone } from '../game/room-settings.js';
import { createSeatReclaim, isHostPhone, pendingRequests, readRoomState } from './reclaim.js';
import { createRoomPeople } from './room-people.js';
import { connectionCookies, SEAT_HEADER, seatOf } from './test-seats.js';
import { closeRoom } from './close.js';
import { reconcileEmptyRooms } from './idle-close.js';
import { followRoom } from './restart.js';
import { createLiveSignals } from '../minigames/tap-race/live.js';
import { tickTogether } from '../minigames/draw-together/live.js';
import { drawingStore } from '../assets/drawings.js';
import { registerMinigameEvents } from './minigame-events.js';
import { createRoomChat } from './chat.js';
import { chatPhotoKeeper } from '../gallery/chat-photos.js';
import { registerReactions } from './reactions.js';
import { registerPoolAim } from './pool-aim.js';
import { breakVotesNeeded, createBreaks } from './breaks.js';
import { personCookie, personFromCookie } from '../people/identity.js';
import { allowedOrigin, cookieName, newToken, RateLimiter, RoomError, roomAssert, roomCookie, tokenHash } from './security.js';
import { clientAddress } from '../http/client-address.js';
import { decideDueVotes } from '../minigames/shared/steps/engine.js';
import { arcadeLink } from '../arcade/link.js';
import { recordProblem } from '../diagnostics/problems.js';
import { LastHour } from '../diagnostics/last-hour.js';

/** How long a connection's sign-in check holds for its syncs and heartbeats before the database is asked again. */
const VERIFY_MS = 15_000;
const CardFailedSchema = z.object({ stageRunId: GameIdSchema, cardId: GameIdSchema }).strict();

export function registerRoomNetworking(app: FastifyInstance, client: PrismaClient, config: Config, verifier?: TokenVerifier) {
  const gateway = createRoomGateway(client, config); const limiter = new RateLimiter();
  let shuttingDown = false; let publishing = false; let publishAgain = false;
  // Each connected room's latest announced revision lives in game/read-share.ts: heartbeats that ask it (a screen behind reads the room) and picture downloads use it.
  // A phone whose Wi-Fi dropped is noticed within about 18 s (was 40 s), and its seat shows away sooner.
  const io = new Server(app.server, { serveClient: false, connectTimeout: 5000, maxHttpBufferSize: 16 * 1024, pingInterval: 10000, pingTimeout: 8000,
    perMessageDeflate: false, allowRequest: (request, callback) => callback(null, !shuttingDown && io.engine.clientsCount < 512 && allowedOrigin(request.headers, config)),
  });
  const live = createLiveSignals();
  // A committed command is announced at once (nudgePublish), not at the next 250 ms round: the round stays as the fallback.
  const service = createGameService(client, event => { app.log.info({ event: 'game_command', ...event }, 'Game command completed'); if (event.outcome === 'COMMITTED') nudgePublish(); }, undefined, live.signals,
    { ...keepWhoWroteResults(client, config.MEDIA_DIR ?? defaultMediaDirectory, app.log),
      // Answers confirmed from memory (game/answer-desk.ts): announced once written; one refused after all is told to its phone.
      answersWritten: (_sessionId, count) => { app.log.info({ event: 'answers_written', count }, 'Answers written'); nudgePublish(); },
      answerRefused: (sessionId, playerId, refusal) => {
        app.log.warn({ event: 'answer_refused_after_confirm', code: refusal.code }, 'Answer refused after it was confirmed');
        io.to(`player:${sessionId}:${playerId}`).emit('room.answer-refused', SessionAnswerRefusedSchema.parse({ formatVersion: 1, type: 'session.answer-refused', sessionId, ...refusal }));
      },
      answersFailed: () => { app.log.warn({ event: 'answers_write_failed' }, 'Answers could not be written yet'); } });
  const minigames = registerMinigameEvents(io, client, live, app.log);
  const poolAim = registerPoolAim();
  const mediaControl = registerMediaControl(io); const gettingReady = registerGettingReady(io);
  // Room reloads a few at a time, the host's and the shared screen's first (sync-limit.ts).
  const syncLimit = createSyncLimit();
  const reactions = registerReactions(io, client); const chat = createRoomChat(client, chatPhotoKeeper(client, config.MEDIA_DIR ?? defaultMediaDirectory, () => app.log.warn({ event: 'chat_photo_not_kept' }, 'Chat photo not kept for the gallery'))); const breaks = createBreaks(client, service);
  /** `from`: the HTTP request, or for a socket event its name, the room and who sent it (for the owner's logs). */
  const failure = (error: unknown, from?: FastifyRequest | { where: string; sessionId: string | null; actor: string }): RoomReply<never> => {
    const code = error instanceof RoomError || error instanceof GameError ? error.code : 'GAME_UNAVAILABLE';
    if (code === 'GAME_UNAVAILABLE') recordProblem(app, from && 'where' in from ? { error, ...from } : { where: 'room', error, ...(from ? { request: from } : {}) });
    else app.log.warn({ event: 'room_request_rejected', code }, 'Room request rejected');
    return { ok: false, error: { code } };
  };
  const cookie = (request: FastifyRequest) => request.headers.cookie;
  const sessionId = (request: FastifyRequest) => { const parsed = GameIdSchema.safeParse((request.params as { sessionId?: string }).sessionId); roomAssert(parsed.success, 'INVALID_COMMAND'); return parsed.data; };
  const requireOrigin = (request: FastifyRequest) => {
    roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
    roomAssert(limiter.allow(`http:${request.ip}`, 240), 'RATE_LIMITED');
  };
  // Single-backend presence: which seats have a phone connected to this process right now.
  const connectedPlayers = (id: string) => {
    const connected = new Set<string>();
    for (const socket of io.sockets.sockets.values()) {
      const peer = socket.data['principal'] as Principal | undefined;
      if (peer?.sessionId === id && peer.actor.role === 'player') connected.add(peer.actor.playerId);
    }
    return connected;
  };
  // What the room shows: a phone that just lost its connection still counts as there for PRESENCE_GRACE_MS, so a short
  // blip that comes back by itself does not flash the player offline for everyone (owner, 15 Dec 2026). Taking a seat
  // over and "left … ago" keep using connectedPlayers, the exact state.
  const PRESENCE_GRACE_MS = 5000;
  const lostAt = new Map<string, number>();
  const shownPlayers = (id: string) => {
    const shown = connectedPlayers(id); const now = Date.now();
    for (const [key, at] of lostAt) if (now - at < PRESENCE_GRACE_MS && key.startsWith(`${id}:`)) shown.add(key.slice(id.length + 1));
    return shown;
  };
  const playerLost = (id: string, playerId: string) => {
    const key = `${id}:${playerId}`; lostAt.set(key, Date.now());
    setTimeout(() => {
      if (Date.now() - (lostAt.get(key) ?? 0) >= PRESENCE_GRACE_MS) lostAt.delete(key);
      if (!connectedPlayers(id).has(playerId)) { forgetRoom(id); io.to(`session:${id}`).emit('presence.changed'); }
    }, PRESENCE_GRACE_MS + 50).unref();
  };
  // Whether a shared screen of this room is connected to this process: it plays the videos and songs.
  const displayConnected = (id: string) => [...io.sockets.sockets.values()].some(socket => { const peer = socket.data['principal'] as Principal | undefined; return peer?.sessionId === id && peer.role === 'display'; });
  // Whether anything but phones watches the room (the host's or a shared screen). Without one, phones show the round's picture.
  const screenConnected = (id: string) => [...io.sockets.sockets.values()].some(socket => { const peer = socket.data['principal'] as Principal | undefined; return peer?.sessionId === id && peer.role !== 'player' && !peer.remote; });
  // Whether a phone used as the host's remote is connected (the host's Host phone shows it).
  const remoteConnected = (id: string) => [...io.sockets.sockets.values()].some(socket => { const peer = socket.data['principal'] as Principal | undefined; return peer?.sessionId === id && peer.remote === true; });
  const hasPresence = (id: string) => Boolean(io.sockets.adapter.rooms.get(`host:${id}`)?.size || io.sockets.adapter.rooms.get(`player:${id}`)?.size);
  const occupiedRooms = () => new Set([...io.sockets.sockets.values()].flatMap(socket => {
    const peer = socket.data['principal'] as Principal;
    return peer.role === 'display' ? [] : [peer.sessionId];
  }));
  const hostPhoneActor = async (principal: Principal) => {
    if (principal.actor.role !== 'player') return principal.actor;
    const room = await client.gameSession.findUniqueOrThrow({ where: { id: principal.sessionId }, select: { hostId: true } });
    return { role: 'host' as const, creatorId: room.hostId, actingPlayerId: principal.actor.playerId, credentialProof: principal.actor.credentialProof };
  };
  const people = createRoomPeople(client, config);
  // When each seat's last phone left, for “left 4 min ago” on the take-over screen. Presence only (never game state),
  // so it lives in this process: forgotten on a restart and capped, oldest first.
  const awayAt = new Map<string, number>(); const AWAY_LIMIT = 5000;
  const markAway = (id: string, playerId: string) => {
    if (connectedPlayers(id).has(playerId)) return;
    const key = `${id}:${playerId}`; awayAt.delete(key); awayAt.set(key, Date.now());
    while (awayAt.size > AWAY_LIMIT) awayAt.delete(awayAt.keys().next().value!);
  };
  // The old phone of a seat taken over elsewhere is let go; its reconnect hears SEAT_TAKEN (board StDenied).
  const seats = createSeatReclaim(client, config, connectedPlayers, (id, playerId) => { io.in(`player:${id}:${playerId}`).disconnectSockets(true); },
    (id, playerId) => awayAt.get(`${id}:${playerId}`));
  const snapshot = async (principal: Principal) => {
    const selfId = principal.actor.role === 'player' ? principal.actor.playerId : null;
    const screen = screenConnected(principal.sessionId);
    // A player's answer confirmed from memory and not written yet shows as theirs (game/answer-desk.ts). Looked up before
    // and after the read: written in between, the read may have it or not, and the answer is the same either way.
    const keptBefore = selfId ? service.desk.pending(principal.sessionId, selfId) : null;
    const read = await readSessionView(client, principal.actor, principal.sessionId, undefined, { pictureOnPhone: principal.role === 'player' && !screen, checked: false });
    const kept = keptBefore ?? (selfId ? service.desk.pending(principal.sessionId, selfId) : null);
    const view = kept && read.stage?.id === kept.stageRunId && !read.ownSubmission ? { ...read, ownSubmission: kept.ownSubmission } : read;
    // The players, the room's settings and its arcade round are alike for every screen: read once per revision (game/read-share.ts).
    const [arcade, players, session] = await Promise.all([
      arcadeLink(client, principal.sessionId, selfId, (name, load) => shared(principal.sessionId, view.revision, name, load)),
      shared(principal.sessionId, view.revision, 'players', () => client.sessionPlayer.findMany({ where: { sessionId: principal.sessionId, leftAt: null }, select: { id: true, displayName: true, look: true, personId: true }, orderBy: { joinedAt: 'asc' } })),
      shared(principal.sessionId, view.revision, 'room', () => client.gameSession.findUniqueOrThrow({ where: { id: principal.sessionId }, select: { roomCode: true, state: true, status: true } })),
    ]);
    // Each player's look, checked once per revision for every screen (not once per player per phone).
    const faces = await shared(principal.sessionId, view.revision, 'faces', async () => players.map(player => {
      const look = PlayerLookSchema.safeParse(player.look); return { id: player.id, displayName: player.displayName, personId: player.personId, look: look.success ? look.data : defaultLook(player.id) }; }));
    const connected = shownPlayers(principal.sessionId); const state = readRoomState(session.state);
    const hostPhone = isHostPhone(state, principal.actor);
    // Secret scores: phones and the shared screen get no standings during the game, only at a scoreboard scene and at the end. The host always sees them.
    // The scoreboard and leader steps of a scene (before or after it) show the standings too.
    const scoresOpen = state.showScores || principal.role === 'host' || view.status === 'FINISHED' || (view.stage?.kind === 'scoreboard' && view.stage.status === 'ACTIVE')
      || view.stage?.step?.name === 'scores' || view.stage?.step?.name === 'leader'
      // The host's Show scores between rounds: the shared screen and the phones get the totals too (they showed 0 before).
      || (state.scoresShown === true && (view.status === 'RUNNING' || view.status === 'PAUSED'));
    // "Most reactions" comes from the room's own count; without one, the slide is left out.
    const reacted = view.awards?.some(slide => slide.stat === 'mostReactions') ? reactions.most(principal.sessionId) : null;
    const awards = view.awards?.flatMap(slide => slide.stat !== 'mostReactions' ? [slide] : reacted ? [{ ...slide, playerIds: reacted.playerIds, value: `${reacted.count} ${reacted.count === 1 ? 'reaction' : 'reactions'}` }] : []) ?? null;
    // A step's title card says where the scene is in the game (“Scene 4 of 12”).
    const scene = view.stage?.step ? await readSceneNumber(client, principal.sessionId) : null;
    // The question counter is for the shared screen (and the host's picture of it); phones stay as they are.
    const questionNumber = principal.role !== 'player' && view.stage && (QUESTION_KINDS as ReadonlySet<string>).has(view.stage.kind) && (view.status === 'RUNNING' || view.status === 'PAUSED')
      ? await readQuestionNumber(client, principal.sessionId) : null;
    const open = scene && view.stage?.step ? { ...view, stage: { ...view.stage, step: { ...view.stage.step, scene } } } : view;
    const uses = await readGameUses(client, principal.sessionId);
    const shown = { ...(scoresOpen ? open : secretScores(open)), presentation: { ...open.presentation, themes: withRoomTone(open.presentation.themes, uses.paper, state.paperTone) }, awards };
    // The host also sees the people added to the room and the phones asking to sign in as one of them.
    const roomPeople = principal.role === 'host' ? await people.hostView(principal.sessionId, state) : { expected: [], nameRequests: [] };
    // The host's running order (board HostRoom); a tryout has no game to run through.
    const hostOrder = (principal.role === 'host' || principal.role === 'display') && !hostPhone && !state.tryout ? await readHostOrder(client, principal.sessionId) : null;
    const order = principal.role === 'host' ? hostOrder?.rows ?? null : null;
    // The host's Undo toast: the latest Close answers, Reveal or Next while it can still be taken back.
    const undo = order ? await readUndoOffer(client, principal.sessionId) : null;
    // Which animation Next brings, and whether there is another that fits (the result line's Next up).
    const nextUp = principal.role === 'host' && !state.tryout ? await nextUpFor(client, principal.sessionId) : null;
    // The test bench's question navigation (practice rooms only): every question of the game, in order.
    const benchList = order ? await readBenchQuestions(client, principal.sessionId) : null;
    // Answers given before the game: the host sees what was uploaded (names and questions, not the answers) when the game plays them.
    // Without any of the room's own, the spreadsheet the game's scene comes with plays.
    // What the game uses: its word games (host only) and whether a map round is coming (every screen preloads the map in the lobby).
    const wordGames = principal.role === 'host' ? uses.wordGames : [];
    const playsBefore = principal.role === 'host' && !hostPhone ? await playsBeforeAnswers(client, principal.sessionId) : null;
    const gameSheet = playsBefore?.file && !state.beforeAnswers.length ? await librarySheet(client, playsBefore.file) : null;
    const answers = gameSheet?.answers ?? state.beforeAnswers;
    const before = playsBefore ? { count: answers.length, names: [...new Map(answers.map(answer => [answer.personId, answer.name])).values()],
      questions: [...new Set(answers.map(answer => answer.question).filter(Boolean))],
      ...(gameSheet ? { file: gameSheet.name, fromGame: true as const } : state.beforeAnswers.length && state.beforeAnswersFile ? { file: state.beforeAnswersFile } : {}) } : null;
    return RoomSnapshotSchema.parse({ view: shown, roomCode: session.roomCode, role: principal.role, displayConnected: displayConnected(principal.sessionId), screenConnected: screen, ...(selfId && state.hostPhonePlayerId !== selfId && state.birthdayVote && ['RUNNING', 'PAUSED'].includes(view.status)
        ? { birthdayVote: { voted: state.birthdayVoters.includes(selfId), ready: state.birthdayReady } } : {}),
      ...(questionNumber ? { questionNumber } : {}),
      hostPhone, ...(principal.role === 'host' ? { hostPhonePlayerId: state.hostPhonePlayerId, remoteConnected: remoteConnected(principal.sessionId), ...(principal.remote ? { remote: true as const } : {}), ...(state.tryout ? { tryout: true as const } : {}) } : {}), selfPlayerId: principal.actor.role === 'player' ? principal.actor.playerId : null,
      // A stored look that no longer fits the parts list falls back to the default.
      players: faces.map(player => ({ id: player.id, displayName: player.displayName, look: player.look, connected: connected.has(player.id), ...(principal.role === 'host' && player.personId ? { canBan: true } : {}) })), settings: { reclaimApproval: state.reclaimApproval, showScores: state.showScores, reactions: state.reactions, soundboard: state.soundboard, eventSounds: state.eventSounds, revealSound: state.revealSound, ...(state.eventCues && { eventCues: state.eventCues }), chat: state.chat, autoClose: state.autoClose, autoCloseSeconds: state.autoCloseSeconds, breakVotes: state.breakVotes, breakPercent: state.breakPercent, reactionLimit: state.reactionLimit, reactionChoices: state.reactionChoices, sideGames: state.sideGames, chips: state.chips, openInvites: state.openInvites, confirmLooks: state.confirmLooks, captainsHint: state.captainsHint, codeOnScreen: state.codeOnScreen, screenButtons: state.screenButtons, saveOnTap: state.saveOnTap, ...(uses.paper ? { paperTone: state.paperTone ?? uses.paper } : {}), ...(state.scoresShown && (session.status === 'RUNNING' || session.status === 'PAUSED') ? { scoresShown: true as const } : {}), quickTimeSeconds: state.quickTimeSeconds, getReadySeconds: state.getReadySeconds, music: state.music, musicVolume: state.musicVolume, entranceVolume: state.entranceVolume, lobbyMusicAutoplay: state.lobbyMusicAutoplay, ...(state.musicTransport ? { musicTransport: state.musicTransport } : {}), awardAuto: state.awardAuto, awardSeconds: state.awardSeconds, ...(state.awardStep && session.status === 'FINISHED' ? { awardStep: state.awardStep } : {}), ...(state.musicMix && state.musicMix.stageRunId === view.stage?.id ? { musicMix: state.musicMix } : {}), signup: state.signup, testBench: state.testBench, ...(lockedRoomSettings(state, session.status).length ? { locked: lockedRoomSettings(state, session.status) } : {}), ...(principal.role === 'host' ? { idleCloseMinutes: state.idleCloseMinutes, keepOpen: state.keepOpen } : {}),
        ...(principal.role === 'host' || hostPhone ? { autoRevealSeconds: state.autoRevealSeconds } : {}) },
      break: { active: Boolean(state.breakStartedAt) && view.status === 'PAUSED', startedAt: state.breakStartedAt, votes: state.breakVoters.length, needed: breakVotesNeeded(state.breakPercent, players.length), voted: Boolean(selfId && state.breakVoters.includes(selfId)) },
      ...(principal.role === 'host' ? { ownWords: state.ownWords, wordGames } : {}), ...(uses.mapRound ? { mapRound: true as const } : {}), ...(uses.fonts.length ? { fonts: uses.fonts } : {}), ...(hostOrder?.pictures.length ? { nextPictures: hostOrder.pictures } : {}), ...((principal.role === 'display' || (principal.role === 'host' && !hostPhone)) && !state.tryout && view.status !== 'FINISHED' && uses.media.length ? { gameMedia: uses.media } : {}), ...(before ? { beforeAnswers: before } : {}), ...(order ? { runningOrder: order, undo } : {}), ...(nextUp ? { nextUp } : {}), ...(benchList ? { benchQuestions: benchList.slice(0, 1000) } : {}),
      seatRequests: principal.role === 'host' ? pendingRequests(state).map(request => ({ requestId: request.id, playerId: request.playerId, requestedAt: request.requestedAt })) : [], ...roomPeople, nextRoom: state.nextRoom, roomClosed: state.roomClosed, arcade });
  };

  app.post('/api/rooms/join', async (request, reply) => {
    try {
      requireOrigin(request); roomAssert(limiter.allow(`join:${request.ip}`, 120), 'RATE_LIMITED');
      const signedIn = await personFromCookie(client, request.headers.cookie);
      const joined = await gateway.join(request.body, signedIn ? { id: signedIn.person.id, name: signedIn.person.name, look: signedIn.person.look } : null, Boolean(seatOf(request.headers[SEAT_HEADER])));
      reply.header('set-cookie', roomCookie(config, joined.sessionId, joined.token, joined.expiresAt));
      return { ok: true, data: { sessionId: joined.sessionId } };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 400).send(failure(error, reply.request)); }
  });
  app.get('/api/rooms/look/:roomCode', async (request, reply) => {
    try {
      requireOrigin(request); roomAssert(limiter.allow(`look:${request.ip}`, 120), 'RATE_LIMITED');
      const code = RoomCodeSchema.safeParse((request.params as { roomCode?: string }).roomCode); roomAssert(code.success, 'INVALID_COMMAND');
      const room = await client.gameSession.findUnique({ where: { roomCode: code.data }, select: { id: true, status: true, state: true, gameVersionId: true } });
      roomAssert(room && room.status !== 'FINISHED', 'ROOM_NOT_AVAILABLE');
      const definition = await gameDefinition(client, room.gameVersionId);
      const look = definition.presentation;
      const state = readRoomState(room.state); const themes = withRoomTone(look?.theme ? [look.theme] : [], paperTone(look?.theme), state.paperTone);
      const [joining, players] = await Promise.all([people.joinInfo(room.id, state), client.sessionPlayer.count({ where: { sessionId: room.id, leftAt: null } })]);
      return { ok: true, data: RoomLookSchema.parse({ title: definition.title, presentation: { texts: look?.texts ?? {}, translations: look?.translations, animations: look?.animations ?? {}, themes }, ...joining, players, started: room.status !== 'LOBBY' }) };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 404).send(failure(error, reply.request)); }
  });
  app.get('/api/rooms/seats/:roomCode', async (request, reply) => {
    try {
      requireOrigin(request); roomAssert(limiter.allow(`seats:${request.ip}`, 60), 'RATE_LIMITED');
      const code = RoomCodeSchema.safeParse((request.params as { roomCode?: string }).roomCode); roomAssert(code.success, 'INVALID_COMMAND');
      return { ok: true, data: SeatListSchema.parse(await seats.seats(code.data)) };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 400).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/reclaim', async (request, reply) => {
    try {
      // Waiting phones repeat this every few seconds, so the limit allows minutes of polling.
      requireOrigin(request); roomAssert(limiter.allow(`reclaim:${request.ip}`, 120), 'RATE_LIMITED');
      const result = await seats.request(request.body);
      if (result.status === 'approved') reply.header('set-cookie', roomCookie(config, result.sessionId, result.token, result.expiresAt));
      return { ok: true, data: { status: result.status, sessionId: result.status === 'approved' ? result.sessionId : null } };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 400).send(failure(error, reply.request)); }
  });
  // People in a room (room-people.ts). A guest makes their own account while joining (when the host allows it):
  // this phone is signed in as the new person and gets the key once, to write down.
  app.post('/api/rooms/signup', async (request, reply) => {
    try {
      requireOrigin(request); roomAssert(limiter.allow(`signup:${request.ip}`, 10), 'RATE_LIMITED');
      const made = await people.signup(request.body, Boolean(await personFromCookie(client, cookie(request))));
      reply.header('set-cookie', personCookie(config, made.device));
      app.log.info({ event: 'person_signed_up' }, 'Guest made an account while joining');
      return { ok: true, data: { name: made.name, key: made.key } };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 400).send(failure(error, reply.request)); }
  });
  // A phone asks to sign in as one of the people the host added, and repeats the call while it waits for the host.
  app.post('/api/rooms/pick', async (request, reply) => {
    try {
      requireOrigin(request); roomAssert(limiter.allow(`pick:${request.ip}`, 120), 'RATE_LIMITED');
      const result = await people.pick(request.body);
      if (result.status === 'approved') { reply.header('set-cookie', personCookie(config, result.device)); return { ok: true, data: { status: 'approved', name: result.name } }; }
      return { ok: true, data: { status: 'pending', name: null } };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 400).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/expected', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      roomAssert(ExpectedPeopleSchema.safeParse(request.body).success, 'INVALID_COMMAND');
      await people.setExpected(id, principal, request.body); return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/name-requests', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      const body = SeatDecisionSchema.safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      await people.decide(id, principal, body.data.requestId, body.data.approve); return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/seat-requests', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      const body = SeatDecisionSchema.safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      await seats.decide(id, principal, body.data.requestId, body.data.approve); return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/settings', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      const body = RoomSettingsSchema.safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      reactions.settingsChanged(id); await seats.setSettings(id, principal, Object.fromEntries(Object.entries(body.data).filter(([, value]) => value !== undefined)));
      if (body.data.chat === false) chat.clear(id);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  // Answers given before the game, for Who wrote this? (host only; the browser reads the CSV or Excel file and sends the answers).
  // The file itself is kept in the media library too (`saved`); a library spreadsheet can be picked instead (`sheetId`).
  app.post('/api/rooms/:sessionId/before-answers', { bodyLimit: 4 * 1024 * 1024 }, async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      roomAssert(principal.role === 'host' && principal.actor.role === 'host' && !principal.actor.actingPlayerId, 'FORBIDDEN');
      const body = BeforeAnswersUploadSchema.safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      if ('sheetId' in body.data) {
        const sheet = await librarySheet(client, body.data.sheetId); roomAssert(sheet, 'NOT_FOUND');
        await seats.setBeforeAnswers(id, principal, sheet.answers, sheet.name);
        return { ok: true, data: { saved: false } };
      }
      const answers = answersWithIds(body.data.entries); const file = body.data.file;
      await seats.setBeforeAnswers(id, principal, answers, file?.name ?? null);
      // Keeping the file is extra: a full library or an odd file leaves the room's answers as they are.
      let saved = false;
      if (file && answers.length) {
        roomAssert(limiter.allow(`sheet:${id}`, 20), 'RATE_LIMITED');
        saved = await addSheet(client, config.MEDIA_DIR ?? defaultMediaDirectory, { name: file.name, bytes: Buffer.from(file.data, 'base64'), answers, personId: null })
          .then(() => true, (error: unknown) => { app.log.warn({ event: 'sheet_not_kept', code: error instanceof RoomError ? error.code : 'FAILED' }, 'Answers file not kept in the library'); return false; });
      }
      return { ok: true, data: { saved } };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  // The library's spreadsheets of answers, for the host to pick one (host only; names and counts, not the answers).
  app.get('/api/rooms/:sessionId/answer-sheets', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      roomAssert(principal.role === 'host' && principal.actor.role === 'host' && !principal.actor.actingPlayerId, 'FORBIDDEN');
      return { ok: true, data: await answerSheets(client) };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  // The host's own words for Galgje and Undercover (host only; players never receive them).
  app.post('/api/rooms/:sessionId/words', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      const body = RoomWordsSchema.safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      await seats.setWords(id, principal, body.data);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  const chatPrincipal = async (request: FastifyRequest) => {
    roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
    const principal = await gateway.authenticate(sessionId(request), cookie(request));
    roomAssert(limiter.allow(`chat:${principal.id}`, 100), 'RATE_LIMITED');
    return principal;
  };
  app.get('/api/rooms/:sessionId/chat', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    try { return { ok: true, data: await chat.read(await chatPrincipal(request)) }; }
    catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/chat', async (request, reply) => {
    try {
      const principal = await chatPrincipal(request);
      const input = ChatSendSchema.safeParse(request.body);
      roomAssert(input.success, 'INVALID_COMMAND');
      await chat.send(principal, input.data);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  // KLIPY GIFs (decision 3): the phone gets the owner's keys and searches KLIPY itself; a GIF message is only its KLIPY address.
  app.get('/api/rooms/:sessionId/chat/gif-keys', async (request, reply) => {
    reply.header('cache-control', 'private, no-store');
    try { return { ok: true, data: await chat.gifKeys(await chatPrincipal(request)) }; }
    catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/chat/gif', async (request, reply) => {
    try {
      const principal = await chatPrincipal(request);
      const input = ChatGifSendSchema.safeParse(request.body);
      roomAssert(input.success, 'INVALID_COMMAND');
      await chat.sendGif(principal, input.data);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 403).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/chat/moderation', async (request, reply) => {
    try {
      const principal = await chatPrincipal(request);
      const input = ChatModerationSchema.safeParse(request.body);
      roomAssert(input.success, 'INVALID_COMMAND');
      const action = input.data;
      if (action.action === 'report') await chat.report(principal, action.messageId);
      else if (action.action === 'remove') await chat.remove(principal, action.messageId);
      else if (action.action === 'show') {
        const message = await chat.quote(principal, action.messageId); roomAssert(message.text, 'FORBIDDEN');
        roomAssert(await reactions.showText(principal.sessionId, message.from, message.text), 'FORBIDDEN');
      } else await chat.mute(principal, action.playerId, action.muted);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  // Chat photos (canvas page 21): a JPEG the phone made smaller, to the whole room; fetched only by people who can see it.
  void app.register(async scope => {
    scope.addContentTypeParser('image/jpeg', { parseAs: 'buffer', bodyLimit: CHAT_PICTURE_MAX_BYTES }, (_request, body, done) => { done(null, body); });
    scope.post('/api/rooms/:sessionId/chat/picture', async (request, reply) => {
      try {
        const principal = await chatPrincipal(request);
        const size = z.object({ width: z.coerce.number().int().min(1).max(4096), height: z.coerce.number().int().min(1).max(4096) }).safeParse(request.query);
        roomAssert(size.success && Buffer.isBuffer(request.body), 'INVALID_COMMAND');
        await chat.sendPicture(principal, request.body, size.data);
        return { ok: true, data: {} };
      } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 403).send(failure(error, reply.request)); }
    });
    scope.get('/api/rooms/:sessionId/chat/picture/:pictureId', async (request, reply) => {
      try {
        const principal = await chatPrincipal(request);
        const pictureId = z.uuid().safeParse((request.params as { pictureId?: string }).pictureId); roomAssert(pictureId.success, 'INVALID_COMMAND');
        const data = await chat.picture(principal, pictureId.data);
        return reply.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff').type('image/jpeg').send(data);
      } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
    });
  });
  // A break: a player votes for (or withdraws from) one, the host calls one. The host ends it by continuing the game.
  app.post('/api/rooms/:sessionId/break', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      const body = z.object({ vote: z.boolean().optional() }).strict().safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      if (principal.role === 'host') await breaks.call(id, principal); else await breaks.vote(id, principal, body.data.vote ?? true);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  // Back to the lobby: a phone or the shared screen of the ended room moves into the next one (restart.ts).
  app.post('/api/rooms/:sessionId/follow', async (request, reply) => {
    try {
      requireOrigin(request); roomAssert(limiter.allow(`follow:${request.ip}`, 120), 'RATE_LIMITED');
      const display = (request.body as { display?: unknown } | null)?.display === true;
      const principal = await gateway.authenticate(sessionId(request), cookie(request), display);
      const moved = await followRoom(client, config, principal);
      reply.header('set-cookie', roomCookie(config, moved.sessionId, moved.token, moved.expiresAt, moved.display));
      return { ok: true, data: { sessionId: moved.sessionId } };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'RATE_LIMITED' ? 429 : 400).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/claim', async (request, reply) => {
    try {
      requireOrigin(request); roomAssert(limiter.allow(`claim:${request.ip}`, 30), 'RATE_LIMITED');
      const parsed = ClaimRoomSchema.safeParse(request.body); roomAssert(parsed.success, 'INVALID_COMMAND'); const id = sessionId(request);
      const grant = await gateway.claim(id, parsed.data.token);
      reply.header('set-cookie', roomCookie(config, id, parsed.data.token, grant.expiresAt, grant.display)); return { ok: true, data: { sessionId: id } };
    } catch (error) { return reply.code(401).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms', async (request, reply) => {
    try {
      requireOrigin(request); roomAssert(verifier && config.AUTH_ISSUER, 'AUTH_UNAVAILABLE');
      const auth = request.headers.authorization; roomAssert(auth && auth.startsWith('Bearer ') && auth.length <= 8192, 'UNAUTHORIZED');
      const parsed = z.object({ gameVersionId: GameIdSchema, sessionId: GameIdSchema, commandId: GameIdSchema }).strict().safeParse(request.body); roomAssert(parsed.success, 'INVALID_COMMAND');
      let identity;
      try { identity = await verifier(auth.slice(7)); } catch (error) { throw new RoomError(error instanceof AuthenticationUnavailable ? 'AUTH_UNAVAILABLE' : 'UNAUTHORIZED'); }
      const created = await gateway.create(identity, parsed.data.gameVersionId, parsed.data.sessionId, parsed.data.commandId);
      reply.header('set-cookie', roomCookie(config, created.sessionId, created.token, created.expiresAt)); return { ok: true, data: { sessionId: created.sessionId } };
    } catch (error) { return reply.code(error instanceof RoomError && error.code === 'AUTH_UNAVAILABLE' ? 503 : 403).send(failure(error, reply.request)); }
  });
  app.get('/api/rooms/:sessionId', async (request, reply) => {
    try { requireOrigin(request); return { ok: true, data: await snapshot(await gateway.authenticate(sessionId(request), cookie(request))) }; }
    catch (error) { return reply.code(401).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/display', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request)); roomAssert(principal.role === 'host', 'FORBIDDEN');
      // The shared screen stays valid for as long as the host who created it.
      const token = newToken(); const expiresAt = principal.expiresAt;
      await client.$transaction(async tx => {
        await lockRoom(tx, id);
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id } }); await authorize(tx, session, principal.actor);
        await tx.roomCredential.create({ data: { sessionId: id, role: 'DISPLAY', source: principal.source, tokenHash: tokenHash(token), expiresAt } });
      });
      return { ok: true, data: { token } };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  // The host's own phone as a second host screen (Players → Host phone → Phone as remote): a link of its own, valid as
  // long as the host's access. Only the owner's laptop makes one; a remote does not hand out more.
  app.post('/api/rooms/:sessionId/remote', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request)); roomAssert(principal.role === 'host' && !principal.remote, 'FORBIDDEN');
      const token = newToken();
      await client.$transaction(async tx => {
        await lockRoom(tx, id);
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id } }); await authorize(tx, session, principal.actor);
        await tx.roomCredential.create({ data: { sessionId: id, role: 'REMOTE', source: principal.source, tokenHash: tokenHash(token), expiresAt: principal.expiresAt } });
      });
      return { ok: true, data: { token } };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  // Stops every remote of the room: their access ends and connected ones are let go.
  app.post('/api/rooms/:sessionId/remote/stop', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request)); roomAssert(principal.role === 'host', 'FORBIDDEN');
      await client.$transaction(async tx => {
        await lockRoom(tx, id);
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id } }); await authorize(tx, session, principal.actor);
        await tx.roomCredential.updateMany({ where: { sessionId: id, role: 'REMOTE', revokedAt: null }, data: { revokedAt: new Date() } });
        await recordRoomChange(tx, id, 'room.remoteStopped');
      });
      io.in(`remote:${id}`).disconnectSockets(true);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/birthday-vote', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      const input = z.object({ vote: z.boolean() }).strict().safeParse(request.body);
      roomAssert(input.success && principal.actor.role === 'player', 'FORBIDDEN');
      const actor = principal.actor;
      await client.$transaction(async tx => {
        await lockRoom(tx, id);
        const room = await tx.gameSession.findUniqueOrThrow({ where: { id } }); await authorize(tx, room, actor);
        const state = readRoomState(room.state);
        roomAssert(state.birthdayVote && state.hostPhonePlayerId !== actor.playerId && ['RUNNING', 'PAUSED'].includes(room.status), 'FORBIDDEN');
        if (state.birthdayReady || state.birthdayVoters.includes(actor.playerId) === input.data.vote) return;
        const players = await tx.sessionPlayer.findMany({ where: { sessionId: id, leftAt: null, ...(state.hostPhonePlayerId ? { id: { not: state.hostPhonePlayerId } } : {}) }, select: { id: true } });
        const eligible = new Set(players.map(player => player.id));
        const votes = new Set(state.birthdayVoters.filter(playerId => eligible.has(playerId)));
        if (input.data.vote) votes.add(actor.playerId); else votes.delete(actor.playerId);
        await tx.gameSession.update({ where: { id }, data: { state: { ...state, birthdayVoters: [...votes], birthdayReady: votes.size > players.length / 2 } } });
        // Only player snapshots carry the vote. The public event does not identify the action.
        await recordRoomChange(tx, id, 'room.updated');
      });
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });

  app.post('/api/rooms/:sessionId/host-phone', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      roomAssert(principal.role === 'host', 'FORBIDDEN');
      const input = z.object({ playerId: GameIdSchema.nullable() }).strict().safeParse(request.body);
      roomAssert(input.success, 'INVALID_COMMAND');
      await client.$transaction(async tx => {
        await lockRoom(tx, id);
        const room = await tx.gameSession.findUniqueOrThrow({ where: { id } });
        await authorize(tx, room, principal.actor);
        const playerId = input.data.playerId;
        let credentialId: string | null = null;
        if (playerId) {
          for (const socket of io.sockets.sockets.values()) {
            const peer = socket.data['principal'] as Principal | undefined;
            if (peer?.sessionId === id && peer.actor.role === 'player' && peer.actor.playerId === playerId
                && peer.actor.credentialProof?.kind === 'player') credentialId = peer.actor.credentialProof.id;
          }
          roomAssert(credentialId && await tx.playerCredential.count({ where: {
            id: credentialId, sessionId: id, playerId, revokedAt: null, expiresAt: { gt: new Date() }, player: { leftAt: null },
          } }) === 1, 'INELIGIBLE');
        }
        await tx.gameSession.update({ where: { id }, data: { state: {
          ...readRoomState(room.state), hostPhonePlayerId: playerId, hostPhoneCredentialId: credentialId,
        } } });
        await recordRoomChange(tx, id, 'room.hostPhone');
      });
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });

  app.post('/api/rooms/:sessionId/close', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      roomAssert(principal.role === 'host', 'FORBIDDEN');
      await client.$transaction(async tx => {
        await lockRoom(tx, id);
        const room = await tx.gameSession.findUniqueOrThrow({ where: { id } });
        await authorize(tx, room, principal.actor);
        await closeRoom(tx, id);
      });
      chat.clear(id);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });

  app.post('/api/rooms/:sessionId/revoke', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      const body = z.object({ playerId: GameIdSchema, ban: z.boolean().optional() }).strict().safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      await gateway.revoke(id, principal, body.data.playerId, body.data.ban);
      io.in(`player:${id}:${body.data.playerId}`).disconnectSockets(true); return { ok: true, data: {} };
    } catch (error) { return reply.code(403).send(failure(error, reply.request)); }
  });
  app.post('/api/rooms/:sessionId/logout', async (request, reply) => {
    try {
      requireOrigin(request); const id = sessionId(request); const principal = await gateway.authenticate(id, cookie(request));
      await gateway.revoke(id, principal); io.in(`credential:${principal.id}`).disconnectSockets(true);
      reply.header('set-cookie', `${cookieName(id)}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${config.PUBLIC_ORIGIN.startsWith('https:') ? '; Secure' : ''}`);
      return { ok: true, data: {} };
    } catch (error) { return reply.code(401).send(failure(error, reply.request)); }
  });

  io.use((socket, next) => {
    void (async () => {
      const parsed = ConnectRoomSchema.safeParse(socket.handshake.auth); roomAssert(parsed.success, 'UNAUTHORIZED');
      // A test bench phone reads its own seat's cookies, for this and every later check.
      socket.handshake.headers.cookie = connectionCookies(socket.handshake.headers.cookie, parsed.data.seat);
      roomAssert(limiter.allow(`connect:${clientAddress(socket.handshake.address, socket.handshake.headers, config.TRUST_CLOUDFLARE_LOCAL)}`, 240), 'RATE_LIMITED');
      const principal = await gateway.authenticate(parsed.data.sessionId, socket.handshake.headers.cookie, parsed.data.display);
      const peers = [...io.sockets.sockets.values()].filter(peer => (peer.data['principal'] as Principal | undefined)?.id === principal.id).length;
      roomAssert(peers < 3, 'RATE_LIMITED'); socket.data['principal'] = principal;
    })().then(() => next()).catch(error => { const safe = failure(error, { where: 'room.connect', sessionId: null, actor: 'unknown' }); const denied = new Error('Room access denied'); Object.assign(denied, { data: safe.ok ? undefined : safe.error }); next(denied); });
  });
  // Admin → Health's reconnects: a device (its room key) that connects again within the hour. A page reload counts too.
  const lastSeen = new Map<string, number>(); const reconnects = new LastHour();
  const noteConnect = (credential: string) => {
    const now = Date.now(); const before = lastSeen.get(credential);
    if (before !== undefined && now - before < 3_600_000) reconnects.add();
    lastSeen.delete(credential); lastSeen.set(credential, now);
    // Oldest first (insertion order): bounded, so a busy night never grows it without end.
    for (const [key, at] of lastSeen) { if (lastSeen.size <= 20_000 && now - at < 3_600_000) break; lastSeen.delete(key); }
  };
  const buzzTurn = createArrivalOrder();
  io.on('connection', socket => {
    const original = socket.data['principal'] as Principal; const id = original.sessionId;
    noteConnect(original.id);
    void socket.join([`session:${id}`, `${original.role}:${id}`, `credential:${original.id}`]);
    if (original.remote) void socket.join(`remote:${id}`);
    if (original.actor.role === 'player') { void socket.join(`player:${id}:${original.actor.playerId}`); awayAt.delete(`${id}:${original.actor.playerId}`); }
    if (original.role !== 'display') void client.gameSession.updateMany({
      where: { id, idleCloseAt: { not: null } }, data: { idleCloseAt: null },
    }).catch(() => app.log.warn({ event: 'idle_room_reset_failed' }, 'Could not reset empty room timer'));
    const stopMinigames = minigames.connect(socket, original); reactions.connect(socket, original); poolAim.connect(socket, original); mediaControl.connect(socket, original); gettingReady.connect(socket, original);
    const expiry = setTimeout(() => { socket.emit('room.error', { code: 'CREDENTIAL_EXPIRED' }); socket.disconnect(true); }, Math.max(1, original.expiresAt.getTime() - Date.now())); expiry.unref();
    let syncing: Promise<RoomReply<RoomSnapshot>> | undefined; let nextSync: Promise<RoomReply<RoomSnapshot>> | undefined; let commanding: { commandId: unknown; reply: Promise<RoomReply<unknown>> } | undefined; let heartbeating = false; let receipting = false;
    const socketPlace = (where: string) => ({ where, sessionId: id, actor: original.role });
    // The sign-in check of this connection: commands and receipts go through it every time; a sync or a heartbeat (the
    // most frequent asks) may use the last one for up to VERIFY_MS. Nothing more is let through meanwhile: the credential's
    // end is checked every time, a sync's read checks the key in its own transaction (game/model.ts authorize), and a
    // revoked seat or key is disconnected where it is revoked. A sync that fails asks the full check next time, so a phone
    // hears why (SEAT_TAKEN, UNAUTHORIZED) on its next try.
    let verified = { principal: original, at: Date.now() };
    // Syncs and heartbeats count in their own bucket: a screen catching up can no longer use up the room for its commands.
    // The host's and the shared screen's reads are limited above what they ask for: each reads the room on every change,
    // at most every 150 ms (up to 400 a minute), plus a heartbeat every 10 s. 180 refused a host that was moving
    // quickly through Who wrote this? cards, so its screen fell behind. A phone waits longer between reads.
    const perMinute = original.role === 'player' ? 180 : 480;
    const current = async (fresh = true) => {
      roomAssert(limiter.allow(`${fresh ? 'events' : 'reads'}:${original.id}`, perMinute), 'RATE_LIMITED');
      roomAssert(verified.principal.expiresAt.getTime() > Date.now(), 'CREDENTIAL_EXPIRED');
      if (!fresh && Date.now() - verified.at < VERIFY_MS) return verified.principal;
      verified = { ...verified, at: 0 };
      const principal = await gateway.authenticate(id, socket.handshake.headers.cookie, socket.handshake.auth['display'] === true);
      verified = { principal, at: Date.now() }; return principal;
    };
    if (original.role === 'display') socket.on('room.music-progress', (input: unknown) => {
      if (!limiter.allow(`music-progress:${original.id}`, 4, 1000)) return;
      const progress = MusicProgressSchema.nullable().safeParse(input);
      if (progress.success) io.to(`host:${id}`).volatile.emit('room.music-progress', progress.data);
    });
    // How the shared screen's clip is doing, for the host's clip controls.
    if (original.role === 'display') socket.on('room.media-status', (input: unknown) => {
      if (!limiter.allow(`media-status:${original.id}`, 12, 1000)) return;
      const status = MediaStatusSchema.safeParse(input);
      if (status.success) io.to(`host:${id}`).volatile.emit('room.media-status', status.data);
    });
    // The shared screen could not play the video card on show for 8 s (page 41): the room skips it. Run as the room's
    // own host, like the timed reveal; the server checks that card is the one on show, so a late or repeated report does nothing.
    if (original.role === 'display') socket.on('room.card-failed', (input: unknown) => {
      if (!limiter.allow(`card-failed:${original.id}`, 4, 10_000)) return;
      const report = CardFailedSchema.safeParse(input); if (!report.success) return;
      void (async () => {
        const principal = await current(); if (principal.role !== 'display') return;
        const room = await client.gameSession.findUniqueOrThrow({ where: { id }, select: { hostId: true } });
        await service.execute({ role: 'host', creatorId: room.hostId }, { formatVersion: 1, type: 'stage.cardFailed', commandId: crypto.randomUUID(), sessionId: id, ...report.data });
      })().catch(() => undefined);
    });
    socket.on('room.sync', (input: unknown, ack: unknown) => {
      if (typeof ack !== 'function') return;
      if (!ConnectRoomSchema.safeParse(input).success || (input as { sessionId: string }).sessionId !== id) { ack(failure(new RoomError('FORBIDDEN'), socketPlace('room.sync'))); return; }
      const read = (): Promise<RoomReply<RoomSnapshot>> => syncing = current(false).then(principal => syncLimit.run(principal.role !== 'player', () => snapshot(principal))).then(data => ({ ok: true as const, data }), error => { verified = { ...verified, at: 0 }; return failure(error, socketPlace('room.sync')); }).finally(() => { syncing = undefined; });
      // Asked again while the last answer is still being made (a slow moment: the screen gave up waiting): everyone who
      // asks meanwhile gets the one after it, fresh. Refusing them left that screen behind the others for seconds.
      const answer = !syncing ? read() : nextSync ??= syncing.then(() => { nextSync = undefined; return read(); });
      void answer.then(reply => ack(reply));
    });
    socket.on('room.command', (input: unknown, ack: unknown) => {
      if (typeof ack !== 'function') return;
      // The moment it came in: deadlines and a buzz's early lock go by it, not by when its sign-in check was done.
      const arrivedAt = new Date();
      // The same command again while it is still being done (the phone had no confirmation within 5 s and sent it again, with
      // the same id): it gets that result the moment it is ready. Refused as busy, the phone waited 1, 2, 4… s more to try
      // again (Pi load test, 1 Jan 2027). Another command meanwhile is still refused: one at a time per connection.
      const commandId = (input as { commandId?: unknown } | null)?.commandId;
      if (commanding) { if (typeof commandId === 'string' && commanding.commandId === commandId) void commanding.reply.then(reply => ack(reply)); else ack({ ok: false, error: { code: 'RATE_LIMITED' } }); return; }
      // Buzzers go into the game in the order they came in (quiz board: the first buzz answers). Each one's sign-in is
      // checked meanwhile, as for any command, but one whose check took longer can no longer overtake an earlier buzz.
      const turn = (input as { type?: unknown } | null)?.type === 'quizBoard.buzz' ? buzzTurn(id) : null;
      const reply: Promise<RoomReply<unknown>> = (async () => { const principal = await current().catch(error => { turn?.done(); throw error; }); roomAssert(input && typeof input === 'object' && (input as { sessionId?: string }).sessionId === id, 'FORBIDDEN');
        const { type, move, action } = input as { type?: string; move?: { game?: string }; action?: unknown };
        if (turn) await turn.ready;
        const delegated = principal.role === 'player' && hostPhoneMay({ type, action });
        // An answer that changed nothing but the count: this phone gets the count and its own answer just before the
        // confirmation (same connection, so in that order) and need not read its room (game/answer-progress.ts).
        // An answer the room can confirm from memory (game/answer-desk.ts): this phone gets its answer just before the
        // confirmation, and the count when the answers are written.
        const receipt = await service.execute(delegated ? await hostPhoneActor(principal) : principal.actor, input,
          { receivedAt: arrivedAt, ownProgress: progress => { if (principal.role === 'player') socket.emit('room.own-progress', progress); },
            ...(principal.role === 'player' && !delegated ? { early: (own: { stageRunId: string; ownSubmission: unknown }) => { socket.emit('room.own-answer', SessionOwnAnswerSchema.parse({ formatVersion: 1, type: 'session.own-answer', sessionId: id, ...own })); } } : {}) });
        // The outbox remains the durable fallback. Watching clients can fetch this committed shot immediately.
        if (type === 'duel.move' && move?.game === 'eight-ball') {
          socket.to(`session:${id}`).emit('room.pool-shot', { formatVersion: 1, type: 'session.changed', sessionId: id, revision: receipt.revision });
        }
        // The buzzers open, or somebody is first: every screen hears it now instead of when it next loads the room.
        if (type === 'quizBoard.open' || type === 'quizBoard.buzz' || type === 'quizBoard.judge') {
          const now = await quizBoardPush(client, (input as { stageRunId: string }).stageRunId, receipt.revision).catch(() => null);
          if (now) io.to(`session:${id}`).emit('quiz-board.now', now);
        }
        return receipt; })().finally(() => turn?.done())
        .then(data => ({ ok: true as const, data }), error => failure(error, socketPlace(`room.command ${typeof (input as { type?: unknown } | null)?.type === 'string' ? String((input as { type: string }).type).slice(0, 40) : '?'}`))).finally(() => { commanding = undefined; });
      commanding = { commandId, reply }; void reply.then(answer => ack(answer));
    });
    socket.on('room.receipt', (input: unknown, ack: unknown) => {
      if (typeof ack !== 'function') return;
      if (receipting) { ack({ ok: false, error: { code: 'RATE_LIMITED' } }); return; } receipting = true;
      void (async () => {
        const parsed = z.object({ commandId: GameIdSchema }).strict().safeParse(input); roomAssert(parsed.success, 'INVALID_COMMAND');
        const principal = await current();
        return client.$transaction(async tx => {
          const session = await tx.gameSession.findUniqueOrThrow({ where: { id } }); await authorize(tx, session, principal.actor);
          const owner = principal.actor.role === 'player' && isHostPhone(readRoomState(session.state), principal.actor)
            ? [actorKey(principal.actor), `host-phone:${principal.actor.credentialProof!.id}`] : [actorKey(principal.actor)];
          // Still in memory (game/answer-desk.ts): its confirmation stands.
          const kept = service.desk.receipt(id, owner, parsed.data.commandId); if (kept) return { receipt: kept };
          const saved = await tx.gameCommand.findFirst({ where: { sessionId: id, actorKey: { in: owner }, commandKey: parsed.data.commandId } });
          return { receipt: saved ? CommandReceiptSchema.parse(saved.result) : null };
        });
      })().then(data => ack({ ok: true, data })).catch(error => ack(failure(error, socketPlace('room.receipt')))).finally(() => { receipting = false; });
    });
    socket.on('room.heartbeat', (input: unknown, ack: unknown) => {
      if (typeof ack !== 'function' || heartbeating) return; heartbeating = true;
      void (async () => { const parsed = HeartbeatSchema.safeParse(input); roomAssert(parsed.success, 'INVALID_COMMAND'); await current(false); const revision = parsed.data.revision ? announcedRevision(id) : undefined;
        return { nonce: parsed.data.nonce, serverTime: new Date().toISOString(), ...(revision === undefined ? {} : { revision }) }; })()
        .then(data => ack({ ok: true, data })).catch(error => { ack(failure(error, socketPlace('room.heartbeat'))); if (error instanceof RoomError && ['UNAUTHORIZED', 'CREDENTIAL_EXPIRED'].includes(error.code)) socket.disconnect(true); }).finally(() => { heartbeating = false; });
    });
    forgetRoom(id); io.to(`session:${id}`).emit('presence.changed'); app.log.info({ event: 'room_connected', role: original.role }, 'Room connected');
    socket.on('disconnect', reason => { clearTimeout(expiry); stopMinigames(); if (original.actor.role === 'player') { markAway(id, original.actor.playerId); if (!connectedPlayers(id).has(original.actor.playerId)) playerLost(id, original.actor.playerId); } else { forgetRoom(id); io.to(`session:${id}`).emit('presence.changed'); } app.log.info({ event: 'room_disconnected', reason }, 'Room disconnected'); });
  });

  const connectedRoomIds = () => [...new Set([...io.sockets.sockets.values()].map(socket => (socket.data['principal'] as Principal).sessionId))];
  const publish = async () => {
    if (shuttingDown) return; if (publishing) { publishAgain = true; return; } publishing = true; publishAgain = false;
    try {
      const sessions = connectedRoomIds();
      keepAnnounced(sessions);
      if (!sessions.length) return;
      const events = await client.outboxEvent.findMany({ where: { sessionId: { in: sessions }, publishedAt: null, attempts: { lt: 5 }, availableAt: { lte: new Date() } }, orderBy: [{ createdAt: 'asc' }, { revision: 'asc' }, { eventIndex: 'asc' }], take: 100 });
      // Sent in order; then marked sent together (one write for the lot, not one per notice).
      const sent: string[] = []; const runs = playRuns(events);
      for (const event of events) {
        if (runs.skip.has(event.id)) { sent.push(event.id); continue; } // a later play notice of the same run covers it
        if (runs.hold.has(event.id)) continue; // a run still growing: the next round sends it
        try {
          if (event.type === 'session.changed') {
            const data = SessionChangedSchema.parse(event.payload); roomAssert(data.sessionId === event.sessionId, 'INVALID_STATE');
            const audience = event.audience === 'HOST' ? 'host' : event.audience === 'DISPLAY' ? 'display' : 'player';
            io.to(`${audience}:${event.sessionId}`).emit('room.changed', data);
            announce(event.sessionId, data.revision);
            if (audience === 'host') minigames.roomChanged(event.sessionId);
          } else if (event.type === 'session.progress' && (event.audience === 'HOST' || event.audience === 'DISPLAY')) {
            // The same answer for the host's screen and the shared screen: the count and the faces.
            const data = SessionProgressSchema.parse(event.payload); roomAssert(data.sessionId === event.sessionId, 'INVALID_STATE');
            io.to(`${event.audience === 'HOST' ? 'host' : 'display'}:${event.sessionId}`).emit('room.progress', data);
            // An answer's count never starts a minigame or moves its GO: no minigame check (minigame-events.ts roomChanged).
            announce(event.sessionId, data.revision);
          } else if (event.type === 'session.progress' && event.audience === 'PLAYER' && /^progress:[0-9a-f-]{36}$/.test(event.audienceKey)) {
            // A player's answer that changed nothing else (game/answer-progress.ts): that phone reads its room, the others take the count.
            const data = SessionProgressSchema.parse(event.payload); roomAssert(data.sessionId === event.sessionId, 'INVALID_STATE');
            const own = `player:${event.sessionId}:${event.audienceKey.slice(9)}`;
            io.to(own).emit('room.changed', SessionChangedSchema.parse({ formatVersion: 1, type: 'session.changed', sessionId: data.sessionId, revision: data.revision }));
            io.to(`player:${event.sessionId}`).except(own).emit('room.progress', data);
            announce(event.sessionId, data.revision);
          } else if (event.type === 'session.progress' && event.audience === 'PLAYER' && event.audienceKey === 'players') {
            // Answers written from memory (game/answer-desk.ts): every phone takes the count, the answering ones too (they
            // show their own answer already).
            const data = SessionProgressSchema.parse(event.payload); roomAssert(data.sessionId === event.sessionId, 'INVALID_STATE');
            io.to(`player:${event.sessionId}`).emit('room.progress', data);
            announce(event.sessionId, data.revision);
          } else if (event.type === 'session.clock' && event.audience === 'PLAYER') {
            // More time on an open question (game/answer-progress.ts): the phones take the new end.
            const data = SessionClockSchema.parse(event.payload); roomAssert(data.sessionId === event.sessionId, 'INVALID_STATE');
            io.to(`player:${event.sessionId}`).emit('room.clock', data);
            announce(event.sessionId, data.revision);
          } else if (event.type === 'session.play' && event.audience === 'PLAYER') {
            // A move that changed only one part of its round's play (minigames/shared/notice.ts): each phone that part as
            // its own view shows it, worked out once for all of them; a phone that is not a player's own (the host's phone)
            // reads its room.
            const data = SessionPlaySchema.parse(event.payload); roomAssert(data.sessionId === event.sessionId, 'INVALID_STATE');
            const phones = [...io.sockets.sockets.values()].filter(socket => { const peer = socket.data['principal'] as Principal | undefined; return peer?.sessionId === event.sessionId && peer.role === 'player'; });
            const players = [...new Set(phones.flatMap(socket => { const actor = (socket.data['principal'] as Principal).actor; return actor.role === 'player' ? [actor.playerId] : []; }))];
            const views: Map<string, unknown> | null = data.part === 'together' ? await togetherViews(client, data.stageRunId, players)
              : data.part === 'steps' ? await stepsViews(client, data.stageRunId, players) : await boardViews(client, data.stageRunId, players);
            for (const socket of phones) {
              const actor = (socket.data['principal'] as Principal).actor; const part = actor.role === 'player' ? views?.get(actor.playerId) : undefined;
              if (part) socket.emit('room.play', { ...data, ...(runs.from.has(event.id) ? { from: runs.from.get(event.id) } : {}), [data.part]: part }); // each view checked by its own code and test (checking 40 of them held up the Pi)
              else socket.emit('room.changed', SessionChangedSchema.parse({ formatVersion: 1, type: 'session.changed', sessionId: data.sessionId, revision: data.revision }));
            }
            announce(event.sessionId, data.revision);
          } else if (event.type !== 'submission.saved') throw new RoomError('INVALID_STATE');
          // (submission.saved: no longer written, nobody listened to it; a row from before an update is just marked sent.)
          sent.push(event.id);
        } catch { await client.outboxEvent.update({ where: { id: event.id }, data: { attempts: { increment: 1 }, availableAt: new Date(Date.now() + 5000) } }); app.log.warn({ event: 'outbox_publish_failed' }, 'Notification publication failed'); }
      }
      if (sent.length) await client.outboxEvent.updateMany({ where: { id: { in: sent } }, data: { publishedAt: new Date() } });
    } catch { app.log.warn({ event: 'outbox_unavailable' }, 'Notification storage unavailable'); }
    finally {
      publishing = false;
      // A command committed while this round ran: one more round picks it up (however many came in meanwhile).
      if (publishAgain && !shuttingDown) publishTask = publish();
    }
  };
  let publishTask: Promise<void> | undefined;
  function nudgePublish() { if (publishing) publishAgain = true; else publishTask = publish(); }
  const ticker = setInterval(() => { if (!publishing) publishTask = publish(); }, 250); ticker.unref();
  // Deadlines are durable rows, so automatic closing needs no per-room timer
  // and continues for rooms with nobody connected.
  let closing = false; let closeTask: Promise<void> | undefined; const timeoutBackoff = new Map<string, number>(); let voteTicks = 0; const revealBackoff = new Map<string, number>();
  let idleTask: Promise<void> | undefined;
  const idleReadyAt = Date.now() + 30_000; // Let phones reconnect after a backend restart.
  const idleTicker = setInterval(() => {
    if (idleTask || shuttingDown || Date.now() < idleReadyAt) return;
    idleTask = reconcileEmptyRooms(client, occupiedRooms(), hasPresence).then(({ closed, failed }) => {
      if (closed) app.log.info({ event: 'idle_rooms_closed', count: closed }, 'Closed empty rooms');
      if (failed) app.log.warn({ event: 'idle_room_closing_failed', count: failed }, 'Empty rooms will be retried');
    }).catch(() => app.log.warn({ event: 'idle_room_check_failed' }, 'Could not check empty rooms')).finally(() => { idleTask = undefined; });
  }, 5000);
  idleTicker.unref();
  const closeDue = async () => {
    if (closing || shuttingDown) return; closing = true;
    // Team votes in step games whose time ran out are decided too, about once a second.
    if (++voteTicks % 4 === 0) await decideDueVotes(client as never, service).catch(() => app.log.warn({ event: 'step_votes_unavailable' }, 'Deciding team votes unavailable'));
    if (voteTicks % 2 === 0) await tickTogether(client, service, shownPlayers, drawingStore(client, config)).catch(() => app.log.warn({ event: 'draw_together_unavailable' }, 'Draw together could not go on'));
    try { const { closed, failed } = await closeExpiredStages(client, service, undefined, timeoutBackoff); if (closed) app.log.info({ event: 'stages_timed_out', count: closed }, 'Timed stages closed'); if (failed) app.log.warn({ event: 'stage_timeout_failed', count: failed }, 'Some timed stages could not be closed; retrying later'); }
    catch { app.log.warn({ event: 'stage_timeout_unavailable' }, 'Timed stage closing unavailable'); }
    finally {
      if (voteTicks % 2 === 0) await revealDueStages(client, service, revealBackoff).catch(() => app.log.warn({ event: 'auto_reveal_failed' }, 'Automatic result reveal unavailable'));
      closing = false;
    }
  };
  const timeoutTicker = setInterval(() => { if (!closing) closeTask = closeDue(); }, 250); timeoutTicker.unref();
  app.addHook('onReady', async () => { void prepareBorders(); });
  app.addHook('onReady', async () => {
    // Current deployment has one authoritative backend. Multiple instances need
    // room leases before enabling this startup recovery protocol.
    const running = await client.gameSession.findMany({ where: { status: 'RUNNING', roomCode: { not: null }, roomCredentials: { some: {} } }, select: { id: true, hostId: true, revision: true }, take: 101 });
    roomAssert(running.length <= 100, 'GAME_UNAVAILABLE');
    for (const session of running) await service.execute({ role: 'host', creatorId: session.hostId }, { formatVersion: 1, type: 'session.pause', sessionId: session.id, commandId: crypto.randomUUID(), expectedRevision: session.revision });
    if (running.length) app.log.info({ event: 'rooms_recovered', count: running.length }, 'Recovered rooms paused for host review');
  });
  app.addHook('preClose', async () => { shuttingDown = true; clearInterval(ticker); clearInterval(timeoutTicker); clearInterval(idleTicker); minigames.close(); await publishTask; await closeTask; await idleTask;
    // A planned stop writes the answers still in memory first (game/answer-desk.ts), then announces them.
    await service.desk.settleAll(); shuttingDown = false; await publish(); shuttingDown = true; await io.close(); });
  return { io, gateway, snapshot, service, connectedRoomIds, reconnectsLastHour: () => reconnects.count() };
}
