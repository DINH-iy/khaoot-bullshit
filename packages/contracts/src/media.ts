import { z } from 'zod';
import { BUILTIN_SOUNDS, LibrarySoundSchema } from './party-extras.js';

/**
 * Pictures, videos and songs authors put in their games (the media library): uploaded once by the
 * owner or an editor, then used by any scene. A scene shows one of them with its question or text.
 * Pictures show on the shared screen and the phones; videos and songs play on the shared screen only
 * (on the host's screen when no shared screen is connected), so one room never plays sound twice.
 */
export const SCENE_MEDIA_KINDS = ['image', 'video', 'audio'] as const;
export const SceneMediaKindSchema = z.enum(SCENE_MEDIA_KINDS);
export type SceneMediaKind = z.infer<typeof SceneMediaKindSchema>;
/** A scene's media in a game definition: which library item, and what it is. */
export const CROP_RATIOS = { square: 1, landscape: 16 / 9, portrait: 3 / 4 } as const;
export const MediaCropSchema = z.object({
  ratio: z.enum(['square', 'landscape', 'portrait']),
  x: z.number().int().min(0).max(100), y: z.number().int().min(0).max(100),
}).strict();
export const MediaTrimSchema = z.object({
  startSeconds: z.number().min(0).max(86_400),
  endSeconds: z.number().positive().max(86_400).optional(),
}).strict().refine(trim => trim.endSeconds === undefined || trim.endSeconds > trim.startSeconds);
// `alt`: what a picture shows, for screen readers (else "Picture for <scene>"). `caption`: a line shown under the media on every screen.
export const SceneMediaSchema = z.object({
  id: z.uuid(), kind: SceneMediaKindSchema, crop: MediaCropSchema.optional(), trim: MediaTrimSchema.optional(), waveform: z.boolean().optional(),
  alt: z.string().trim().min(1).max(200).optional(), caption: z.string().trim().min(1).max(200).optional(),
  // A picture that starts zoomed in and zooms out over the round's time (board MTv_zoom); phones get it only at the reveal.
  zoomOut: z.boolean().optional(),
}).strict();
/** How far a zoom-out picture is zoomed in when the round starts. */
export const ZOOM_OUT_START = 4;
export type SceneMedia = z.infer<typeof SceneMediaSchema>;

export const MEDIA_POSITIONS = ['below', 'above', 'left', 'right'] as const;
export const MEDIA_SIZES = ['compact', 'standard', 'wide'] as const;
export const MediaLayoutSchema = z.object({
  position: z.enum(MEDIA_POSITIONS),
  size: z.enum(MEDIA_SIZES),
  imageWidth: z.number().int().min(10).max(80).optional(),
  imageRotation: z.number().int().min(-180).max(180).optional(),
}).strict();
export type MediaLayout = z.infer<typeof MediaLayoutSchema>;
export const DEFAULT_MEDIA_LAYOUT: MediaLayout = { position: 'below', size: 'standard' };

const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;
const VIDEO_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);
const clipTime = z.number().int().min(0).max(86_400);
export const YouTubeClipSchema = z.object({
  videoId: z.string().regex(VIDEO_ID), startSeconds: clipTime.optional(), endSeconds: clipTime.optional(),
}).strict().refine(clip => clip.endSeconds === undefined || clip.endSeconds > (clip.startSeconds ?? 0), {
  path: ['endSeconds'], message: 'The end time must be after the start time.',
});
export type YouTubeClip = z.infer<typeof YouTubeClipSchema>;

export function youtubeVideoId(value: string): string | null {
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  let id: string | null = null;
  if (url.hostname === 'youtu.be') id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  if (VIDEO_HOSTS.has(url.hostname)) {
    id = url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

export function youtubeWatchUrl(videoId: string, startSeconds?: number): string {
  const params = new URLSearchParams({ v: videoId });
  if (startSeconds) params.set('t', String(startSeconds));
  return `https://www.youtube.com/watch?${params}`;
}
/** The same in a room: where the screens fetch it. */
// A library file, or a player's photo from the lobby in a map scene (a room file, page 42).
// A Google street's still is the run's own picture (/api/geo/street/<run>/0), fetched live, never kept in the library.
// A quiz board's question is addressed by its round: /api/rooms/<room>/board/<run>/<which question>.
export const PublicSceneMediaSchema = SceneMediaSchema.extend({ url: z.string().regex(/^\/api\/((media|rooms\/[0-9a-f-]{36}\/assets)\/[0-9a-f-]{36}|geo\/street\/[0-9a-f-]{36}\/[0-3]|rooms\/[0-9a-f-]{36}\/board\/[0-9a-f-]{36}\/\d{1,6})$/) });
export type PublicSceneMedia = z.infer<typeof PublicSceneMediaSchema>;
export const sceneMediaUrl = (id: string) => `/api/media/${id}`;
/** One library file a game uses, for the host's screen and the shared screen to load ahead (the room's `gameMedia`). */
export const GameMediaFileSchema = z.object({ url: z.string().regex(/^\/api\/media\/[0-9a-f-]{36}$/), kind: z.enum(['image', 'audio', 'video']), bytes: z.number().int().min(0) }).strict();
export type GameMediaFile = z.infer<typeof GameMediaFileSchema>;
/** How far the shared screen is with loading the game's files (the host's lobby shows it); a signal only, nothing waits for it. */
export const MediaReadySchema = z.object({ done: z.number().int().min(0).max(600), total: z.number().int().min(0).max(600), failed: z.number().int().min(0).max(600) }).strict();
export type MediaReady = z.infer<typeof MediaReadySchema>;

/** Upload limits per kind, and for the whole library (the Pi's disk). Regular uploads are served as uploaded. */
export const LIBRARY_LIMITS = { image: 10 * 1024 * 1024, video: 80 * 1024 * 1024, audio: 25 * 1024 * 1024, sheet: 2 * 1024 * 1024, total: 4 * 1024 * 1024 * 1024 } as const;
/**
 * What the library holds besides scene media: spreadsheets (`sheet`), the answers given before a game (Who wrote this?)
 * as the host uploaded them, and each Who wrote this? round's results. A sheet is never a scene's media.
 */
export const LibraryKindSchema = z.enum([...SCENE_MEDIA_KINDS, 'sheet']);
export type LibraryKind = z.infer<typeof LibraryKindSchema>;
export const SHEET_TYPES = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv' } as const;
export const LIBRARY_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav,audio/x-wav,audio/flac,.mp3,.m4a,.ogg,.wav,.flac';
export const LIBRARY_FOLDER_MAX = 60; export const LIBRARY_TAG_MAX = 30; export const LIBRARY_TAGS_MAX = 12;
/** A folder name as kept: trimmed, inner spaces single. */
export const cleanFolder = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, LIBRARY_FOLDER_MAX);
export const LibraryItemSchema = z.object({
  // `answers`: a sheet of answers given before the game, with how many (a results sheet has none).
  id: z.uuid(), kind: LibraryKindSchema, answers: z.number().int().min(0).optional(), name: z.string().max(120), credit: z.string().max(300).nullable(), contentType: z.string(), byteSize: z.number().int().min(0), createdAt: z.string(),
  // The library's own order (owner, 14 Dec 2026): one folder per file (null: none) and any number of tags.
  folder: z.string().max(LIBRARY_FOLDER_MAX).nullable().optional(), tags: z.array(z.string().max(LIBRARY_TAG_MAX)).max(LIBRARY_TAGS_MAX).optional(),
}).strict();
/** Renaming a library file, setting its credit (composer and licence; empty: none), its folder (empty: none) or its tags. */
export const UpdateLibraryItemSchema = z.object({ name: z.string().trim().min(1).max(120).optional(), credit: z.string().trim().max(300).optional(),
  folder: z.string().trim().max(LIBRARY_FOLDER_MAX).optional(), tags: z.array(z.string().trim().min(1).max(LIBRARY_TAG_MAX)).max(LIBRARY_TAGS_MAX).optional() }).strict()
  .refine(value => value.name !== undefined || value.credit !== undefined || value.folder !== undefined || value.tags !== undefined, 'Nothing to change');
export type LibraryItem = z.infer<typeof LibraryItemSchema>;
/** A game that uses library files (its draft or its latest published version), for grouping the library by game. */
export const LibraryGameSchema = z.object({ id: z.uuid(), title: z.string().max(160), archived: z.boolean() }).strict();
export type LibraryGame = z.infer<typeof LibraryGameSchema>;
/** The library as listed: each file with the games that use it (gameIds into games; empty: no game uses it). */
export const ListedLibraryItemSchema = LibraryItemSchema.extend({ gameIds: z.array(z.uuid()) });
export type ListedLibraryItem = z.infer<typeof ListedLibraryItemSchema>;
export const MediaLibrarySchema = z.object({ items: z.array(ListedLibraryItemSchema), games: z.array(LibraryGameSchema), usedBytes: z.number().int().min(0), limitBytes: z.number().int().min(0) }).strict();
export type MediaLibrary = z.infer<typeof MediaLibrarySchema>;

export const MAX_AUDIO_CLIP_SECONDS = 20 * 60;
export const ImportYouTubeAudioSchema = z.object({
  url: z.string().trim().min(1).max(2048),
  name: z.string().trim().min(1).max(120),
  permission: z.literal(true).optional(), // Accepted for editors that still have the previous build open.
}).strict();
/** The bit rate of a saved song: standard as before, or higher for music that needs it. */
export const AUDIO_QUALITIES = { standard: 128, high: 192, best: 256 } as const;
export type AudioQuality = keyof typeof AUDIO_QUALITIES;
/**
 * A new song cut from one in the library. Optional fades are baked into the new file (board SceneMediaTrim); without
 * them, and without a quality, the cut is made exactly as before.
 */
export const TrimAudioSchema = z.object({
  start: z.number().min(0).max(24 * 60 * 60),
  end: z.number().positive().max(24 * 60 * 60),
  name: z.string().trim().min(1).max(120),
  fadeIn: z.number().min(0).max(30).optional(),
  fadeOut: z.number().min(0).max(30).optional(),
  quality: z.enum(Object.keys(AUDIO_QUALITIES) as [AudioQuality, ...AudioQuality[]]).optional(),
}).strict().refine(({ start, end }) => {
  const lengthMs = Math.round(end * 1000) - Math.round(start * 1000);
  return lengthMs >= 100 && lengthMs <= MAX_AUDIO_CLIP_SECONDS * 1000;
}).refine(({ start, end, fadeIn = 0, fadeOut = 0 }) => fadeIn + fadeOut <= end - start + 1e-9, 'The fades are longer than the clip');

/**
 * Music (songs from the media library). A game's background playlist plays from the lobby on, one song after the
 * other and round again. A scene can keep it, play its own song (on repeat) instead, play it quieter, or be silent.
 * Like scene media it plays on the shared screen only (or the host's screen without one); a question's own video or
 * song makes the music quieter while that scene is on. The host can switch music off and set its volume in the room.
 */
const AudioRefSchema = z.object({ id: z.uuid(), kind: z.literal('audio') }).strict();
/**
 * A moment sound (the round sounds): the standard one, none, a built-in, a library sound (a part of it, up to
 * EVENT_CUE_MAX_SECONDS), or one at random from a library folder each time (a set, owner 14 Dec 2026).
 */
export const EVENT_CUE_MAX_SECONDS = 12;
export const FolderSoundSchema = z.object({ kind: z.literal('folder'), folder: z.string().trim().min(1).max(LIBRARY_FOLDER_MAX) }).strict();
export const EventCueChoiceSchema = z.union([z.enum(['default', 'off', 'percussion', ...BUILTIN_SOUNDS]),
  LibrarySoundSchema.extend({ start: z.number().min(0).max(86400).optional(), length: z.number().min(0.1).max(EVENT_CUE_MAX_SECONDS).optional() }), FolderSoundSchema]);
export type EventCueChoice = z.infer<typeof EventCueChoiceSchema>;
/**
 * The countdown at the end of a timed round (owner, 15 Dec 2026): the standard tick and percussion tick on each of the
 * last five seconds; any other sound (a built-in, a library sound, a folder) plays once over the last
 * COUNTDOWN_SOUND_SECONDS, cut off when the time is up.
 */
export const COUNTDOWN_SOUND_SECONDS = 3;
export const countdownTicks = (choice: EventCueChoice | undefined) => choice === undefined || choice === 'default' || choice === 'percussion';
/**
 * The moments: `open` the scene starts, `tick` each of a round's last five seconds, `end` the answers close, `reveal`,
 * `winner` the game ends, `scores` before a scoreboard shows (a Scoreboard scene or the Scoreboard step after a reveal;
 * silent unless chosen, and the scoreboard waits for it, owner 15 Dec 2026), `finale` before the end screen shows (silent
 * unless chosen; the end screen waits for it and `winner` plays as it shows, owner 15 Dec 2026).
 */
export const EVENT_CUE_MOMENTS = ['open', 'tick', 'end', 'reveal', 'winner', 'scores', 'finale', 'wheelClick', 'wheelWin'] as const;
export const EventCueSettingsSchema = z.object({
  open: EventCueChoiceSchema.optional(), tick: EventCueChoiceSchema.optional(), end: EventCueChoiceSchema.optional(),
  reveal: EventCueChoiceSchema.optional(), winner: EventCueChoiceSchema.optional(), scores: EventCueChoiceSchema.optional(),
  finale: EventCueChoiceSchema.optional(), wheelClick: EventCueChoiceSchema.optional(), wheelWin: EventCueChoiceSchema.optional(),
}).strict();
export type EventCueSettings = z.infer<typeof EventCueSettingsSchema>;
export const SCENE_MUSIC_MODES = ['keep', 'play', 'quiet', 'stop'] as const;
// The mixer (step 6.5): a muted track stays silent in the room; the background's volume points run over the scene's seconds
// (from the scene opening) and multiply its level.
const volumeEnvelopeOf = () => z.array(z.object({
  time: z.number().min(0).max(86400), gain: z.number().min(0).max(1), curve: z.number().min(-100).max(100).optional(),
}).strict()).min(1).max(128).refine(points => points.every((point, i) => !i || point.time > points[i-1]!.time), 'Volume points must be in time order');
export const MusicMixSchema = z.object({ background: z.number().int().min(0).max(100), scene: z.number().int().min(0).max(100),
  backgroundMuted: z.literal(true).optional(), sceneMuted: z.literal(true).optional(), backgroundEnvelope: volumeEnvelopeOf().optional() }).strict();
export type MusicMix = z.infer<typeof MusicMixSchema>;
export const MusicStartSchema = z.enum(['scene', 'question', 'reveal']);
export const MusicEndSchema = z.enum(['closed', 'reveal', 'next']);
export const MusicTimingSchema = z.object({ start: MusicStartSchema, end: MusicEndSchema }).strict()
  .refine(({ start, end }) => start !== 'reveal' || end === 'next', 'A song that starts at the reveal must end on the next scene');
const volumeEnvelope = volumeEnvelopeOf();
export const SceneSongClipSchema = z.object({
  start: z.number().min(0).max(86400), end: z.number().positive().max(86400).optional(),
  fadeIn: z.number().min(0).max(120).optional(), fadeOut: z.number().min(0).max(120).optional(), loop: z.boolean().optional(),
  envelope: volumeEnvelope.optional(),
  fadeInCurve: z.number().int().min(-100).max(100).optional(), fadeOutCurve: z.number().int().min(-100).max(100).optional(),
}).strict().refine(({ start, end }) => end === undefined || Math.round(end * 1000) - Math.round(start * 1000) >= 100, 'Choose at least 0.1 seconds');
export type SceneSongClip = z.infer<typeof SceneSongClipSchema>;
// `shuffle`: songs in a random order (new for each room); `fade`: songs fade in and out, and quieter or louder glides.
const gapBefore = z.number().min(-120).max(3600).optional();
const placement = { timelineStart: z.number().min(0).max(86400).optional(), lane: z.number().int().min(0).max(29).optional() };
// A sound set (owner, 14 Dec 2026: “wherever a song or sound is picked”): one at random from this library folder; the id is
// the one the editor shows and mixes, the room plays the pick (the same on every screen).
const setFolder = { folder: z.string().trim().min(1).max(LIBRARY_FOLDER_MAX).optional() };
const SequenceTrackSchema = AudioRefSchema.extend({ ...placement, gapBefore, clip: SceneSongClipSchema.optional(), ...setFolder });
export const GameMusicSchema = z.object({ tracks: z.array(SequenceTrackSchema).min(1).max(30),
  shuffle: z.boolean().optional(), fade: z.boolean().optional() }).strict();
export type GameMusic = z.infer<typeof GameMusicSchema>;
/**
 * Sound tracks (the mixer, step 6.5): sounds from the library an author places on the scene's timeline, each track with
 * its own volume. A clip plays `at` seconds after the scene opens, over the music, once.
 */
export const SOUND_TRACKS_MAX = 6;
export const SOUND_CLIPS_MAX = 12;
const SoundClipSchema = AudioRefSchema.extend({ at: z.number().min(0).max(3600), clip: SceneSongClipSchema.optional(), ...setFolder }).strict();
export const SoundTrackSchema = z.object({ name: z.string().trim().min(1).max(40), volume: z.number().int().min(0).max(100), muted: z.literal(true).optional(),
  clips: z.array(SoundClipSchema).min(1).max(SOUND_CLIPS_MAX) }).strict();
export type SoundTrack = z.infer<typeof SoundTrackSchema>;
// `cues`: this scene's own moment sounds, over the game's (Game settings → Music & sounds); a moment set to 'default' follows the game.
const sounds = { sounds: z.array(SoundTrackSchema).min(1).max(SOUND_TRACKS_MAX).optional(), cues: EventCueSettingsSchema.optional() };
export function musicMixDefaults(mode: typeof SCENE_MUSIC_MODES[number]): MusicMix {
  return { background: mode === 'keep' ? 100 : mode === 'quiet' ? 30 : 0, scene: 100 };
}
export const SceneMusicSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('keep'), mix: MusicMixSchema.optional(), ...sounds }).strict(),
  z.object({ mode: z.literal('play'), track: AudioRefSchema,
    // A song at random from this library folder each time the scene runs; `track` is the one the editor shows and mixes.
    folder: z.string().trim().min(1).max(LIBRARY_FOLDER_MAX).optional(), mix: MusicMixSchema.optional(), timing: MusicTimingSchema.optional(), sequence: z.array(SequenceTrackSchema).min(1).max(30).optional(), clip: SceneSongClipSchema.optional(), crossfade: z.boolean().optional(), ...sounds }).strict(),
  z.object({ mode: z.literal('quiet'), mix: MusicMixSchema.optional(), ...sounds }).strict(),
  z.object({ mode: z.literal('stop'), ...sounds }).strict(),
]);
export type SceneMusic = z.infer<typeof SceneMusicSchema>;
// `title` and `credit` show on the shared screen when the song starts (a CC BY song must be credited).
const PublicAudioSchema = z.object({ id: z.uuid(), url: z.string().regex(/^\/api\/media\/[0-9a-f-]{36}$/), title: z.string().max(120), credit: z.string().max(300).nullable() }).strict();
/** What the room's music player needs: the playlist, and what the current scene does with it. */
export const PublicMusicSchema = z.object({
  playlist: z.array(PublicAudioSchema.extend({ ...placement, gapBefore, clip: SceneSongClipSchema.optional(), ...setFolder })),
  scene: z.object({ mode: z.enum(SCENE_MUSIC_MODES), track: PublicAudioSchema.nullable(), mix: MusicMixSchema.optional(),
    sounds: z.array(SoundTrackSchema.extend({ clips: z.array(PublicAudioSchema.extend({ at: z.number().min(0).max(3600), clip: SceneSongClipSchema.optional(), ...setFolder })).min(1).max(SOUND_CLIPS_MAX) })).max(SOUND_TRACKS_MAX).optional(),
    // The host changed this scene's mix in this room (the mixer): what plays is the room's, not the game's.
    roomMix: z.literal(true).optional(), cues: EventCueSettingsSchema.optional(), timing: MusicTimingSchema.optional(), sequence: z.array(PublicAudioSchema.extend({ ...placement, gapBefore, clip: SceneSongClipSchema.optional(), ...setFolder })).max(30).optional(), clip: SceneSongClipSchema.optional(), crossfade: z.boolean().optional(),
    // The scene song's set (the room's mixer keeps it).
    folder: z.string().max(LIBRARY_FOLDER_MAX).optional() }).strict(),
  // The scene has its own video or song: the music plays quieter under it.
  duck: z.boolean(),
  // The songs of each library folder a moment sound picks from (the game's and this scene's), for the screen to draw one.
  folders: z.record(z.string().max(LIBRARY_FOLDER_MAX), z.array(PublicAudioSchema).max(200)).optional(),
  shuffle: z.boolean().optional(), fade: z.boolean().optional(),
}).strict();
export type PublicMusic = z.infer<typeof PublicMusicSchema>;
export const MUSIC_VOLUME_DEFAULT = 60;

/**
 * The standard songs: free music the owner chose, put in the library by `npm run music:defaults` (downloaded from
 * the source, checked against `sha256`, never kept in the repository). Fixed ids, so the editor can offer them as
 * the standard playlist. CC BY songs carry their credit, shown whenever they play.
 */
export interface DefaultSong { id: string; title: string; credit: string | null; url: string; sha256: string; byteSize: number; zipEntry?: string; use: 'playlist' | 'scene' }
const MACLEOD = (title: string) => `“${title}” Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0)`;
const INCOMPETECH = (title: string) => `https://incompetech.com/music/royalty-free/mp3-royaltyfree/${encodeURIComponent(title)}.mp3`;
export const DEFAULT_SONGS: readonly DefaultSong[] = [
  { id: '5e0c7c6a-0d3b-4a51-9f61-6b1d0c1a0001', title: 'Hotrock', credit: MACLEOD('Hotrock'), url: INCOMPETECH('Hotrock'), sha256: '6cf9c8ae5270aab7793981d9dd834e18388cd3651cc0767aa7f63363d1641325', byteSize: 8329702, use: 'playlist' },
  { id: '5e0c7c6a-0d3b-4a51-9f61-6b1d0c1a0002', title: 'At Launch', credit: MACLEOD('At Launch'), url: INCOMPETECH('At Launch'), sha256: '52215f8ad85bfbced05752052adadd58bffa5caef16696f6cea4d9d49a647a8e', byteSize: 7533048, use: 'playlist' },
  { id: '5e0c7c6a-0d3b-4a51-9f61-6b1d0c1a0003', title: 'The Show Must Be Go', credit: MACLEOD('The Show Must Be Go'), url: INCOMPETECH('The Show Must Be Go'), sha256: '2c9d78a555ea3f897a1529c819da442a9ea479b29704a3e5b8ed4a3ee3245cc5', byteSize: 6916164, use: 'playlist' },
  // Public domain (CC0) by Gichco (“obscure music” on OpenGameArt); credit is optional, given anyway.
  { id: '5e0c7c6a-0d3b-4a51-9f61-6b1d0c1a0004', title: 'Loop 3', credit: 'Loop 3 by Gichco (opengameart.org), public domain (CC0)', url: 'https://opengameart.org/sites/default/files/loops_1.zip', sha256: '35031eaa66f48f5e63568a8d48e658697e197462d48d0945d80035c10f1cd88b', byteSize: 3656088, zipEntry: 'loop3.mp3', use: 'playlist' },
];

/**
 * The host plays, pauses, restarts or skips 10 seconds of the scene's video or song (or YouTube clip) on the shared
 * screen, tries a clip that would not play again, or skips it to show only the question. Relayed, never stored.
 */
export const MEDIA_CONTROLS = ['play', 'pause', 'restart', 'forward', 'retry', 'skip'] as const;
export const MediaControlSchema = z.object({ stageRunId: z.uuid(), action: z.enum(MEDIA_CONTROLS) }).strict();
export type MediaControl = z.infer<typeof MediaControlSchema>;

/** How the shared screen's clip is doing, for the host's clip controls (board MHost). Relayed to the host, never stored. */
export const MEDIA_STATES = ['loading', 'playing', 'paused', 'ended', 'failed', 'skipped'] as const;
export const MediaStatusSchema = z.object({ stageRunId: z.uuid(), state: z.enum(MEDIA_STATES),
  position: z.number().min(0).max(86400), duration: z.number().min(0).max(86400) }).strict();
export type MediaStatus = z.infer<typeof MediaStatusSchema>;
