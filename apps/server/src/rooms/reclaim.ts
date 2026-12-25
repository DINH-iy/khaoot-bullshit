import { z } from 'zod';
import { NextSceneViewSchema, BeforeAnswerSchema, GeoRoomPhotoSchema, PAPER_TONES, MAX_BEFORE_ANSWERS, MAX_ROOM_PHOTOS, ROOM_SCENE_MIXES_MAX, type BeforeAnswer, type RoomSceneMix } from '@party/contracts';
import { SceneMixesSchema, sceneMixKey, sceneMusicMedia } from '../game/scene-mixes.js';
import { AWARD_SECONDS, AwardSecondsSchema, AwardStepSchema, AutoRevealSecondsSchema, GAME_LOCKED_SETTINGS, IdleCloseMinutesSchema, GameIdSchema, MAX_OPEN_INVITES, OPEN_INVITES_DEFAULT, ReclaimSeatSchema, REACTIONS, MUSIC_VOLUME_DEFAULT, RoomMusicMixSchema, RoomMusicTransportSchema, RevealSoundSchema, EventCueSettingsSchema, GET_READY_MAX } from '@party/contracts';
import type { Config } from '../config.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { authorize, type Transaction, type TrustedActor } from '../game/model.js';
import { lockRoom, recordRoomChange, type Principal } from './gateway.js';
import { lockedRoomSettings, readGameUses } from '../game/room-settings.js';
import { lockMediaLibrary } from '../assets/usage.js';
import { joinToken, roomAssert, tokenHash } from './security.js';
import { playerTotals } from '../game/teams/carryover.js';

// Seat takeover: a player whose phone died continues on another phone. Only a
// seat with no phone connected can be requested. Whether the host must approve
// is a room setting the host changes at any time. Approval replaces the seat's
// credentials, so the old phone loses access; scores and answers stay with the seat.
const REQUEST_MS = 10 * 60 * 1000;
const PLAYER_ACCESS_MS = 4 * 60 * 60 * 1000;
const RequestSchema = z.object({ id: GameIdSchema, playerId: GameIdSchema, status: z.enum(['PENDING', 'APPROVED', 'DENIED']), requestedAt: z.string().datetime() }).strict();
export const RoomStateSchema = z.object({
  idleCloseMinutes: IdleCloseMinutesSchema.default(0), keepOpen: z.boolean().default(false),
  autoRevealSeconds: AutoRevealSecondsSchema.nullable().default(null), hostPhonePlayerId: GameIdSchema.nullable().default(null),
  hostPhoneCredentialId: GameIdSchema.nullable().default(null),
  birthdayVote: z.boolean().default(false), birthdayVoters: z.array(GameIdSchema).default([]), birthdayReady: z.boolean().default(false),
  bannedPeople: z.array(GameIdSchema).default([]),
  reclaimApproval: z.boolean().default(false),
  // Settings this room's game fixes once it has started (game/room-settings.ts); set when the room opens.
  gameLocks: z.array(z.enum(GAME_LOCKED_SETTINGS)).default([]),
  // Host settings (see RoomSettingsSchema). Rooms saved before they existed get these defaults.
  showScores: z.boolean().default(true), reactions: z.boolean().default(true), soundboard: z.boolean().default(true), eventSounds: z.boolean().default(true), revealSound: RevealSoundSchema.default('soft'), eventCues: EventCueSettingsSchema.optional(), autoClose: z.boolean().default(true), autoCloseSeconds: z.number().int().min(1).max(30).default(3),
  // Breaks: whether players may vote for one, how many must agree, who has voted, and when the running break began.
  breakVotes: z.boolean().default(true), breakPercent: z.number().int().min(10).max(100).default(50), breakVoters: z.array(GameIdSchema).max(200).default([]), breakStartedAt: z.string().datetime().nullable().default(null),
  chat: z.boolean().default(false),
  // The host shows the scores on the shared screen and phones now (decision 14), between rounds; Next takes them away.
  scoresShown: z.boolean().default(false),
  reactionLimit: z.number().int().min(0).max(30).default(10), reactionChoices: z.array(z.number().int().min(0).max(REACTIONS.length - 1)).min(1).max(REACTIONS.length).default(REACTIONS.map((_, index) => index)),
  // Side games on the phones while waiting, and whether they use chips (slot machine, blackjack, packs, stakes in challenges).
  // New rooms store both (games on, chips off, unless the game says otherwise); the defaults only cover rooms opened
  // before that, which keep both on as they had.
  sideGames: z.boolean().default(true), chips: z.boolean().default(true),
  // Challenges one player may have waiting for an answer at once (from the game, 3 unless it says otherwise).
  openInvites: z.number().int().min(1).max(MAX_OPEN_INVITES).default(OPEN_INVITES_DEFAULT),
  // Players confirm a new look (picture, drawing, character) before it is used; off: every choice is used at once.
  confirmLooks: z.boolean().default(false),
  // The shared screen's "only captains answer" line in a captains' round; the host can turn it off.
  captainsHint: z.boolean().default(true),
  // The room code in a corner of the shared screen during the game (owner, 15 Dec 2026); the host turns it on.
  codeOnScreen: z.boolean().default(false),
  // The shared screen's Show the QR and Full screen buttons (owner, 16 Dec 2026); the host can hide them.
  screenButtons: z.boolean().default(true),
  // A tap on an answer saves it at once and it can be changed until the round closes (from the game; rooms and games
  // from before this setting keep the Save answer button).
  saveOnTap: z.boolean().default(false),
  // A game in Paper, light or dark in this room (left out: as the game has it).
  paperTone: z.enum(PAPER_TONES).optional(),
  // The host's quick time button: seconds it adds (from the game, 30 unless it says otherwise).
  quickTimeSeconds: z.number().int().min(5).max(600).default(30),
  // "Get ready": seconds of countdown before every answer round (from the game, none unless it says otherwise).
  getReadySeconds: z.number().int().min(0).max(GET_READY_MAX).default(0),
  // The game's music on the shared screen: playing or not, and how loud (0 to 100).
  music: z.boolean().default(true), lobbyMusicAutoplay: z.boolean().default(true), musicVolume: z.number().int().min(0).max(100).default(MUSIC_VOLUME_DEFAULT), entranceVolume: z.number().int().min(0).max(100).default(100), musicMix: RoomMusicMixSchema.optional(), musicTransport: RoomMusicTransportSchema.optional(),
  // The host's mixes for scenes in this room (the mixer): see game/scene-mixes.ts.
  sceneMixes: SceneMixesSchema.optional(),
  // The end awards (from the game; the host can change them): moving on by themselves, how fast, and the one the host chose.
  awardAuto: z.boolean().default(true), awardSeconds: AwardSecondsSchema.default(AWARD_SECONDS.standard), awardStep: AwardStepSchema.optional(),
  // Set when the host went back to the lobby: the fresh room everyone moves into (see restart.ts).
  nextRoom: GameIdSchema.nullable().default(null),
  roomClosed: z.boolean().default(false),
  seatRequests: z.array(RequestSchema).max(50).default([]),
  // People in the room (room-people.ts): guests may make their own account while joining; the people the host
  // added to this room, and phones asking to sign in as one of them (the host approves each).
  signup: z.boolean().default(false),
  // Phones on the test bench (several in one browser, rooms/test-seats.ts) may join only when the host allows it;
  // opening the test bench switches it on.
  testBench: z.boolean().default(false),
  // The players who joined as test bench phones: a live room whose players are all bench phones may use the bench's question navigation (game/bench-jump.ts).
  benchPlayers: z.array(GameIdSchema).max(200).default([]),
  // Set only by the authenticated local rehearsal launcher.
  tryout: z.boolean().default(false),
  // The game a rehearsal room practises (set only by the rehearse route): rehearsing it again replaces this room (restart.ts).
  rehearsalOf: GameIdSchema.nullable().default(null),
  // Whose practice room it is (person and browser): another editor's practice room is never replaced by yours.
  rehearsalBy: z.string().max(120).nullable().default(null),
  // The host's own words for Galgje and Undercover rounds in this room (RoomWordsSchema); never shown to players.
  ownWords: z.object({ words: z.array(z.string().max(30)).max(200), pairs: z.array(z.tuple([z.string().max(30), z.string().max(30)])).max(100),
    ideas: z.array(z.string().max(400)).max(200).optional(), fillIdeas: z.boolean().optional() }).strict().default({ words: [], pairs: [] }),
  // Answers people gave before the game, uploaded by the host for Who wrote this? (game/show/who-wrote.ts); never shown to players as such.
  beforeAnswers: z.array(BeforeAnswerSchema).max(MAX_BEFORE_ANSWERS).default([]),
  // The name of the spreadsheet they came from (null: none, or no answers).
  beforeAnswersFile: z.string().max(120).nullable().default(null),
  expected: z.array(GameIdSchema).max(100).default([]),
  nameRequests: z.array(z.object({ id: GameIdSchema, personId: GameIdSchema, status: z.enum(['PENDING', 'APPROVED', 'DENIED', 'USED']), requestedAt: z.string().datetime() }).strict()).max(50).default([]),
  // Map rounds drawn live: the pack places this room has had (places.ts), so none comes twice.
  geoUsed: z.array(z.string().max(40)).max(2000).optional(),
  // Map rounds: the photos players added in the lobby, with their places (never sent to phones before the reveal).
  geoPhotos: z.array(GeoRoomPhotoSchema).max(MAX_ROOM_PHOTOS).optional(),
  // Territory (game/territory/territory.ts): who owns each country for the whole game, the steps played, whose turn it is,
  // the region bonuses paid, the battle questions asked, and the teams' last lineup and points setting.
  /** The animation to the end awards (game/next-scene/play.ts). */
  nextScene: NextSceneViewSchema.optional(),
  territory: z.object({ owners: z.record(z.string().regex(/^[A-Z0-9]{3}$/), GameIdSchema), rounds: z.number().int().min(0), turn: z.number().int().min(0),
    bonuses: z.array(z.string().max(80)).max(400), used: z.array(z.string().max(60)).max(3000), lineupId: GameIdSchema.optional(),
    points: z.enum(['team', 'members', 'both']).optional(), ended: z.literal(true).optional() }).strict().optional(),
}).strict();
export type RoomState = z.infer<typeof RoomStateSchema>;
export const readRoomState = (value: unknown): RoomState => { const parsed = RoomStateSchema.safeParse(value); return parsed.success ? parsed.data : RoomStateSchema.parse({}); };
export function isHostPhone(state: RoomState, actor: TrustedActor): boolean {
  return actor.role === 'player' && state.hostPhonePlayerId === actor.playerId
    && actor.credentialProof?.kind === 'player' && state.hostPhoneCredentialId === actor.credentialProof.id;
}
const live = (state: RoomState, now: number) => state.seatRequests.filter(request => now - Date.parse(request.requestedAt) < REQUEST_MS);
export const pendingRequests = (state: RoomState, now = Date.now()) => live(state, now).filter(request => request.status === 'PENDING');

/** `awaySince`: when a seat's last phone left (this process's memory only; undefined when not known). */
export function createSeatReclaim(client: PrismaClient, config: Config, connected: (sessionId: string) => Set<string>, kick: (sessionId: string, playerId: string) => void,
  awaySince: (sessionId: string, playerId: string) => number | undefined = () => undefined) {
  const save = (tx: Transaction, sessionId: string, state: RoomState) => tx.gameSession.update({ where: { id: sessionId }, data: { state: { ...state } } });
  async function grant(tx: Transaction, sessionId: string, playerId: string, token: string) {
    await tx.playerCredential.updateMany({ where: { sessionId, playerId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.playerCredential.create({ data: { sessionId, playerId, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + PLAYER_ACCESS_MS) } });
    const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { state: true } });
    const state = readRoomState(session.state);
    if (state.hostPhonePlayerId === playerId) await save(tx, sessionId, { ...state, hostPhonePlayerId: null, hostPhoneCredentialId: null });
    await recordRoomChange(tx, sessionId, 'seat.reclaimed');
  }
  return {
    /** Seats a new phone may take over: joined, not removed by the host, and with no phone connected right now. */
    async seats(roomCode: string) {
      const room = await client.gameSession.findUnique({ where: { roomCode }, select: { id: true, status: true, state: true, arcadeRound: { select: { id: true } }, players: { where: { leftAt: null }, select: { id: true, displayName: true }, orderBy: { joinedAt: 'asc' } } } });
      roomAssert(room && room.status !== 'FINISHED' && !room.arcadeRound, 'ROOM_NOT_AVAILABLE');
      const online = connected(room.id); const state = readRoomState(room.state);
      const free = room.players.filter(player => !online.has(player.id));
      // What the boards show per seat (“Llamas · 1,950 points · left 1 min ago”): the team in the latest lineup, the
      // points only when this room shows scores to players, and how long ago the phone left when this process saw it.
      const [totals, lineup] = await client.$transaction(async tx => [state.showScores ? await playerTotals(tx, room.id) : null,
        await tx.teamLineup.findFirst({ where: { sessionId: room.id }, orderBy: { number: 'desc' }, select: { members: { where: { playerId: { in: free.map(player => player.id) } }, select: { playerId: true, team: { select: { name: true } } } } } })] as const);
      const teams = new Map(lineup?.members.map(member => [member.playerId, member.team.name]));
      const now = Date.now();
      return { approval: state.reclaimApproval, started: room.status !== 'LOBBY', seats: free.map(player => {
        const team = teams.get(player.id); const left = awaySince(room.id, player.id);
        return { ...player, ...(team ? { team } : {}), ...(totals ? { points: Math.round(Number(totals.get(player.id) ?? 0n) / 1000) } : {}),
          ...(left !== undefined ? { awayMinutes: Math.max(0, Math.floor((now - left) / 60_000)) } : {}) };
      }) };
    },
    /**
     * Asks for a seat, or checks on an earlier ask: the same request ID always
     * maps to the same access, so a phone simply repeats this call while it waits.
     */
    async request(input: unknown) {
      const parsed = ReclaimSeatSchema.safeParse(input); roomAssert(parsed.success, 'INVALID_COMMAND');
      roomAssert(config.ROOM_TOKEN_SECRET, 'AUTH_UNAVAILABLE'); const { roomCode, playerId, requestId } = parsed.data;
      const room = await client.gameSession.findUnique({ where: { roomCode }, select: { id: true, arcadeRound: { select: { id: true } } } });
      // An arcade round's seats belong to its lobby's members: no taking them over by room code.
      roomAssert(room && !room.arcadeRound, 'ROOM_NOT_AVAILABLE');
      const sessionId = room.id; const token = joinToken(config.ROOM_TOKEN_SECRET, sessionId, `reclaim:${requestId}`);
      const outcome = await client.$transaction(async tx => {
        await lockRoom(tx, sessionId);
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
        roomAssert(session.status !== 'FINISHED' && (config.NODE_ENV !== 'production' || session.mode !== 'REHEARSAL'), 'ROOM_NOT_AVAILABLE');
        const state = readRoomState(session.state); const now = Date.now();
        const existing = state.seatRequests.find(request => request.id === requestId);
        if (existing) {
          roomAssert(existing.playerId === playerId, 'INVALID_COMMAND');
          if (existing.status === 'APPROVED') {
            const credential = await tx.playerCredential.findUnique({ where: { tokenHash: tokenHash(token) } });
            roomAssert(credential && !credential.revokedAt && credential.expiresAt.getTime() > now, 'SEAT_UNAVAILABLE');
            return { status: 'approved' as const, expiresAt: credential.expiresAt };
          }
          roomAssert(existing.status === 'PENDING', 'SEAT_DENIED');
          roomAssert(now - Date.parse(existing.requestedAt) < REQUEST_MS, 'SEAT_UNAVAILABLE');
          return { status: 'pending' as const };
        }
        const seat = await tx.sessionPlayer.findFirst({ where: { id: playerId, sessionId, leftAt: null }, select: { id: true } });
        roomAssert(seat && !connected(sessionId).has(playerId), 'SEAT_UNAVAILABLE');
        const kept = live(state, now);
        roomAssert(kept.filter(request => request.status === 'PENDING').length < 20, 'RATE_LIMITED');
        const request = { id: requestId, playerId, status: state.reclaimApproval ? 'PENDING' as const : 'APPROVED' as const, requestedAt: new Date(now).toISOString() };
        await save(tx, sessionId, { ...state, seatRequests: [...kept, request] });
        if (!state.reclaimApproval) { await grant(tx, sessionId, playerId, token); return { status: 'approved' as const, expiresAt: new Date(now + PLAYER_ACCESS_MS), kick: true }; }
        await recordRoomChange(tx, sessionId, 'seat.requested');
        return { status: 'pending' as const };
      });
      if ('kick' in outcome) kick(sessionId, playerId);
      return { sessionId, token, ...outcome };
    },
    /** The host approves or denies a pending request. Approval works even if the old phone came back. */
    async decide(sessionId: string, principal: Principal, requestId: string, approve: boolean) {
      roomAssert(principal.role === 'host', 'FORBIDDEN'); roomAssert(config.ROOM_TOKEN_SECRET, 'AUTH_UNAVAILABLE');
      const playerId = await client.$transaction(async tx => {
        await lockRoom(tx, sessionId);
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId } }); await authorize(tx, session, principal.actor);
        const state = readRoomState(session.state);
        const request = pendingRequests(state).find(candidate => candidate.id === requestId); roomAssert(request, 'NOT_FOUND');
        const seat = await tx.sessionPlayer.findFirst({ where: { id: request.playerId, sessionId, leftAt: null }, select: { id: true } });
        const approved = approve && Boolean(seat);
        // Approving one request for a seat turns down the others for that seat.
        await save(tx, sessionId, { ...state, seatRequests: state.seatRequests.map(candidate => candidate.id === requestId ? { ...candidate, status: approved ? 'APPROVED' : 'DENIED' }
          : approved && candidate.playerId === request.playerId && candidate.status === 'PENDING' ? { ...candidate, status: 'DENIED' } : candidate) });
        if (approved) await grant(tx, sessionId, request.playerId, joinToken(config.ROOM_TOKEN_SECRET!, sessionId, `reclaim:${requestId}`));
        else await recordRoomChange(tx, sessionId, 'seat.denied');
        roomAssert(!approve || approved, 'SEAT_UNAVAILABLE');
        return approved ? request.playerId : null;
      });
      if (playerId) kick(sessionId, playerId);
    },
    /** The host's own words for this room's Galgje and Undercover rounds (only rounds that start afterwards use them). */
    async setWords(sessionId: string, principal: Principal, words: RoomState['ownWords']) {
      roomAssert(principal.role === 'host', 'FORBIDDEN');
      await client.$transaction(async tx => {
        await lockRoom(tx, sessionId);
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId } }); await authorize(tx, session, principal.actor);
        await save(tx, sessionId, { ...readRoomState(session.state), ownWords: words });
        await recordRoomChange(tx, sessionId, 'room.settings');
      });
    },
    /**
     * The answers given before the game (an empty list takes them away), with the name of their spreadsheet; a Who
     * wrote this? scene that opens afterwards plays them.
     */
    async setBeforeAnswers(sessionId: string, principal: Principal, answers: BeforeAnswer[], file: string | null) {
      roomAssert(principal.role === 'host' && principal.actor.role === 'host' && !principal.actor.actingPlayerId, 'FORBIDDEN');
      await client.$transaction(async tx => {
        await lockRoom(tx, sessionId);
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId } }); await authorize(tx, session, principal.actor);
        await save(tx, sessionId, { ...readRoomState(session.state), beforeAnswers: answers, beforeAnswersFile: answers.length ? file : null });
        await recordRoomChange(tx, sessionId, 'room.settings');
      });
    },
    async setSettings(sessionId: string, principal: Principal, settings: Partial<Pick<RoomState, 'reclaimApproval' | 'showScores' | 'reactions' | 'soundboard' | 'eventSounds' | 'revealSound' | 'eventCues' | 'chat' | 'autoClose' | 'autoCloseSeconds' | 'breakVotes' | 'breakPercent' | 'reactionLimit' | 'reactionChoices' | 'sideGames' | 'chips' | 'openInvites' | 'confirmLooks' | 'captainsHint' | 'codeOnScreen' | 'screenButtons' | 'saveOnTap' | 'paperTone' | 'quickTimeSeconds' | 'getReadySeconds' | 'music' | 'musicVolume' | 'entranceVolume' | 'lobbyMusicAutoplay' | 'musicMix' | 'musicTransport' | 'signup' | 'testBench' | 'keepOpen' | 'autoRevealSeconds' | 'scoresShown' | 'awardAuto' | 'awardSeconds' | 'awardStep'>> & { sceneMix?: RoomSceneMix }) {
      const updated = Object.keys(settings);
      const onlyReveal = updated.length === 1 && updated[0] === 'autoRevealSeconds';
      roomAssert(principal.role === 'host' || (principal.role === 'player' && onlyReveal), 'FORBIDDEN');
      await client.$transaction(async tx => {
        await lockRoom(tx, sessionId);
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId } }); await authorize(tx, session, principal.actor);
        const state = readRoomState(session.state);
        if (principal.role !== 'host') roomAssert(isHostPhone(state, principal.actor), 'FORBIDDEN');
        // The game's own round-closing rule stays as it is once the game has started.
        const locked = lockedRoomSettings(state, session.status);
        roomAssert(!updated.some(key => (locked as string[]).includes(key) && settings[key as keyof typeof settings] !== state[key as keyof RoomState]), 'INVALID_STATE');
        if (settings.paperTone) roomAssert((await readGameUses(client, sessionId)).paper, 'INVALID_STATE');
        // The scores between rounds: only while a game is on (the lobby and the end have their own screens).
        if (settings.scoresShown) roomAssert(session.status === 'RUNNING' || session.status === 'PAUSED', 'INVALID_STATE');
        if (settings.musicMix) {
          roomAssert(session.status === 'RUNNING' || session.status === 'PAUSED', 'INVALID_STATE');
          const current = await tx.stageRun.findFirst({ where: { sessionId }, orderBy: { number: 'desc' }, select: { id: true } });
          roomAssert(current?.id === settings.musicMix.stageRunId, 'INVALID_STATE');
        }
        // The mixer: the host's mix for the scene on screen, kept with the room for that scene (null: the game's own again).
        let sceneMixes = state.sceneMixes;
        if (settings.sceneMix) {
          roomAssert(session.status === 'RUNNING' || session.status === 'PAUSED', 'INVALID_STATE');
          const current = await tx.stageRun.findFirst({ where: { sessionId }, orderBy: { number: 'desc' }, select: { id: true, nodeKey: true, stageKey: true } });
          roomAssert(current?.id === settings.sceneMix.stageRunId, 'INVALID_STATE');
          const { music } = settings.sceneMix; const key = sceneMixKey(current);
          if (music) {
            const ids = sceneMusicMedia(music);
            if (ids.length) {
              await lockMediaLibrary(tx);
              roomAssert(await tx.gameMedia.count({ where: { id: { in: ids }, kind: 'AUDIO', removedAt: null } }) === ids.length, 'INVALID_COMMAND');
            }
            roomAssert(Object.keys(sceneMixes ?? {}).length < ROOM_SCENE_MIXES_MAX || sceneMixes?.[key] !== undefined, 'INVALID_COMMAND');
            sceneMixes = { ...sceneMixes, [key]: music };
          } else if (sceneMixes?.[key]) { const { [key]: _gone, ...rest } = sceneMixes; sceneMixes = rest; }
        }
        if (settings.eventCues) {
          const ids = [...new Set(Object.values(settings.eventCues).flatMap(cue => typeof cue === 'object' && cue.kind === 'media' ? [cue.id] : []))];
          if (ids.length) {
            await lockMediaLibrary(tx);
            const count = await tx.gameMedia.count({ where: { id: { in: ids }, kind: 'AUDIO', removedAt: null } });
            roomAssert(count === ids.length, 'INVALID_COMMAND');
          }
        }
        // The award the host chose counts from now, on the server's clock (every screen counts on from the same moment).
        if (settings.awardStep) { roomAssert(session.status === 'FINISHED', 'INVALID_STATE'); settings = { ...settings, awardStep: { at: settings.awardStep.at, since: new Date().toISOString() } }; }
        // Turning approval off does not silently grant waiting requests; the host still answers those.
        const { sceneMix, ...rest } = settings;
        // A mix from the mixer replaces the two-slider live mix of this run.
        const liveMix = sceneMix && state.musicMix?.stageRunId === sceneMix.stageRunId ? { musicMix: undefined } : {};
        await save(tx, sessionId, { ...state, ...rest, ...liveMix, ...(sceneMixes ? { sceneMixes } : {}) });
        if (settings.keepOpen !== undefined) await tx.gameSession.update({ where: { id: sessionId }, data: { idleCloseAt: null } });
        await recordRoomChange(tx, sessionId, 'room.settings');
      });
    },
  };
}
