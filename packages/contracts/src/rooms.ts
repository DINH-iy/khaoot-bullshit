import { MAX_OWN_REACTIONS } from './party-extras.js';
import { HangmanWordSchema } from './minigames/hangman/hangman.js';
import { UndercoverPairSchema } from './minigames/undercover/undercover.js';
import { DrawIdeaSchema } from './minigames/draw-together/draw-together.js';
import { z } from 'zod';
import { GameIdSchema, GameErrorCodeSchema, GameKeySchema, SessionViewSchema, UNDO_STEPS } from './game.js';
import { PlayerLookSchema } from './players.js';
import { GameMediaFileSchema, MediaReadySchema } from './media.js';
import { ArcadeLinkSchema } from './arcade.js';
import { NextUpSchema } from './next-scene.js';
import { PAPER_TONES, TranslatedTextsSchema } from './presentation.js';
import { EventCueSettingsSchema, MusicMixSchema, SceneMusicSchema } from './media.js';
/** The longest "Get ready" countdown before a round, in seconds. */
export const GET_READY_MAX = 10;

export const AutoRevealSecondsSchema = z.number().int().min(0).max(120);
export const MAX_IDLE_CLOSE_MINUTES = 1440;
export const IdleCloseMinutesSchema = z.number().int().min(0).max(MAX_IDLE_CLOSE_MINUTES);
export const RevealSoundSchema = z.enum(['soft', 'percussion', 'off']);
export const RoomMusicMixSchema = z.object({ stageRunId: GameIdSchema, mix: MusicMixSchema.nullable() }).strict();
/**
 * The mixer (step 6.5): the host's mix for the scene on screen, kept with the room for that scene (a later run of the same
 * scene uses it too); the saved game is not changed. `music: null` goes back to the game's own mix.
 */
export const RoomSceneMixSchema = z.object({ stageRunId: GameIdSchema, music: SceneMusicSchema.nullable() }).strict();
export type RoomSceneMix = z.infer<typeof RoomSceneMixSchema>;
export const ROOM_SCENE_MIXES_MAX = 200;
export const RoomMusicTransportSchema = z.object({
  paused: z.boolean(),
  action: z.discriminatedUnion('kind', [
    z.object({ id: GameIdSchema, kind: z.enum(['previous', 'next']) }).strict(),
    z.object({ id: GameIdSchema, kind: z.literal('seek'), seconds: z.number().min(0).max(86400) }).strict(),
    // Play one song of the game's playlist now (the host's Music tab, *Play now*).
    z.object({ id: GameIdSchema, kind: z.literal('track'), index: z.number().int().min(0).max(29) }).strict(),
  ]).optional(),
}).strict();
export type RoomMusicTransport = z.infer<typeof RoomMusicTransportSchema>;
/** Seconds each end award stays on the shared screen when the awards move on by themselves (the game's choice, 6 unless it says otherwise). */
export const AWARD_SECONDS = { min: 3, max: 60, standard: 6 } as const;
export const AwardSecondsSchema = z.number().int().min(AWARD_SECONDS.min).max(AWARD_SECONDS.max);
/**
 * The award the host put on the shared screen, and since when (the server's time, set when it is saved). With the
 * awards moving on by themselves, the screens count on from it: one award per `awardSeconds`.
 */
export const AwardStepSchema = z.object({ at: z.number().int().min(0).max(15), since: z.iso.datetime().optional() }).strict();
export type AwardStep = z.infer<typeof AwardStepSchema>;
export const MusicProgressSchema = z.object({ trackId: GameIdSchema, scene: z.boolean(), playlistIndex: z.number().int().min(0).max(29).optional(),
  position: z.number().min(0).max(86400), duration: z.number().positive().max(86400),
  // false: the song is loaded but not sounding (the browser waits for a first click on that screen); absent in older screens.
  // held: the browser refused to start it until someone clicks on that screen.
  playing: z.boolean().optional(), held: z.literal(true).optional() }).strict();
export type MusicProgress = z.infer<typeof MusicProgressSchema>;

export const ROOM_CODE_LENGTH = 6;
export const RoomCodeSchema = z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/);
/** What someone typed or pasted, as a code: capitals, only characters a code can have, never longer than a code. */
export const cleanRoomCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, ROOM_CODE_LENGTH);
/** A code as people read it: ABC-123. The dash is only for reading; it is never part of the code. */
export const formatRoomCode = (code: string) => code.length > 3 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
export const JoinRoomSchema = z.object({
  roomCode: RoomCodeSchema, joinId: GameIdSchema,
  displayName: z.string().trim().min(1).max(40),
  // The look this phone used last time, if any.
  look: PlayerLookSchema.optional(),
}).strict();
export const ClaimRoomSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
// `seat`: a phone on the test bench (several phones in one browser; ignored in production).
export const ConnectRoomSchema = z.object({ sessionId: GameIdSchema, display: z.literal(true).optional(), seat: z.number().int().min(1).max(16).optional() }).strict();
export const NetworkErrorCodeSchema = z.enum([
  ...GameErrorCodeSchema.options, 'UNAUTHORIZED', 'CREDENTIAL_EXPIRED', 'AUTH_UNAVAILABLE', 'ROOM_NOT_AVAILABLE', 'RATE_LIMITED', 'ORIGIN_REJECTED', 'FILE_TOO_LARGE', 'UNSUPPORTED_MEDIA', 'STORAGE_FULL', 'SEAT_UNAVAILABLE', 'SEAT_DENIED', 'SEAT_TAKEN', 'SIDE_GAMES_OFF', 'CHIPS_OFF', 'SIDE_GAMES_PAUSED', 'NOT_ENOUGH_CHIPS', 'NAME_TAKEN', 'PREFAB_LIMIT', 'SAVE_POINT_LIMIT', 'STYLE_LIMIT', 'GROUP_FULL',
  'AUDIO_TOOLS_UNAVAILABLE', 'AUDIO_IMPORT_FAILED', 'AUDIO_ALREADY_PRESENT', 'AUDIO_TRIM_FAILED', 'FONT_IMPORT_FAILED',
  'LOBBY_PASSWORD_REQUIRED', 'LOBBY_LOCKED', 'LOBBY_FULL', 'ARCADE_FULL', 'ROUND_ON', 'NOT_ENOUGH_PLAYERS', 'TOO_MANY_PLAYERS', 'MEDIA_IN_USE',
]);
export type NetworkErrorCode = z.infer<typeof NetworkErrorCodeSchema>;
export type RoomReply<T> = { ok: true; data: T } | { ok: false; error: { code: NetworkErrorCode; existingName?: string } };
/**
 * A game's own starting room settings (editor → Game settings → Room settings, or `"room"` in an imported game).
 * A room of the game starts with them; the host can still change them in the room, except the round-closing
 * rule (`autoClose`, `autoCloseSeconds`), which stays as the game set it once the game has started.
 * Left out: the room's standard (scores shown, reactions on at 10 per 10 s, break votes at 50%, close 3 s after the last answer).
 */
export const GameRoomSettingsSchema = z.object({
  showScores: z.boolean().optional(),
  reactions: z.boolean().optional(), reactionLimit: z.number().int().min(0).max(30).optional(),
  // `soundboard`: players may play the game's sounds on the shared screen (one at a time, a wait per player).
  soundboard: z.boolean().optional(),
  // `eventSounds`: the shared screen plays short cues: the last seconds of a round, its end, the reveal and the winner.
  eventSounds: z.boolean().optional(),
  revealSound: RevealSoundSchema.optional(),
  eventCues: EventCueSettingsSchema.optional(),
  lobbyMusicAutoplay: z.boolean().optional(),
  breakVotes: z.boolean().optional(), breakPercent: z.number().int().min(10).max(100).optional(),
  autoClose: z.boolean().optional(), autoCloseSeconds: z.number().int().min(1).max(30).optional(),
  // `saveOnTap`: a tap on an answer saves it at once and it can still be changed until the round closes.
  // Left out (every game made before this setting): players choose an answer and press Save answer.
  saveOnTap: z.boolean().optional(),
  // The shared screen (owner, 16 Dec 2026: set beforehand too): the room code in a corner, the Show the QR and Full
  // screen buttons, and the line that only captains answer in a captains' round.
  codeOnScreen: z.boolean().optional(), screenButtons: z.boolean().optional(), captainsHint: z.boolean().optional(),
}).strict();
export type GameRoomSettings = z.infer<typeof GameRoomSettingsSchema>;
/** Room settings the game fixes once it has started (when the game sets them). */
export const GAME_LOCKED_SETTINGS = ['autoClose', 'autoCloseSeconds'] as const;
/**
 * One scene in the host's running order (board HostRoom): played (`done`), playing (`now`, with the part it is at) or
 * certain to come (`next`). `title` is the scene's own name; a round not played yet has none (only its kind), so a host
 * screen the room can see gives no question away. `options`: a party choice's routes; `game`: a minigame's game.
 */
export const RunningOrderRowSchema = z.object({
  key: z.string().min(1).max(128), state: z.enum(['done', 'now', 'next']),
  kind: z.enum(['quiz', 'text', 'order', 'number', 'media', 'drawing', 'info', 'scoreboard', 'vote', 'minigame', 'challenge', 'duel', 'route', 'teams', 'answers', 'whowrote', 'aboutplayer', 'mostlikely', 'quizboard']),
  parts: z.number().int().min(1), part: z.number().int().min(1).optional(),
  title: z.string().max(2000).optional(), game: z.string().max(64).optional(), options: z.array(z.string().max(200)).max(8).optional(),
}).strict();
export type RunningOrderRow = z.infer<typeof RunningOrderRowSchema>;
/** One question the test bench can go to (`stage.jump`): its scene, the part of that scene, named like a running-order row. */
export const BenchQuestionSchema = z.object({
  nodeKey: GameKeySchema, stageKey: GameKeySchema, kind: RunningOrderRowSchema.shape.kind,
  part: z.number().int().min(1), parts: z.number().int().min(1), title: z.string().max(2000).optional(), game: z.string().max(64).optional(),
  // The part's question, cut short (bench rooms only, for the bench bar's list outside the host screen).
  prompt: z.string().max(120).optional(),
}).strict();
export type BenchQuestion = z.infer<typeof BenchQuestionSchema>;
export const RoomSnapshotSchema = z.object({
  view: SessionViewSchema, roomCode: RoomCodeSchema,
  role: z.enum(['host', 'player', 'display']), selfPlayerId: GameIdSchema.nullable(),
  // Whether a shared screen is connected: it plays the room's videos and songs; without one the host's screen does.
  displayConnected: z.boolean().optional(),
  // Whether a host or shared screen is watching. Without one (two phones in the arcade), phones show the round's picture themselves.
  screenConnected: z.boolean().optional(),
  birthdayVote: z.object({ voted: z.boolean(), ready: z.boolean() }).strict().optional(),
  // “Question 4 of 12” for the shared screen, when the game shows it (`count` once the way to the end is certain).
  questionNumber: z.object({ number: z.number().int().min(1), count: z.number().int().min(1).optional() }).strict().optional(),
  hostPhone: z.boolean().optional(), hostPhonePlayerId: GameIdSchema.nullable().optional(), remoteConnected: z.boolean().optional(),
  // This host screen is the host's phone (Phone as remote): it follows the room like a shared screen and plays no media.
  remote: z.literal(true).optional(),
  players: z.array(z.object({ id: GameIdSchema, displayName: z.string().min(1).max(40), connected: z.boolean(), look: PlayerLookSchema, canBan: z.boolean().optional() }).strict()),
  settings: z.object({ reclaimApproval: z.boolean(), showScores: z.boolean(), reactions: z.boolean(), soundboard: z.boolean().optional(), eventSounds: z.boolean().optional(), chat: z.boolean().optional(), captainsHint: z.boolean().optional(), codeOnScreen: z.boolean().optional(), screenButtons: z.boolean().optional(), autoClose: z.boolean(), autoCloseSeconds: z.number().int(), breakVotes: z.boolean(), breakPercent: z.number().int(), reactionLimit: z.number().int(), reactionChoices: z.array(z.number().int()), sideGames: z.boolean(), chips: z.boolean(), openInvites: z.number().int(), confirmLooks: z.boolean(), quickTimeSeconds: z.number().int(), getReadySeconds: z.number().int().optional(), music: z.boolean(), musicVolume: z.number().int(), entranceVolume: z.number().int().min(0).max(100).optional(), signup: z.boolean(), testBench: z.boolean(), autoRevealSeconds: AutoRevealSecondsSchema.nullable().optional(),
    // A tap on an answer saves it (absent on older servers: off).
    saveOnTap: z.boolean().optional(),
    // Paper in this room, light or dark (absent when the game's style is not Paper in one of its two sets of colours).
    paperTone: z.enum(PAPER_TONES).optional(),
    // The host shows the scores now, between rounds: the shared screen and phones show the scoreboard until Next.
    scoresShown: z.literal(true).optional(),
    // Settings the game fixed now that it has started; the host sees them but cannot change them.
    locked: z.array(z.enum(GAME_LOCKED_SETTINGS)).optional(), idleCloseMinutes: IdleCloseMinutesSchema.optional(), keepOpen: z.boolean().optional(),
    revealSound: RevealSoundSchema.optional(), eventCues: EventCueSettingsSchema.optional(), lobbyMusicAutoplay: z.boolean().optional(), musicMix: RoomMusicMixSchema.optional(), musicTransport: RoomMusicTransportSchema.optional(),
    // The end awards on the shared screen (absent on older servers: they move on by themselves, 6 s each).
    awardAuto: z.boolean().optional(), awardSeconds: AwardSecondsSchema.optional(), awardStep: AwardStepSchema.optional() }).strict(),
  // A break: the game is paused for everyone until the host continues. `votes`/`needed`: the players' vote for one.
  break: z.object({ active: z.boolean(), startedAt: z.string().datetime().nullable(), votes: z.number().int().min(0), needed: z.number().int().min(1), voted: z.boolean() }).strict(),
  // Host only: new phones waiting to take over a seat. Empty for everyone else.
  seatRequests: z.array(z.object({ requestId: GameIdSchema, playerId: GameIdSchema, requestedAt: z.string().datetime() }).strict()),
  // Host only (empty for others): people the host added to this room, whether they have a seat yet, and phones asking to sign in as one of them.
  expected: z.array(z.object({ personId: GameIdSchema, name: z.string(), joined: z.boolean() }).strict()).optional(),
  nameRequests: z.array(z.object({ requestId: GameIdSchema, personId: GameIdSchema, requestedAt: z.string().datetime() }).strict()).optional(),
  // Host only: the host's own words for Galgje and Undercover in this room (absent for everyone else).
  ownWords: z.object({ words: z.array(z.string()), pairs: z.array(z.tuple([z.string(), z.string()])), ideas: z.array(z.string()).optional(), fillIdeas: z.boolean().optional() }).strict().optional(),
  // Host only: the word games this game can play; *Your words for this room* is offered only when there is one (owner, 21 Dec 2026).
  wordGames: z.array(z.enum(['hangman', 'undercover', 'draw-together'])).optional(),
  // The game has a map round (Where in the world?, Territory): screens preload the map from the lobby on. Says nothing about where.
  mapRound: z.literal(true).optional(),
  // The uploaded fonts of the game's looks and its scenes' own looks: every screen loads them from the lobby on.
  fonts: z.array(GameIdSchema).max(40).optional(),
  // Host and shared screen only: the addresses of the pictures of the scene Next brings, to have them decoded in time (never to phones).
  nextPictures: z.array(z.string().regex(/^\/api\/media\/[0-9a-f-]{36}$/)).max(12).optional(),
  // Every library file of the game (pictures, then sounds, then videos), for the host's screen and the shared screen to
  // load in the lobby (owner, 1 Jan 2027: everything, videos too); never sent to phones. A quiz board's files are not in it.
  gameMedia: z.array(GameMediaFileSchema).max(600).optional(),
  // Host only, when the game plays answers given before the game (Who wrote this?): what the host uploaded, without the answers.
  // `file`: the spreadsheet they came from; `fromGame`: the one the game's scene comes with (the room has none of its own).
  beforeAnswers: z.object({ count: z.number().int().min(0), names: z.array(z.string()).max(300), questions: z.array(z.string()).max(300),
    file: z.string().max(120).optional(), fromGame: z.literal(true).optional() }).strict().optional(),
  // Host only: the scenes played, playing and certainly coming (absent for everyone else and on older servers).
  runningOrder: z.array(RunningOrderRowSchema).max(200).optional(),
  // Host only: which animation Next brings (see NextUpSchema); absent while that is not certain or not left to chance.
  nextUp: NextUpSchema.optional(),
  // Host of a practice room only: every question, in order, for the test bench's question navigation. Absent elsewhere.
  benchQuestions: z.array(BenchQuestionSchema).max(1000).optional(),
  // The host went back to the lobby: this room has ended and everyone moves into this one (phones and the shared screen follow by themselves).
  nextRoom: GameIdSchema.nullable(),
  // Host only: the latest step that can still be undone (its commandId, which step, and until when the toast offers it). Absent on older servers.
  undo: z.object({ commandId: GameIdSchema, step: z.enum(UNDO_STEPS), until: z.string().datetime() }).strict().nullable().optional(),
  roomClosed: z.boolean().optional(),
  tryout: z.literal(true).optional(),
  // An arcade round: its lobby, and whether this phone is the leader who runs the round (absent outside the arcade).
  arcade: ArcadeLinkSchema.nullable().optional(),
}).strict();
/**
 * How far a device is with the big files a game needs (page 56, Getting ready; today the map's). A phone or shared screen
 * tells it when it changes; `quarter`: how much is in (0 to 3) while it is on its way. `simple`: it plays on the simpler map.
 * A signal only: starting, rounds and points never look at it, and it is kept nowhere but in the running server.
 */
export const FilesStateSchema = z.object({ state: z.enum(['loading', 'slow', 'ready', 'simple']), quarter: z.number().int().min(0).max(3) }).strict();
export type FilesState = z.infer<typeof FilesStateSchema>;
/** What only the host's screens hear: every phone that told something, and the shared screen. */
export const RoomFilesSchema = z.object({ players: z.record(GameIdSchema, FilesStateSchema), screen: FilesStateSchema.nullable(),
  // The game's files on the shared screen (loaded in the lobby), once it has said.
  screenMedia: MediaReadySchema.nullable().optional() }).strict();
export type RoomFiles = z.infer<typeof RoomFilesSchema>;
// Seat takeover from a new phone. The request ID is created by that phone and
// kept while it waits; repeating the request checks on it.
export const ReclaimSeatSchema = z.object({ roomCode: RoomCodeSchema, playerId: GameIdSchema, requestId: GameIdSchema }).strict();
/**
 * The seats a new phone may take over. Optional (newer servers): each seat's team and points (points only when the room
 * shows scores), the whole minutes since its phone left (unknown after a server restart), and whether the game has started.
 */
export const SeatListSchema = z.object({ approval: z.boolean(), started: z.boolean().optional(), seats: z.array(z.object({ id: GameIdSchema, displayName: z.string().min(1).max(40),
  team: z.string().max(60).optional(), points: z.number().int().optional(), awayMinutes: z.number().int().min(0).optional() }).strict()) }).strict();
export const SeatDecisionSchema = z.object({ requestId: GameIdSchema, approve: z.boolean() }).strict();
/** Emoji and stickers players can send to the shared screen. A reaction is its position in this list. */
export const REACTIONS = ['👍', '😂', '🔥', '😮', '😱', '👏', '❤️', '🎉', '🤔', '💀', '🙈', '🍻', 'GG EZ', 'LOL', 'NOOO', 'YES!', 'WOW', 'BOO', 'GO NEXT', 'TY FOR TUTORIAL'] as const;
/** Challenges one player may have waiting for an answer at once: the standard, and the most a game or host may allow. */
export const OPEN_INVITES_DEFAULT = 3; export const MAX_OPEN_INVITES = 10;
// Host settings for the room; send only what changes.
// `showScores`: players and the shared screen see the scoreboard during the game (else only at scoreboard scenes and the end).
// `reactions`: players may send emoji and stickers to the shared screen. `autoClose`: a round closes 3 seconds after everyone answered.
// `reactionLimit`: reactions each player may send per 10 seconds; 0 is no limit (owner, 15 Dec 2026; the room still shows at most 25 a second). `reactionChoices`: which of REACTIONS are allowed (positions in the list).
export const RoomSettingsSchema = z.object({ reclaimApproval: z.boolean(), showScores: z.boolean(), reactions: z.boolean(), soundboard: z.boolean(), eventSounds: z.boolean(), chat: z.boolean().optional(), autoClose: z.boolean(), autoCloseSeconds: z.number().int().min(1).max(30),
  // `breakVotes`: players may vote for a break; it starts when `breakPercent` of the players agree. The host can always call one.
  breakVotes: z.boolean(), breakPercent: z.number().int().min(10).max(100),
  // `sideGames`: games on the phones while waiting (challenges between players). `chips`: the games played with chips
  // (slot machine, blackjack, packs) and stakes in challenges; only with `sideGames` on.
  sideGames: z.boolean(), chips: z.boolean(),
  // `openInvites`: challenges a player may have waiting for an answer at once (1 to 10; standard 3).
  openInvites: z.number().int().min(1).max(MAX_OPEN_INVITES),
  // `confirmLooks`: players confirm a new look before it is used (off: used as soon as it is chosen).
  confirmLooks: z.boolean(),
  // `captainsHint`: in a captains' round the shared screen says only captains answer (off: the host tells the room).
  captainsHint: z.boolean(),
  // `codeOnScreen`: the shared screen keeps the room code in a corner during the game (the lobby always shows it).
  codeOnScreen: z.boolean(),
  // `screenButtons`: the shared screen's Show the QR and Full screen buttons (owner, 16 Dec 2026: the host can hide them).
  screenButtons: z.boolean(),
  // `saveOnTap`: a tap on an answer saves it at once; the player can change it until the round closes (off: Save answer button).
  saveOnTap: z.boolean(),
  // `paperTone`: the game's Paper style light or dark, for this room only (the saved game does not change).
  paperTone: z.enum(PAPER_TONES),
  // `quickTimeSeconds`: what the host's quick time button adds to a round.
  quickTimeSeconds: z.number().int().min(5).max(600),
  // `getReadySeconds`: a countdown before every answer round ("Get ready", 0 = none).
  getReadySeconds: z.number().int().min(0).max(GET_READY_MAX),
  // `music`: the game's music plays (on the shared screen); `musicVolume`: how loud, 0 to 100.
  music: z.boolean(), musicVolume: z.number().int().min(0).max(100), lobbyMusicAutoplay: z.boolean(),
  // `entranceVolume`: how loud a round graphic's entrance plays on the shared screen, 0 (muted) to 100 (owner, 16 Dec 2026).
  entranceVolume: z.number().int().min(0).max(100),
  musicMix: RoomMusicMixSchema, sceneMix: RoomSceneMixSchema, musicTransport: RoomMusicTransportSchema, revealSound: RevealSoundSchema, eventCues: EventCueSettingsSchema,
  // `signup`: a guest may make their own account while joining (and sees their personal key once).
  signup: z.boolean(),
  // `testBench`: phones on the test bench (several players in one browser) may join this room.
  testBench: z.boolean(),
  autoRevealSeconds: AutoRevealSecondsSchema.nullable(),
  keepOpen: z.boolean(),
  // The end awards on the shared screen: `awardAuto` moves on by itself every `awardSeconds`; `awardStep` the award the host chose.
  awardAuto: z.boolean(), awardSeconds: AwardSecondsSchema, awardStep: AwardStepSchema,
  // `scoresShown`: the host shows the scores on the shared screen and phones now, between rounds (Next takes them away).
  scoresShown: z.boolean(),
  reactionLimit: z.number().int().min(0).max(30), reactionChoices: z.array(z.number().int().min(0).max(REACTIONS.length - 1)).min(1).max(REACTIONS.length).refine(list => new Set(list).size === list.length, 'Each reaction once') }).partial().strict()
  .refine(settings => Object.keys(settings).length > 0, 'Change at least one setting');
/** A reaction: one of REACTIONS by its position, or after them one of the game's own (REACTIONS.length + its position). */
export const ReactionSchema = z.object({ reaction: z.number().int().min(0).max(REACTIONS.length + MAX_OWN_REACTIONS - 1) }).strict();
/**
 * The host's own words for this room: Galgje words and Undercover word pairs. The next Galgje or Undercover
 * round that starts uses them instead of its scene's words (empty: the scene's). Only the host ever sees them.
 */
export const RoomWordsSchema = z.object({ words: z.array(HangmanWordSchema).max(200), pairs: z.array(UndercoverPairSchema).max(100),
  // Draw together: the host's own drawing ideas (they go before the game's), and whether ready-made ones fill up.
  ideas: z.array(DrawIdeaSchema).max(200).optional(), fillIdeas: z.boolean().optional() }).strict();
export type RoomWords = z.output<typeof RoomWordsSchema>;
export type WordGame = 'hangman' | 'undercover' | 'draw-together';
export type RoomSnapshot = z.infer<typeof RoomSnapshotSchema>;
import { MediaKindSchema } from './game.js';
import { GameSummarySchema } from './authoring.js';
export const UploadedAssetSchema = z.object({ assetId: GameIdSchema, mediaKind: MediaKindSchema }).strict();
// `revision: true` asks the room's latest announced revision back, so a screen reads the room only when it is behind.
// Asked for, not always sent: a page from before it parses the reply strictly.
export const HeartbeatSchema = z.object({ nonce: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), revision: z.literal(true).optional() }).strict();
export const HeartbeatReplySchema = z.object({ nonce: z.string(), serverTime: z.string().datetime(), revision: z.number().int().nonnegative().optional() }).strict();

// Browser hosting menu. Lists only titles and shape, never prompts or answers.
const HostRoleSchema = z.enum(['owner', 'editor']);
// `permissions`: the app permissions of the one signed in (all for the owner), so menus show what they may use.
// `simpleEditor`: the one signed in works in the Simple editor (set per person by the owner; never for the owner).
// name: the signed-in person's name, when known (the owner bar shows its initial).
export const HostAccessSchema = z.object({ role: HostRoleSchema.nullable(), localSignIn: z.boolean(), permissions: z.array(z.string()).optional(), simpleEditor: z.boolean().optional(), name: z.string().max(80).optional() }).strict();
export type HostAccess = z.infer<typeof HostAccessSchema>;
export const HostGameSchema = z.object({ key: z.string().regex(/^[a-z][a-z0-9-]{0,63}$/), title: z.string().min(1).max(160), description: z.string().max(240), stageCount: z.number().int().min(1), timed: z.boolean(), branches: z.boolean(),
  // For the menu: what is in the game, about how long it takes, and its colours (for the cover).
  features: z.array(z.enum(['quiz', 'order', 'writing', 'drawing', 'uploads', 'votes', 'minigames', 'challenges', 'teams', 'routes', 'duels'])), minutes: z.number().int().min(1),
  colors: z.object({ from: z.string(), to: z.string(), accent: z.string(), answers: z.array(z.string()).max(8).optional() }).strict(),
  // The owner's own version of this built-in game, if any: `inUse` once it is published (the menu and rooms then use it),
  // `unpublished` while its draft has changes that are not published yet.
  custom: z.object({ gameId: GameIdSchema, inUse: z.boolean(), unpublished: z.boolean() }).strict().nullable().optional() }).strict();
export const HostMenuSchema = z.object({
  games: z.array(HostGameSchema),
  // The owner's own games, with their draft and publishing state.
  myGames: z.array(GameSummarySchema),
  // The owner sees everything; an editor (a person allowed to edit games) gets no open rooms and cannot host.
  role: HostRoleSchema,
  // The app permissions of the one signed in (roles.ts); all of them for the owner.
  permissions: z.array(z.string().max(40)).max(40).optional(),
  // The signed-in person's name, when known (the owner bar shows its initial).
  name: z.string().max(80).optional(),
  rooms: z.array(z.object({ sessionId: GameIdSchema, roomCode: RoomCodeSchema, title: z.string().min(1).max(160), status: SessionViewSchema.shape.status, playerCount: z.number().int().min(0) }).strict()),
}).strict();
export type HostMenu = z.infer<typeof HostMenuSchema>;
// Open a room for a built-in game (`gameKey`) or for the latest published version of one of your games (`gameId`).
export const HostRoomSchema = z.object({ gameKey: HostGameSchema.shape.key.optional(), gameId: GameIdSchema.optional(), sessionId: GameIdSchema, commandId: GameIdSchema }).strict()
  .refine(input => (input.gameKey === undefined) !== (input.gameId === undefined), 'Choose a built-in game or one of your games');
/** Back to the lobby: the IDs of the fresh room (made by the host's browser, so a retry opens the same room). */
export const RestartRoomSchema = z.object({ sessionId: GameIdSchema, commandId: GameIdSchema }).strict();

// The public look of a room, for its join screen: title, texts and theme only.
export const RoomLookSchema = z.object({ title: z.string().min(1).max(160), presentation: z.object({ texts: z.record(z.string(), z.string()), translations: TranslatedTextsSchema.optional(), animations: z.record(z.string(), z.unknown()), themes: z.array(z.unknown()).max(2) }).strict(),
  // For the join screen: whether a guest may make an account here, and the people the host added who have no seat yet ("Are you one of these?").
  signup: z.boolean().optional(), expected: z.array(z.object({ id: GameIdSchema, name: z.string() }).strict()).max(100).optional(),
  // Shown before joining ("8 players in the lobby"): the players in the room now, and whether the game has started.
  players: z.number().int().min(0).optional(), started: z.boolean().optional() }).strict();
/** A guest makes their own account while joining (only when the room allows it). The key is shown once on the phone. */
export const SignupSchema = z.object({ roomCode: RoomCodeSchema, name: z.string().trim().min(1).max(40) }).strict();
/** A phone asks to sign in as one of the people the host added; the request ID is made by that phone and repeated while it waits. */
export const NamePickSchema = z.object({ roomCode: RoomCodeSchema, personId: GameIdSchema, requestId: GameIdSchema }).strict();
/** The host sets which people are expected in the room (replaces the list). */
export const ExpectedPeopleSchema = z.object({ personIds: z.array(GameIdSchema).max(100) }).strict();
