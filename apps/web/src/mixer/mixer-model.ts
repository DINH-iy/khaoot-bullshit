import { COUNTDOWN_SOUND_SECONDS, countdownTicks, musicMixDefaults, type EventCueChoice, type EventCueSettings, type MusicMix, type PublicMusic, type SceneMusic, type SceneSongClip, type SoundTrack } from '@party/contracts';

/**
 * The mixer's model (step 6.5): what a scene's music looks like as tracks on one timeline, and how an edit is written
 * back. The timeline counts seconds from the scene opening.
 */
export type MomentKey = 'scene' | 'question' | 'closed' | 'reveal';
export type Moments = Record<MomentKey, number> & { end: number; /** The scene has a timer (its last five seconds tick). */ timed?: boolean };
export const MOMENT_KEYS = ['scene', 'question', 'closed', 'reveal'] as const;
/** In the mixer the reveal comes this long after the answers close (in the room it is the host's moment). */
export const REVEAL_AFTER = 6;

/**
 * Where the scene's moments fall, from the scene's timer: the question starts after the get-ready countdown, the answers
 * close when the timer runs out (a scene without a timer: after 30 s), the reveal a few seconds later. The scene song
 * starts and ends at a moment (its timing), so in the room it follows the real moment, however long that takes.
 */
export function sceneMoments(countdownSeconds: number, timerSeconds: number | null | undefined): Moments {
  const question = Math.max(0, countdownSeconds);
  const closed = question + (timerSeconds ?? 30);
  const reveal = closed + REVEAL_AFTER;
  return { scene: 0, question, closed, reveal, end: reveal + 20, ...(timerSeconds ? { timed: true } : {}) };
}

/** The game's (or room's) moment sounds as they play: the older reveal setting still counts where the reveal has none. */
export function gameMomentCues(cues: EventCueSettings | undefined, revealSound: string | undefined): EventCueSettings {
  const reveal = cues?.reveal ?? (revealSound === 'percussion' || revealSound === 'off' ? revealSound : undefined);
  return { ...cues, ...(reveal ? { reveal } : {}) };
}
/** A moment sound on the mixer's timeline: where it falls, what plays, and whether it is the scene's own or the game's. */
export type MomentCue = { cue: 'open' | 'tick' | 'end' | 'reveal'; at: number; length: number; times: number[]; choice: EventCueChoice; own: boolean };
/**
 * The moment sounds as a track (owner, 14 Dec 2026): the scene's own choice, else the game's, at its moment — the scene
 * start, each of a timed round's last five seconds, the answers closing and the reveal. A silent moment has no clip; the
 * winner's sound plays at the game's end, not in a scene.
 */
export function momentCues(own: EventCueSettings | undefined, game: EventCueSettings | undefined, moments: Moments): MomentCue[] {
  const cues: MomentCue[] = [];
  const add = (cue: MomentCue['cue'], at: number, length: number, times: number[]) => {
    const mine = own?.[cue]; const isOwn = mine !== undefined && mine !== 'default';
    const choice = isOwn ? mine : game?.[cue] ?? 'default';
    if (choice === 'off' || (cue === 'open' && choice === 'default')) return;
    cues.push({ cue, at, length, times, choice, own: isOwn });
  };
  add('open', moments.scene, 2, [moments.scene]);
  if (moments.timed) {
    // A tick on each of the last five seconds, or the chosen sound once over the last three (countdownTicks).
    const mine = own?.tick; const choice = mine !== undefined && mine !== 'default' ? mine : game?.tick;
    if (countdownTicks(choice)) add('tick', moments.closed - 5, 5, [5, 4, 3, 2, 1].map(left => moments.closed - left));
    else add('tick', moments.closed - COUNTDOWN_SOUND_SECONDS, COUNTDOWN_SOUND_SECONDS, [moments.closed - COUNTDOWN_SOUND_SECONDS]);
  }
  add('end', moments.closed, 2, [moments.closed]);
  add('reveal', moments.reveal, 2, [moments.reveal]);
  return cues;
}

type Timing = { start: 'scene' | 'question' | 'reveal'; end: 'closed' | 'reveal' | 'next' };
export const startOf = (moments: Moments, timing: Timing | undefined) => moments[timing?.start ?? 'scene'];
export const endOf = (moments: Moments, timing: Timing | undefined) => !timing || timing.end === 'next' ? Infinity : moments[timing.end];
/** The start moment nearest to a time (the scene song snaps to it when moved). */
export function nearestStart(moments: Moments, time: number): Timing['start'] {
  return (['scene', 'question', 'reveal'] as const).reduce((best, key) => Math.abs(moments[key] - time) < Math.abs(moments[best] - time) ? key : best, 'scene');
}
export function timingFrom(start: Timing['start'], end: Timing['end'] | undefined): Timing {
  return { start, end: start === 'reveal' ? 'next' : end ?? 'next' };
}

export type SceneEntry = { id: string; kind: 'audio'; clip?: SceneSongClip | undefined; gapBefore?: number | undefined; timelineStart?: number | undefined; lane?: number | undefined; folder?: string | undefined };
type PlayMusic = Extract<SceneMusic, { mode: 'play' }>;

/** The scene song as clips: its sequence, or the one song with its excerpt. */
export function sceneEntries(music: SceneMusic): SceneEntry[] {
  if (music.mode !== 'play') return [];
  return music.sequence?.length ? music.sequence : [{ id: music.track.id, kind: 'audio', ...(music.clip ? { clip: music.clip } : {}), ...(music.folder ? { folder: music.folder } : {}) }];
}
const clean = <T extends object>(value: T): T => Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
/** Writes the scene song's clips back: one clip is the song with its excerpt, more are a sequence; none leaves the playlist on. */
export function withSceneEntries(music: PlayMusic, entries: readonly SceneEntry[]): SceneMusic {
  const { sequence: _sequence, clip: _clip, track: _track, timing: _timing, crossfade: _crossfade, folder: _folder, ...rest } = music;
  const [first] = entries;
  if (!first) return clean({ mode: 'keep', mix: music.mix, sounds: music.sounds });
  const base = { ...rest, track: { id: first.id, kind: 'audio' as const }, timing: music.timing, crossfade: music.crossfade };
  // One clip: the song with its excerpt (and its set); more: a sequence, each clip with its own set.
  if (entries.length === 1) return clean({ ...base, clip: first.clip, folder: first.folder });
  return clean({ ...base, sequence: entries.map(entry => clean({ ...entry })) as PlayMusic['sequence'] });
}

/** The levels of the scene: the playlist under it and the scene song (silence has the playlist muted). */
export function mixOf(music: SceneMusic): MusicMix {
  return music.mode === 'stop' ? { background: 0, scene: 100, backgroundMuted: true } : music.mix ?? musicMixDefaults(music.mode);
}
/** A new mix; silence that gets a mix becomes a quieter playlist (still muted until the host unmutes it). */
export function withMix(music: SceneMusic, mix: MusicMix): SceneMusic {
  const next = clean({ ...mix });
  if (music.mode === 'stop') return clean({ mode: 'quiet' as const, mix: next, sounds: music.sounds, cues: music.cues });
  return { ...music, mix: next };
}
export const soundsOf = (music: SceneMusic): SoundTrack[] => music.sounds ?? [];
/** The scene's own moment sounds (a moment left out follows the game's). */
export function withCues(music: SceneMusic, cues: EventCueSettings | undefined): SceneMusic {
  const { cues: _cues, ...rest } = music;
  const kept = Object.fromEntries(Object.entries(cues ?? {}).filter(([, choice]) => choice !== undefined && choice !== 'default'));
  return (Object.keys(kept).length ? { ...rest, cues: kept } : rest) as SceneMusic;
}
export function withSounds(music: SceneMusic, sounds: readonly SoundTrack[]): SceneMusic {
  const { sounds: _sounds, ...rest } = music;
  return (sounds.length ? { ...rest, sounds: [...sounds] } : rest) as SceneMusic;
}

const ref = (item: { id: string }) => ({ id: item.id, kind: 'audio' as const });
/** The scene's music as the room plays it (the host's mixer starts from it): the same shape as the game saves. */
export function sceneMusicFromPublic(scene: PublicMusic['scene']): SceneMusic {
  const sounds = scene.sounds?.length ? scene.sounds.map(track => clean({ name: track.name, volume: track.volume, muted: track.muted,
    clips: track.clips.map(clip => clean({ ...ref(clip), at: clip.at, clip: clip.clip, folder: clip.folder })) })) : undefined;
  if (scene.mode === 'play' && scene.track) return clean({ mode: 'play' as const, track: ref(scene.track), mix: scene.mix, timing: scene.timing,
    sequence: scene.sequence?.length ? scene.sequence.map(entry => clean({ ...ref(entry), timelineStart: entry.timelineStart, lane: entry.lane, gapBefore: entry.gapBefore, clip: entry.clip, folder: entry.folder })) : undefined,
    clip: scene.clip, crossfade: scene.crossfade, folder: scene.folder, sounds, cues: scene.cues }) as SceneMusic;
  if (scene.mode === 'stop') return clean({ mode: 'stop' as const, sounds, cues: scene.cues });
  return clean({ mode: scene.mode === 'play' ? 'keep' as const : scene.mode, mix: scene.mix, sounds, cues: scene.cues });
}

type Point = NonNullable<SceneSongClip['envelope']>[number];
const round = (n: number) => Math.round(n * 100) / 100;
/** A volume point at `time` (between `start` and `end`), at the line's level there; a line starts flat at full volume. */
export function addPoint(points: readonly Point[] | undefined, time: number, start: number, end: number, gain: number): Point[] {
  const base = points?.length ? [...points] : [{ time: round(start), gain: 1 }, { time: round(end), gain: 1 }];
  const at = round(Math.max(start, Math.min(end, time)));
  if (base.some(point => Math.abs(point.time - at) < .01)) return base;
  return [...base, { time: at, gain: round(gain) }].sort((a, b) => a.time - b.time);
}
export function removePoint(points: readonly Point[], index: number): Point[] | undefined {
  const next = points.filter((_, i) => i !== index);
  return next.length ? next : undefined;
}
/** Moves one point, kept between its neighbours so the line stays in time order. */
export function movePoint(points: readonly Point[], index: number, time: number, gain: number, start: number, end: number): Point[] {
  const before = points[index - 1]?.time ?? start - .01; const after = points[index + 1]?.time ?? end + .01;
  return points.map((point, i) => i === index ? { ...point, time: round(Math.max(before + .01, Math.min(after - .01, time))), gain: round(Math.max(0, Math.min(1, gain))) } : point);
}

/**
 * A fade drawn with volume points (owner, 15 Dec 2026: right-click a clip to fade it): from silence up to the line's level
 * over `length` seconds at the clip's start (`in`) or down to silence at its end (`out`); points inside the fade go.
 */
export function withFade(points: readonly Point[] | undefined, side: 'in' | 'out', length: number, start: number, end: number): Point[] {
  const span = Math.min(length, (end - start) / 2);
  const base = points?.length ? [...points] : [{ time: round(start), gain: 1 }, { time: round(end), gain: 1 }];
  if (side === 'in') {
    const edge = start + span; const level = gainAt(base, edge);
    return [{ time: round(start), gain: 0 }, { time: round(edge), gain: round(level) }, ...base.filter(point => point.time > edge + .01)];
  }
  const edge = end - span; const level = gainAt(base, edge);
  return [...base.filter(point => point.time < edge - .01), { time: round(edge), gain: round(level) }, { time: round(end), gain: 0 }];
}
/** The line's level at a time (straight between points, flat past the ends). */
function gainAt(points: readonly Point[], time: number) {
  const after = points.findIndex(point => point.time >= time);
  if (after <= 0) return points[after === 0 ? 0 : points.length - 1]?.gain ?? 1;
  const a = points[after - 1]!; const b = points[after]!;
  return a.gain + (b.gain - a.gain) * ((time - a.time) / Math.max(.001, b.time - a.time));
}

/** Splits a clip at a place in its source file into two clips of the same file. */
export function splitClip<T extends { clip?: SceneSongClip | undefined }>(item: T, at: number, start: number, end: number): [T, T] | null {
  if (at - start < .1 || end - at < .1) return null;
  const envelope = item.clip?.envelope;
  const left = envelope?.filter(point => point.time <= at); const right = envelope?.filter(point => point.time >= at);
  const { envelope: _envelope, ...clip } = item.clip ?? { start };
  return [
    { ...item, clip: clean({ ...clip, start, end: at, fadeOut: 0, loop: undefined, envelope: left?.length ? left : undefined }) },
    { ...item, clip: clean({ ...clip, start: at, end, fadeIn: 0, envelope: right?.length ? right : undefined }) },
  ];
}
