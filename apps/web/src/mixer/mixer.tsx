import { GameCuesContext } from '../room-extras/audio-controls.js';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { musicMixDefaults, sceneMediaUrl, SOUND_CLIPS_MAX, SOUND_TRACKS_MAX, type EventCueChoice, type EventCueSettings, type MusicMix, type SceneMusic, type SceneSongClip, type SoundTrack } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Dropdown } from '../ui/dropdown.js';
import { Dialog } from '../ui/dialog.js';
import { usePhone } from '../ui/use-phone.js';
import { Icon } from '../presentation/icons.js';
import { AudioWaveform } from '../room/audio-waveform.js';
import { audioClipGain, audioClipRange, envelopeGain } from '../room/audio-clip.js';
import { sequenceLayout } from '../room/sequence-layout.js';
import { CueLibrary } from '../room-extras/cue-library.js';
import { ContextMenu, type MenuAction } from '../editor/controls/action-menu.js';
import { addPoint, withFade, endOf, mixOf, MOMENT_KEYS, movePoint, nearestStart, removePoint, sceneEntries, soundsOf, splitClip, startOf, timingFrom, withMix, withSceneEntries, withSounds,
  withCues, momentCues, type Moments, type SceneEntry } from './mixer-model.js';
import { playEventCue } from '../room-extras/sounds.js';
import { useMixerPreview, type PreviewItem } from './mixer-preview.js';
import { useSoundSets } from './library-folders.js';
import './mixer.css';

type Point = NonNullable<SceneSongClip['envelope']>[number];
type LaneKey = 'background' | 'scene' | number;
type Selection = { lane: LaneKey; clip: number };
/** A clip as drawn: where it sits on the timeline, which part of its file it plays, and its volume line. */
type ClipView = {
  lane: LaneKey; index: number; name: string; url: string | null; duration: number;
  /** The row inside its track (songs placed on another lane of the playlist or the scene song's sequence). */
  row: number;
  at: number; length: number; start: number; end: number;
  /** The volume line: its points and the span they are measured in (file seconds; the playlist: scene seconds). */
  points: Point[] | undefined; from: number; to: number;
  /** A sound set: the room plays one of this folder's at random (the clip's own song is the one shown and mixed). */
  folder?: string | undefined;
};
type Song = { id: string; url: string; title: string };

const stamp = (seconds: number) => { const value = Math.max(0, seconds); return `${Math.floor(value / 60)}:${(value % 60).toFixed(1).padStart(4, '0')}`; };
const shortStamp = (seconds: number) => { const value = Math.max(0, Math.round(seconds)); return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`; };
const round = (n: number, step = 10) => Math.round(n * step) / step;
/** Reads “1:02.5”, “62.5” or “-4” as seconds. */
function parseTime(text: string) {
  const match = /^\s*(-)?(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*s?\s*$/.exec(text);
  if (!match) return null;
  const seconds = Number(match[2] ?? 0) * 60 + Number(match[3]!.replace(',', '.'));
  return match[1] ? -seconds : seconds;
}
const laneId = (lane: LaneKey | 'moments') => String(lane);
const CUE_ICONS = { open: 'party-popper', tick: 'timer', end: 'flag', reveal: 'eye' } as const;
const TONES = ['blue', 'purple', 'amber', 'green', 'pink', 'teal', 'red', 'lime'] as const;
/** A file's name without its extension, as a clip shows it. */
const bare = (text: string) => text.replace(/\.[a-z0-9]{2,4}$/i, '');
const toneOf = (lane: LaneKey) => lane === 'background' ? TONES[0] : lane === 'scene' ? TONES[1] : TONES[2 + (lane % 6)]!;

/**
 * The one mixer (step 6.5, board page 16): the scene's tracks under each other — the game playlist, the scene song and
 * sound tracks — each with its volume, Mute (saved) and Solo (only for listening here); clips with volume points,
 * split, join and move; the scene's moments as markers; the round sounds in their own tab. It edits a copy of the
 * scene's music and hands it back on Apply (the room) or Done (the editor).
 */
export function Mixer({ title, sub, music: initial, playlist, playlistName, name, moments, footNote, footNoteShort, apply, onApply, onReset, onClose, sounds, gameCues, startTab = 'tracks', busy, error, variant = 'scene', entrance, wheel = false }: {
  /** `playlist`: the game playlist itself (Game settings → Music): its songs are the one track, without scene moments or sound tracks. */
  variant?: 'scene' | 'playlist';
  title?: string; sub: string; music: SceneMusic; playlist: readonly Song[]; playlistName?: string;
  name: (id: string) => string; moments: Moments; footNote: string; footNoteShort?: string; apply: 'apply' | 'done';
  onApply: (music: SceneMusic) => void; onReset: () => void; onClose: () => void;
  /** The Sounds tab: the moment sounds (absent: no tab). A function edits the scene's own, in the mixer's copy. */
  /** The game's (or the room's) moment sounds, which play where the scene has none of its own. */
  gameCues?: EventCueSettings | undefined;
  /** The tab it opens on. */
  startTab?: 'tracks' | 'sounds';
  /** A Round scene's entrance (its graphic's name, a song or sound effects, its length) and the mix it gives the scene
   *  while the scene has none of its own: the playlist dips under it (room/round-entrance-audio.ts). */
  entrance?: { name: string; kind: 'song' | 'effects'; seconds: number; mix: MusicMix } | undefined;
  /** A scene that spins a wheel: without a mix of its own the playlist plays quieter, as in the room (music-player.tsx). */
  wheel?: boolean;
  sounds?: ReactNode | ((cues: EventCueSettings | undefined, change: (cues: EventCueSettings) => void) => ReactNode); busy?: boolean; error?: string | undefined;
}) {
  const t = useTexts('mixer');
  const phone = usePhone();
  const [music, setMusic] = useState(initial);
  const [tab, setTab] = useState<'tracks' | 'sounds'>(sounds ? startTab : 'tracks');
  const [selected, setSelected] = useState<Selection | null>(initial.mode === 'play' ? { lane: 'scene', clip: 0 } : playlist.length ? { lane: 'background', clip: 0 } : null);
  const [point, setPoint] = useState<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoomValue] = useState(1);
  const setZoom = (next: number) => setZoomValue(Math.round(Math.max(1, Math.min(8, next)) * 100) / 100);
  // A clip's right-click menu (owner, 15 Dec 2026): fades and the clip's own actions.
  const [clipMenu, setClipMenu] = useState<{ view: ClipView; at: { x: number; y: number }; from: HTMLElement }>();
  const [solo, setSolo] = useState<ReadonlySet<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [loadFailed, setLoadFailed] = useState(false);
  const [drag, setDrag] = useState<{ lane: LaneKey; clip: number; shift: number; row: number } | null>(null);
  const [renaming, setRenaming] = useState<number | null>(null);
  /** Phone: the selected clip's other fields, behind More… (board MU_mixer). */
  const [more, setMore] = useState(false);
  const full = !phone || more;
  const [pointDrag, setPointDrag] = useState<{ index: number; time: number; gain: number } | null>(null);
  const sets = useSoundSets();
  const folders = Object.keys(sets).sort((a, b) => a.localeCompare(b));
  const soundName = useTexts('sounds'); const cueText = useTexts('audio-controls');

  // A Round scene without a mix of its own starts from the entrance's: the playlist's dip shows as its volume points.
  // A wheel scene without one starts from *Quieter*'s levels (owner, 17 Dec 2026).
  const mixFor = (value: SceneMusic) => entrance && value.mode === 'keep' && !value.mix ? entrance.mix
    : wheel && value.mode === 'keep' && !value.mix ? musicMixDefaults('quiet') : mixOf(value);
  const mix = mixFor(music);
  const entries = sceneEntries(music);
  const soundTracks = soundsOf(music);
  const timing = music.mode === 'play' ? music.timing : undefined;
  const songStart = startOf(moments, timing);
  const songEnd = endOf(moments, timing);
  const sceneLayout = sequenceLayout(entries, durations);
  const ids = [...new Set([...entries.map(entry => entry.id), ...soundTracks.flatMap(track => track.clips.map(clip => clip.id)), ...(playlist[0] ? [playlist[0].id] : [])])];

  // Every clip as drawn. Songs of the sequence keep their lane; one that would overlap another on it goes a row down.
  const rowOf: number[] = [];
  for (const [i, entry] of sceneLayout.entries.entries()) {
    let row = entries[i]!.lane ?? 0;
    // Songs that follow each other (a negative gap is a crossfade) stay on their row; only placed songs move down.
    while (rowOf.some((used, j) => used === row && (entries[i]!.timelineStart !== undefined || entries[j]!.timelineStart !== undefined) && entry.at < sceneLayout.entries[j]!.at + sceneLayout.entries[j]!.length - .0001 && entry.at + entry.length > sceneLayout.entries[j]!.at + .0001)) row++;
    rowOf.push(row);
  }
  const sceneRows = Math.max(0, ...rowOf) + 1;
  const sceneViews: ClipView[] = entries.map((entry, index) => {
    const layout = sceneLayout.entries[index]!;
    return { lane: 'scene', row: rowOf[index]!, index, name: bare(name(entry.id)), url: sceneMediaUrl(entry.id), duration: durations[entry.id] ?? 0,
      at: songStart + layout.at, length: layout.length, start: layout.range.start, end: layout.range.end,
      points: entry.clip?.envelope, from: layout.range.start, to: layout.range.end, folder: entry.folder };
  });
  const soundViews: ClipView[][] = soundTracks.map((track, lane) => track.clips.map((clip, index) => {
    const duration = durations[clip.id] ?? 0;
    const range = audioClipRange(clip.clip ?? { start: 0 }, duration || 2);
    return { lane, row: 0, index, name: bare(name(clip.id)), url: sceneMediaUrl(clip.id), duration, at: clip.at, length: Math.max(.1, range.end - range.start),
      start: range.start, end: range.end, points: clip.clip?.envelope, from: range.start, to: range.end, folder: clip.folder };
  }));
  const lastEnd = Math.max(0, ...sceneViews.map(view => view.at + view.length), ...soundViews.flat().map(view => view.at + view.length));
  const total = Math.max(moments.end, lastEnd + 5);
  const backgroundView: ClipView | null = playlist.length ? { lane: 'background', row: 0, index: 0, name: playlistName ?? t('gamePlaylist'), url: playlist[0]!.url,
    duration: durations[playlist[0]!.id] ?? 0, at: 0, length: total, start: 0, end: Math.min(total, durations[playlist[0]!.id] ?? total),
    points: mix.backgroundEnvelope, from: 0, to: total } : null;
  // While a song is dragged below the last row, a new row opens for it (the playlist's lanes).
  const draggingRows = drag?.lane === 'scene' ? drag.row + 1 : 0;
  const lanes: { key: LaneKey; label: string; volume: number; muted: boolean; clips: ClipView[]; rows?: number }[] = [
    ...(backgroundView ? [{ key: 'background' as const, label: phone ? t('playlist') : playlistName ? `${t('playlist')} · ${playlistName}` : t('playlist'), volume: mix.background, muted: Boolean(mix.backgroundMuted), clips: [backgroundView] }] : []),
    ...(music.mode === 'play' ? [{ key: 'scene' as const, label: variant === 'playlist' ? t('playlist') : t(phone ? 'sceneSongShort' : 'sceneSong'), volume: mix.scene, muted: Boolean(mix.sceneMuted), clips: sceneViews, rows: Math.max(sceneRows, draggingRows) }] : []),
    ...soundTracks.map((track, lane) => ({ key: lane, label: track.name, volume: track.volume, muted: Boolean(track.muted), clips: soundViews[lane]! })),
  ];
  const current = selected ? lanes.find(lane => lane.key === selected.lane)?.clips[selected.clip] ?? null : null;

  // ── Changes ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const setMix = (next: Partial<MusicMix>) => setMusic(value => withMix(value, { ...mixFor(value), ...next }));
  const setEntries = (next: SceneEntry[]) => setMusic(value => value.mode === 'play' ? withSceneEntries(value, next) : value);
  const setSoundTracks = (next: SoundTrack[]) => setMusic(value => withSounds(value, next));
  const setTrack = (lane: LaneKey, change: { volume?: number; muted?: boolean }) => {
    if (lane === 'background') setMix({ ...(change.volume !== undefined ? { background: change.volume } : {}), ...(change.muted !== undefined ? { backgroundMuted: change.muted || undefined } : {}) } as Partial<MusicMix>);
    else if (lane === 'scene') setMix({ ...(change.volume !== undefined ? { scene: change.volume } : {}), ...(change.muted !== undefined ? { sceneMuted: change.muted || undefined } : {}) } as Partial<MusicMix>);
    else setSoundTracks(soundTracks.map((track, i) => {
      if (i !== lane) return track;
      const { muted: _muted, ...rest } = track;
      const muted = change.muted ?? track.muted;
      return { ...rest, ...(change.volume !== undefined ? { volume: change.volume } : {}), ...(muted ? { muted: true as const } : {}) };
    }));
  };
  const clipOf = (view: ClipView): SceneSongClip | undefined => view.lane === 'scene' ? entries[view.index]?.clip : typeof view.lane === 'number' ? soundTracks[view.lane]?.clips[view.index]?.clip : undefined;
  /** Writes a clip's excerpt (and volume line) back to its track. */
  const setClip = (view: ClipView, clip: SceneSongClip) => {
    if (view.lane === 'scene') setEntries(entries.map((entry, i) => i === view.index ? { ...entry, clip } : entry));
    else if (typeof view.lane === 'number') setSoundTracks(soundTracks.map((track, i) => i !== view.lane ? track
      : { ...track, clips: track.clips.map((item, j) => j === view.index ? { ...item, clip } : item) }));
  };
  /** A clip's sound set (empty: its own song). */
  const setFolder = (view: ClipView, folder: string) => {
    const withFolder = <T extends { folder?: string | undefined }>(item: T): T => { const { folder: _folder, ...rest } = item; return (folder ? { ...rest, folder } : rest) as T; };
    if (view.lane === 'scene') setEntries(entries.map((entry, i) => i === view.index ? withFolder(entry) : entry));
    else if (typeof view.lane === 'number') setSoundTracks(soundTracks.map((track, i) => i !== view.lane ? track
      : { ...track, clips: track.clips.map((item, j) => j === view.index ? withFolder(item) : item) }));
  };
  const setPoints = (view: ClipView, points: Point[] | undefined) => {
    if (view.lane === 'background') { setMix({ backgroundEnvelope: points } as Partial<MusicMix>); return; }
    const { envelope: _envelope, ...clip } = clipOf(view) ?? { start: view.start };
    setClip(view, points ? { ...clip, envelope: points } : clip);
  };
  const sourceAt = (view: ClipView, time: number) => view.lane === 'background' ? time : view.start + (time - view.at);
  const addPointHere = () => {
    if (!current) return;
    const at = Math.max(current.from, Math.min(current.to, sourceAt(current, cursor)));
    const gain = current.points?.length ? envelopeGain(current.points, at) : 1;
    const next = addPoint(current.points, at, current.from, current.to, gain);
    setPoints(current, next); setPoint(next.findIndex(p => Math.abs(p.time - round(at, 100)) < .011));
  };
  const removePointHere = () => {
    if (!current?.points?.length) return;
    const index = point ?? current.points.length - 1;
    setPoints(current, removePoint(current.points, index)); setPoint(null);
  };
  const moveClip = (view: ClipView, shift: number) => {
    if (!shift) return;
    if (typeof view.lane === 'number') {
      setSoundTracks(soundTracks.map((track, i) => i !== view.lane ? track
        : { ...track, clips: track.clips.map((clip, j) => j === view.index ? { ...clip, at: Math.max(0, Math.min(3600, round(clip.at + shift))) } : clip) }));
    } else if (view.lane === 'scene') {
      if (variant === 'scene' && view.index === 0 && music.mode === 'play') {
        // The scene song starts at a moment (owner, 14 Dec 2026): it snaps to the nearest one.
        const start = nearestStart(moments, view.at + shift);
        setMusic({ ...music, timing: timingFrom(start, start === 'reveal' ? 'next' : timing?.end) });
      } else setEntries(entries.map((entry, i) => i !== view.index ? entry : entry.timelineStart !== undefined
        ? { ...entry, timelineStart: Math.max(0, round(entry.timelineStart + shift)) }
        : { ...entry, gapBefore: Math.max(-120, Math.min(3600, round((entry.gapBefore ?? 0) + shift))) }));
    }
  };
  /** A song of the playlist dragged to another row: every song keeps its place in time (placed), the dragged one its new row. */
  const placeOnRow = (view: ClipView, shift: number, row: number) => {
    setEntries(entries.map((entry, i) => {
      const { gapBefore: _gap, ...rest } = entry;
      const at = Math.max(0, round(sceneViews[i]!.at - songStart + (i === view.index ? shift : 0), 100));
      return { ...rest, timelineStart: at, lane: Math.min(29, i === view.index ? row : rowOf[i]!) };
    }));
  };
  const renameTrack = (lane: number, value: string) => {
    setRenaming(null);
    const next = value.trim().slice(0, 40);
    if (next) setSoundTracks(soundTracks.map((track, i) => i === lane ? { ...track, name: next } : track));
  };
  const removeClip = (view: ClipView) => {
    if (view.lane === 'scene') setEntries(entries.filter((_, i) => i !== view.index));
    else if (typeof view.lane === 'number') {
      const track = soundTracks[view.lane]!;
      setSoundTracks(track.clips.length === 1 ? soundTracks.filter((_, i) => i !== view.lane)
        : soundTracks.map((item, i) => i === view.lane ? { ...item, clips: item.clips.filter((_, j) => j !== view.index) } : item));
    }
    setSelected(null); setPoint(null);
  };
  const split = () => {
    if (!current || current.lane === 'background' || cursor <= current.at || cursor >= current.at + current.length) return;
    const at = sourceAt(current, cursor);
    if (current.lane === 'scene') {
      const parts = splitClip(entries[current.index]!, at, current.start, current.end);
      if (!parts) return;
      const [left, right] = parts;
      const placed = right.timelineStart !== undefined ? { ...right, timelineStart: round(cursor - songStart, 100) } : { ...right, gapBefore: 0 };
      setEntries([...entries.slice(0, current.index), left, placed, ...entries.slice(current.index + 1)]);
    } else {
      const track = soundTracks[current.lane]!;
      if (track.clips.length >= SOUND_CLIPS_MAX) return;
      const parts = splitClip(track.clips[current.index]!, at, current.start, current.end);
      if (!parts) return;
      const [left, right] = parts;
      setSoundTracks(soundTracks.map((item, i) => i !== current.lane ? item
        : { ...item, clips: [...item.clips.slice(0, current.index), left, { ...right, at: round(cursor, 100) }, ...item.clips.slice(current.index + 1)] }));
    }
    setSelected({ lane: current.lane, clip: current.index + 1 }); setPoint(null);
  };
  // Two pieces of the same file that play on from each other become one clip again.
  const joinable = (() => {
    if (!current || current.lane === 'background') return false;
    const lane = lanes.find(item => item.key === current.lane)!;
    const next = lane.clips[current.index + 1];
    const ids = current.lane === 'scene' ? [entries[current.index]?.id, entries[current.index + 1]?.id] : [soundTracks[current.lane]?.clips[current.index]?.id, soundTracks[current.lane]?.clips[current.index + 1]?.id];
    return Boolean(next && ids[0] === ids[1] && Math.abs(current.end - next.start) < .01 && Math.abs(current.at + current.length - next.at) < .05);
  })();
  const join = () => {
    if (!current || !joinable) return;
    const lane = lanes.find(item => item.key === current.lane)!;
    const next = lane.clips[current.index + 1]!;
    const merge = (left: SceneSongClip | undefined, right: SceneSongClip | undefined): SceneSongClip => {
      const envelope = [...(left?.envelope ?? []), ...(right?.envelope ?? [])].filter((p, i, all) => !i || p.time > all[i - 1]!.time);
      const { envelope: _a, ...base } = left ?? { start: current.start };
      return { ...base, start: current.start, end: next.end, ...(right?.fadeOut !== undefined ? { fadeOut: right.fadeOut } : {}), ...(envelope.length ? { envelope } : {}) };
    };
    if (current.lane === 'scene') {
      const left = entries[current.index]!; const right = entries[current.index + 1]!;
      setEntries([...entries.slice(0, current.index), { ...left, clip: merge(left.clip, right.clip) }, ...entries.slice(current.index + 2)]);
    } else {
      const laneIndex = current.lane;
      setSoundTracks(soundTracks.map((track, i) => i !== laneIndex ? track : { ...track,
        clips: [...track.clips.slice(0, current.index), { ...track.clips[current.index]!, clip: merge(track.clips[current.index]!.clip, track.clips[current.index + 1]!.clip) }, ...track.clips.slice(current.index + 2)] }));
    }
    setPoint(null);
  };
  /** Earlier or later by a second; the scene song moves from moment to moment. */
  const nudge = (by: -1 | 1) => {
    if (!current || current.lane === 'background') return;
    if (variant === 'scene' && current.lane === 'scene' && current.index === 0 && music.mode === 'play') {
      const order = ['scene', 'question', 'reveal'] as const;
      const next = order[order.indexOf(timing?.start ?? 'scene') + by];
      if (next) setMusic({ ...music, timing: timingFrom(next, timing?.end) });
    } else moveClip(current, by);
  };
  const addTrack = (item: { id: string; name: string }) => {
    setAdding(false);
    if (soundTracks.length >= SOUND_TRACKS_MAX) return;
    setSoundTracks([...soundTracks, { name: item.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 40).trim() || t('sounds'), volume: 80, clips: [{ id: item.id, kind: 'audio', at: round(cursor) }] }]);
    setSelected({ lane: soundTracks.length, clip: 0 }); setPoint(null);
  };

  // ── Listening ────────────────────────────────────────────────────────────────────────────────────────────────────
  const audible = (lane: LaneKey | 'moments', muted: boolean) => !muted && (solo.size === 0 || solo.has(laneId(lane)));
  const items: PreviewItem[] = [];
  if (backgroundView && audible('background', Boolean(mix.backgroundMuted))) items.push({ key: 'background', url: backgroundView.url!, at: 0, start: 0,
    end: durations[playlist[0]!.id] ?? Infinity, loop: true, gain: time => mix.background / 100 * (mix.backgroundEnvelope?.length ? envelopeGain(mix.backgroundEnvelope, time) : 1) });
  if (audible('scene', Boolean(mix.sceneMuted))) for (const view of sceneViews) {
    const clip = { ...entries[view.index]?.clip, start: view.start, end: Math.min(view.end, view.start + Math.max(0, songEnd - view.at)) };
    if (clip.end > clip.start) items.push({ key: `scene:${view.index}:${view.at}`, url: view.url!, at: view.at, start: clip.start, end: clip.end,
      gain: (_, source) => mix.scene / 100 * audioClipGain(clip, view.duration || clip.end, source) });
  }
  for (const [lane, track] of soundTracks.entries()) if (audible(lane, Boolean(track.muted))) for (const view of soundViews[lane]!) {
    const clip = { ...track.clips[view.index]?.clip, start: view.start, end: view.end };
    items.push({ key: `sound:${lane}:${view.index}:${view.at}`, url: view.url!, at: view.at, start: view.start, end: view.end,
      gain: (_, source) => track.volume / 100 * audioClipGain(clip, view.duration || view.end, source) });
  }
  useMixerPreview({ items, playing, from: cursor, total, onTime: setCursor, onEnd: () => { setPlaying(false); setCursor(0); } });
  // The moment sounds: their own track (owner, 14 Dec 2026); each plays as the playhead passes its moment.
  const cueClips = variant === 'scene' && sounds ? momentCues(music.cues, gameCues, moments) : [];
  const cueName = (choice: EventCueChoice) => typeof choice === 'object' ? choice.kind === 'folder' ? cueText('folderChoice', { folder: choice.folder }) : choice.label
    : choice === 'default' ? cueText('standard') : choice === 'off' ? cueText('off') : choice === 'percussion' ? cueText('percussion') : soundName(choice);
  const cueClock = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) { cueClock.current = null; return; }
    const last = cueClock.current ?? cursor - .05; cueClock.current = cursor;
    if (!audible('moments', false)) return;
    for (const clip of cueClips) for (const time of clip.times) if (time > last && time <= cursor) playEventCue(clip.cue, clip.choice, sets);
  }, [playing, cursor]); // eslint-disable-line react-hooks/exhaustive-deps
  const toSounds = () => { setPlaying(false); setTab('sounds'); };
  const stopAndSeek = (time: number) => { setPlaying(false); setCursor(Math.max(0, Math.min(total, time))); };

  // ── Drawing ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const scroll = useRef<HTMLDivElement>(null);
  // Ctrl (or ⌘) + the mouse wheel, or a trackpad pinch, zooms the timeline around the pointer (owner, 15 Dec 2026).
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  useEffect(() => {
    const box = scroll.current; if (!box) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const before = zoomRef.current; const next = Math.round(Math.max(1, Math.min(8, before * Math.exp(-event.deltaY * .01))) * 100) / 100;
      if (next === before) return;
      const rect = box.getBoundingClientRect(); const pointer = event.clientX - rect.left; const at = (box.scrollLeft + pointer) / before;
      setZoomValue(next);
      requestAnimationFrame(() => { box.scrollLeft = at * next - pointer; });
    };
    box.addEventListener('wheel', wheel, { passive: false });
    return () => box.removeEventListener('wheel', wheel);
  }, [tab]);
  const width = `${zoom * 100}%`;
  const pct = (time: number) => `${time / total * 100}%`;
  const tickStep = (() => { const ideal = total / (6 * zoom); const options = [5, 10, 15, 20, 22, 30, 60, 120]; return options.find(n => n >= ideal) ?? 300; })();
  const ticks = Array.from({ length: Math.floor(total / tickStep) + 1 }, (_, i) => i * tickStep);
  const timeAtX = (element: Element, x: number) => { const rect = element.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - rect.left) / rect.width)) * total; };
  const momentLabels = { scene: t('moment.scene'), question: t('moment.question'), closed: t('moment.closed'), reveal: t('moment.reveal') };
  const shownMoments = variant === 'playlist' ? [] : MOMENT_KEYS.filter(key => !phone || key === 'question' || key === 'reveal');
  // A label close after the one before it goes up a row, so two moments close together stay readable.
  const raised = new Set<string>();
  shownMoments.reduce<{ at: number; up: boolean } | null>((before, key) => {
    const up = Boolean(before && !before.up && (moments[key] - before.at) / total * zoom < (phone ? .22 : .1));
    if (up) raised.add(key);
    return { at: moments[key], up };
  }, null);
  const select = (view: ClipView) => { setSelected({ lane: view.lane, clip: view.index }); setPoint(null); };
  /** A fade of `seconds` at the clip's start or end, drawn as volume points the author can still move. */
  const fade = (view: ClipView, side: 'in' | 'out', seconds: number) => setPoints(view, withFade(view.points, side, seconds, view.from, view.to));
  const clipActions = (view: ClipView): MenuAction[] => [
    { label: t('fadeIn'), icon: 'trending-up', onSelect: () => undefined, submenu: [1, 2, 4].map(n => ({ label: t('fadeSeconds', { count: n }), onSelect: () => fade(view, 'in', n) })) },
    { label: t('fadeOut'), icon: 'trending-down', onSelect: () => undefined, submenu: [1, 2, 4].map(n => ({ label: t('fadeSeconds', { count: n }), onSelect: () => fade(view, 'out', n) })) },
    { label: t('fadeBoth'), onSelect: () => setPoints(view, withFade(withFade(view.points, 'in', 2, view.from, view.to), 'out', 2, view.from, view.to)) },
    { label: t('addPoint'), icon: 'plus', separated: true, onSelect: () => { const at = Math.max(view.from, Math.min(view.to, sourceAt(view, cursor)));
      setPoints(view, addPoint(view.points, at, view.from, view.to, view.points?.length ? envelopeGain(view.points, at) : 1)); } },
    { label: t('clearPoints'), disabled: !view.points?.length, onSelect: () => setPoints(view, undefined) },
    ...(view.lane !== 'background' ? [{ label: t('split'), icon: 'scissors' as const, separated: true, onSelect: split },
      { label: t('removeClip'), icon: 'trash-2' as const, danger: true, onSelect: () => removeClip(view) }] : []),
  ];

  const tracksTab = <div className="mixer" data-phone={phone || undefined}>
    {ids.map(id => <audio hidden key={id} preload="metadata" src={sceneMediaUrl(id)} onError={() => setLoadFailed(true)}
      onLoadedMetadata={event => { const duration = event.currentTarget.duration; if (Number.isFinite(duration)) setDurations(all => ({ ...all, [id]: duration })); }} />)}
    <div className="mixer-toolbar" role="toolbar" aria-label={t('timeline')}>
      <span className="mixer-tools">
        <button type="button" className="mixer-tool" aria-label={t('addTrack')} title={soundTracks.length >= SOUND_TRACKS_MAX ? t('tooManyTracks') : t('addTrack')} disabled={variant === 'playlist' || soundTracks.length >= SOUND_TRACKS_MAX}
          onClick={() => { setPlaying(false); setAdding(true); }}><Icon name="plus" size={16} /></button>
        <button type="button" className="mixer-tool is-danger" aria-label={t('removeClip')} title={t('removeClip')} disabled={!current || current.lane === 'background'} onClick={() => { if (current) removeClip(current); }}><Icon name="minus" size={16} /></button>
      </span>
      <span className="mixer-transport">
        <button type="button" className="mixer-play" aria-label={t(playing ? 'pause' : 'play')} title={t(playing ? 'pause' : 'play')} aria-pressed={playing}
          onClick={() => { if (!playing && cursor >= total) setCursor(0); setPlaying(!playing); }}><Icon name={playing ? 'pause' : 'play'} size={16} /></button>
        <span className="mixer-time" aria-live="off">{phone ? shortStamp(cursor) : <>{stamp(cursor)} <span>/ {shortStamp(total)}</span></>}</span>
      </span>
      {!phone && <span className="mixer-tools">
        <button type="button" className="mixer-tool is-wide" disabled={!current || current.lane === 'background'} onClick={split}><Icon name="scissors" size={16} /> {t('split')}</button>
        <button type="button" className="mixer-tool is-wide" disabled={!joinable} title={t('joinHint')} onClick={join}><Icon name="link" size={16} /> {t('join')}</button>
        <button type="button" className="mixer-tool" aria-label={t('earlier')} title={t('earlier')} disabled={!current || current.lane === 'background'} onClick={() => nudge(-1)}><Icon name="chevron-left" size={16} /></button>
        <button type="button" className="mixer-tool" aria-label={t('later')} title={t('later')} disabled={!current || current.lane === 'background'} onClick={() => nudge(1)}><Icon name="chevron-right" size={16} /></button>
      </span>}
      <span className="mixer-tools mixer-zoom">
        <button type="button" className="mixer-tool" aria-label={t('zoomOut')} title={t('zoomOut')} disabled={zoom <= 1} onClick={() => setZoom(zoom / 2)}><Icon name="zoom-out" size={18} /></button>
        {!phone && <output className="mixer-zoom-level">{Number.isInteger(zoom) ? zoom : zoom.toFixed(1)}×</output>}
        <button type="button" className="mixer-tool" aria-label={t('zoomIn')} title={t('zoomIn')} disabled={zoom >= 8} onClick={() => setZoom(zoom * 2)}><Icon name="zoom-in" size={18} /></button>
      </span>
    </div>
    <div className="mixer-desk">
      <div className="mixer-heads">
        <div className="mixer-ruler-gap" aria-hidden="true" />
        {shownMoments.length > 0 && <div className="mixer-moment-gap" data-two={raised.size > 0 || undefined} aria-hidden="true" />}
        {lanes.map(lane => <div key={laneId(lane.key)} className="mixer-head" data-tone={toneOf(lane.key)} data-muted={!audible(lane.key, lane.muted) || undefined} role="group" aria-label={lane.label}
          style={{ '--rows': lane.rows ?? 1 } as CSSProperties}>
          <div className="mixer-head-top">{typeof lane.key === 'number' ? renaming === lane.key
            ? <input className="mixer-head-rename" aria-label={t('renameTrack', { track: lane.label })} defaultValue={lane.label} maxLength={40} autoFocus
              onBlur={event => renameTrack(lane.key as number, event.currentTarget.value)}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setRenaming(null); } }} />
            : <button type="button" className="mixer-head-name is-renamable" title={t('renameTrack', { track: lane.label })} aria-label={t('renameTrack', { track: lane.label })}
              onClick={() => setRenaming(lane.key as number)}>{lane.label}</button>
            : <strong className="mixer-head-name">{lane.label}</strong>}
            {!(variant === 'playlist' && lane.key === 'scene') && <span className="mixer-head-buttons">
              <button type="button" className="mixer-ms" aria-pressed={lane.muted} aria-label={t('muteTrack', { track: lane.label })} title={t('muteTrack', { track: lane.label })}
                onClick={() => setTrack(lane.key, { muted: !lane.muted })}>{t('mute')}</button>
              <button type="button" className="mixer-ms" aria-pressed={solo.has(laneId(lane.key))} aria-label={t('soloTrack', { track: lane.label })} title={t('soloTrack', { track: lane.label })}
                onClick={() => setSolo(value => { const next = new Set(value); if (next.has(laneId(lane.key))) next.delete(laneId(lane.key)); else next.add(laneId(lane.key)); return next; })}>{t('solo')}</button>
            </span>}</div>
          {!(variant === 'playlist' && lane.key === 'scene') && <label className="mixer-volume"><span className="visually-hidden">{t('volumeOf', { track: lane.label })}</span>
            <input type="range" min={0} max={100} value={lane.volume} aria-valuetext={`${lane.volume}%`} style={{ '--volume-fill': `${lane.volume}%` } as CSSProperties}
              onChange={event => setTrack(lane.key, { volume: event.currentTarget.valueAsNumber })} />
            {!phone && <span aria-hidden="true">{lane.volume}%</span>}</label>}
        </div>)}
        {cueClips.length > 0 && <div className="mixer-head mixer-cue-head" data-tone="pink" data-muted={!audible('moments', false) || undefined} role="group" aria-label={t('momentTrack')}>
          <div className="mixer-head-top"><strong className="mixer-head-name">{t(phone ? 'momentTrackShort' : 'momentTrack')}</strong>
            {<span className="mixer-head-buttons">
              <button type="button" className="mixer-ms" aria-pressed={solo.has('moments')} aria-label={t('soloTrack', { track: t('momentTrack') })} title={t('soloTrack', { track: t('momentTrack') })}
                onClick={() => setSolo(value => { const next = new Set(value); if (next.has('moments')) next.delete('moments'); else next.add('moments'); return next; })}>{t('solo')}</button>
            </span>}</div>
          <button type="button" className="mixer-cue-change" onClick={toSounds}>{t('changeSounds')}</button>
        </div>}
        {entrance && <div className="mixer-head mixer-entrance-head" data-tone="slate" role="group" aria-label={t('entranceTrack')}>
          <div className="mixer-head-top"><strong className="mixer-head-name">{t('entranceTrack')}</strong></div>
          <span className="mixer-entrance-note">{t(entrance.kind === 'song' ? 'entranceSongNote' : 'entranceEffectsNote')}</span>
        </div>}
        {variant === 'scene' && <button type="button" className="mixer-add" disabled={soundTracks.length >= SOUND_TRACKS_MAX} title={soundTracks.length >= SOUND_TRACKS_MAX ? t('tooManyTracks') : undefined}
          onClick={() => { setPlaying(false); setAdding(true); }}><Icon name="plus" size={16} /> {phone ? t('addShort') : t('addTrack')}</button>}
      </div>
      <div className="mixer-scroll" ref={scroll}>
        <div className="mixer-content" style={{ width }}>
          <div className="mixer-ruler" role="slider" tabIndex={0} aria-label={t('playhead')} aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(cursor)} aria-valuetext={stamp(cursor)}
            onPointerDown={event => { stopAndSeek(timeAtX(event.currentTarget, event.clientX)); event.currentTarget.setPointerCapture(event.pointerId); }}
            onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) stopAndSeek(timeAtX(event.currentTarget, event.clientX)); }}
            onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); stopAndSeek(cursor + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 10 : 1)); } }}>
            {ticks.map(tick => <span key={tick} style={{ left: pct(tick) }}>{shortStamp(tick)}</span>)}
          </div>
          {/* The moments' names have their own strip under the ruler (owner, 15 Dec 2026: they sat over the waveforms). */}
          {shownMoments.length > 0 && <div className="mixer-moment-strip" data-two={raised.size > 0 || undefined} aria-hidden="true">
            {shownMoments.map(key => <span key={key} className="mixer-moment-label" data-raised={raised.has(key) || undefined} style={{ left: pct(moments[key]) }}>
              {phone ? momentLabels[key].split(' ')[0] : momentLabels[key]}</span>)}</div>}
          {lanes.map(lane => <div key={laneId(lane.key)} className="mixer-lane" data-tone={toneOf(lane.key)} data-muted={!audible(lane.key, lane.muted) || undefined}
            data-rows={(lane.rows ?? 1) > 1 || undefined} style={{ '--rows': lane.rows ?? 1 } as CSSProperties}>
            {lane.clips.map(view => {
              const isSelected = selected?.lane === view.lane && selected.clip === view.index;
              const dragged = drag && drag.lane === view.lane && drag.clip === view.index ? drag : null;
              const shift = dragged?.shift ?? 0;
              const row = dragged?.row ?? view.row;
              const span = Math.max(.001, view.to - view.from);
              const points = isSelected && pointDrag && view.points ? movePoint(view.points, pointDrag.index, pointDrag.time, pointDrag.gain, view.from, view.to) : view.points;
              const line = (points?.length ? points : [{ time: view.from, gain: 1 }, { time: view.to, gain: 1 }]).map(p => `${(p.time - view.from) / span * 100},${(1 - p.gain) * 100}`).join(' ');
              const label = view.lane === 'background' ? (playlist.length === 1 ? t('playlistSong', { name: view.name }) : t('playlistSongs', { name: view.name, count: playlist.length }))
                : view.folder ? t('randomFrom', { folder: view.folder }) : view.name;
              return <div key={view.index} className="mixer-clip" data-selected={isSelected || undefined} style={{ left: pct(view.at + shift), width: pct(view.length), '--row': row } as CSSProperties}>
                <button type="button" className="mixer-clip-body" aria-pressed={isSelected}
                  onContextMenu={event => { event.preventDefault(); setPlaying(false); select(view); setClipMenu({ view, at: { x: event.clientX, y: event.clientY }, from: event.currentTarget }); }} aria-label={t('clipLabel', { name: label, start: stamp(view.at), end: stamp(view.at + view.length) })}
                  onPointerDown={event => {
                    if (event.button !== 0) return;
                    select(view);
                    if (view.lane === 'background') { stopAndSeek(timeAtX(event.currentTarget.closest('.mixer-content')!, event.clientX)); return; }
                    const scale = total / event.currentTarget.closest('.mixer-content')!.getBoundingClientRect().width;
                    const origin = event.clientX; const top = event.clientY; const target = event.currentTarget; target.setPointerCapture(event.pointerId);
                    // The playlist's songs also move between rows (its lanes); a row is one track's height.
                    const rowHeight = target.closest('.mixer-lane')!.getBoundingClientRect().height / (lane.rows ?? 1);
                    const rowAt = (e: PointerEvent) => variant === 'playlist' && view.lane === 'scene' ? Math.max(0, Math.min(sceneRows, 29, view.row + Math.round((e.clientY - top) / rowHeight))) : view.row;
                    const move = (e: PointerEvent) => setDrag({ lane: view.lane, clip: view.index, shift: (e.clientX - origin) * scale, row: rowAt(e) });
                    const up = (e: PointerEvent) => {
                      target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up);
                      const moved = (e.clientX - origin) * scale; const row = rowAt(e); setDrag(null);
                      if (row !== view.row) placeOnRow(view, moved, row);
                      else if (Math.abs(e.clientX - origin) > 3) moveClip(view, moved); else stopAndSeek(timeAtX(target.closest('.mixer-content')!, e.clientX));
                    };
                    target.addEventListener('pointermove', move); target.addEventListener('pointerup', up);
                  }}
                  onKeyDown={event => {
                    if (view.lane !== 'background' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) { event.preventDefault(); moveClip(view, (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 1 : .1)); }
                    else if ((event.key === 'Delete' || event.key === 'Backspace') && view.lane !== 'background') { event.preventDefault(); removeClip(view); }
                  }}>
                  {view.url && <AudioWaveform url={view.url} duration={view.duration} currentTime={0} bars start={view.start} end={view.lane === 'background' ? Math.min(view.end, view.duration || view.end) : view.end} />}
                  <svg className="mixer-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={line} /></svg>
                  <span className="mixer-clip-name">{view.folder && <Icon name="shuffle" size={12} />}{label}</span>
                </button>
                {(points ?? []).map((p, index) => <span key={index} role="slider" tabIndex={isSelected ? 0 : -1} className="mixer-point" data-selected={isSelected && point === index || undefined}
                  aria-label={t('point', { number: index + 1 })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.gain * 100)} aria-valuetext={`${Math.round(p.gain * 100)}% · ${stamp(p.time)}`}
                  style={{ left: `${(p.time - view.from) / span * 100}%`, top: `${(1 - p.gain) * 100}%` }}
                  onPointerDown={event => {
                    event.stopPropagation(); event.preventDefault(); select(view); setPoint(index);
                    const box = event.currentTarget.parentElement!.getBoundingClientRect(); const target = event.currentTarget; target.setPointerCapture(event.pointerId);
                    const read = (e: PointerEvent) => ({ index, time: view.from + Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * span, gain: Math.max(0, Math.min(1, 1 - (e.clientY - box.top) / box.height)) });
                    const move = (e: PointerEvent) => setPointDrag(read(e));
                    const up = (e: PointerEvent) => {
                      target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up); setPointDrag(null);
                      const next = read(e); if (view.points) setPoints(view, movePoint(view.points, index, next.time, next.gain, view.from, view.to));
                    };
                    target.addEventListener('pointermove', move); target.addEventListener('pointerup', up);
                  }}
                  onFocus={() => { select(view); setPoint(index); }}
                  onKeyDown={event => {
                    if (!view.points) return;
                    const fine = event.shiftKey ? .1 : .02;
                    const moved = event.key === 'ArrowUp' ? [p.time, p.gain + fine] : event.key === 'ArrowDown' ? [p.time, p.gain - fine]
                      : event.key === 'ArrowLeft' ? [p.time - span * fine / 2, p.gain] : event.key === 'ArrowRight' ? [p.time + span * fine / 2, p.gain] : null;
                    if (moved) { event.preventDefault(); event.stopPropagation(); setPoints(view, movePoint(view.points, index, moved[0]!, moved[1]!, view.from, view.to)); }
                    else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); event.stopPropagation(); setPoints(view, removePoint(view.points, index)); setPoint(null); }
                  }}>{isSelected && pointDrag?.index === index && <span className="mixer-point-tip" aria-hidden="true">{Math.round(p.gain * 100)}% · {stamp(view.lane === 'background' ? p.time : view.at + p.time - view.start)}</span>}</span>)}
              </div>;
            })}
          </div>)}
          {cueClips.length > 0 && <div className="mixer-lane mixer-cue-lane" data-tone="pink" data-muted={!audible('moments', false) || undefined}>
            {cueClips.map(clip => <button type="button" key={clip.cue} className="mixer-cue" data-cue={clip.cue} data-own={clip.own || undefined}
              style={clip.cue === 'tick' ? { left: pct(clip.at), width: pct(clip.length) } : { left: pct(clip.at) }} title={clip.own ? cueName(clip.choice) : t('momentGame', { sound: cueName(clip.choice) })}
              aria-label={t('momentClip', { moment: t(`cue.${clip.cue}`), sound: clip.own ? cueName(clip.choice) : t('momentGame', { sound: cueName(clip.choice) }) })} onClick={toSounds}>
              {phone ? <Icon name={CUE_ICONS[clip.cue]} size={12} /> : <span>{cueName(clip.choice)}</span>}</button>)}
          </div>}
          {entrance && <div className="mixer-lane mixer-entrance-lane" data-tone="slate">
            <span className="mixer-entrance" style={{ left: 0, width: pct(Math.min(entrance.seconds, total)) }}
              title={t(entrance.kind === 'song' ? 'entranceSong' : 'entranceEffects', { graphic: entrance.name })}>
              <span>{t(entrance.kind === 'song' ? 'entranceSong' : 'entranceEffects', { graphic: entrance.name })}</span></span>
          </div>}
          <div className="mixer-moment-row" aria-hidden="true" />
          {(variant === 'playlist' ? [] : MOMENT_KEYS).map(key => <span key={key} className="mixer-moment" style={{ left: pct(moments[key]) }} />)}
          <span className="mixer-playhead" style={{ left: pct(cursor) }} aria-hidden="true" />
        </div>
      </div>
    </div>
    {current && <div className="mixer-selected" role="group" aria-label={t('selectedClip')}>
      <div className="mixer-selected-name"><small>{t('selectedClip')}</small><strong>{current.lane === 'background' ? t('gamePlaylist') : current.name}</strong></div>
      {typeof current.lane === 'number' && <TimeField label={t('startsAt')} value={current.at} onChange={value => moveClip(current, Math.max(0, value) - current.at)} />}
      {variant === 'scene' && current.lane === 'scene' && current.index === 0 && music.mode === 'play' && <>
        <label className="mixer-field"><span>{t('startsAt')}</span>
          <Dropdown value={timing?.start ?? 'scene'} onChange={value => { const start = value as 'scene' | 'question' | 'reveal'; setMusic({ ...music, timing: timingFrom(start, timing?.end) }); }}
            options={(['scene', 'question', 'reveal'] as const).map(key => ({ value: key, label: momentLabels[key], sub: shortStamp(moments[key]), ...(phone ? { short: momentLabels[key].split(' ')[0] } : {}) }))} /></label>
        {!phone && <label className="mixer-field"><span>{t('endsAt')}</span>
          <Dropdown value={timing?.end ?? 'next'} onChange={value => setMusic({ ...music, timing: timingFrom(timing?.start ?? 'scene', value as 'closed' | 'reveal' | 'next') })}
            options={(timing?.start === 'reveal' ? ['next'] as const : ['closed', 'reveal', 'next'] as const).map(key => key === 'next' ? { value: key, label: t('moment.next'), sub: shortStamp(moments.end) }
              : { value: key, label: momentLabels[key], sub: shortStamp(moments[key]) })} /></label>}
      </>}
      {full && current.lane !== 'background' && (folders.length > 0 || current.folder) && <label className="mixer-field mixer-set"><span>{t('plays')}</span>
        <Dropdown value={current.folder ?? ''} onChange={value => setFolder(current, value)}
          options={[{ value: '', label: t('thisClip', { name: current.name }) }, ...[...new Set([...folders, ...(current.folder ? [current.folder] : [])])].map(folder => ({ value: folder, label: t('randomFrom', { folder }) }))]} /></label>}
      {current.lane !== 'background' && <TimeField short label={t('length')} value={current.length} onChange={value => {
        const end = Math.max(current.start + .1, Math.min(current.duration || Infinity, current.start + value));
        setClip(current, { ...(clipOf(current) ?? { start: current.start }), start: current.start, end: round(end, 100) });
      }} />}
      {variant === 'playlist' && current.lane === 'scene' && current.index === 0 && <TimeField label={t('startsAt')} value={current.at} onChange={value => moveClip(current, Math.max(0, value) - current.at)} />}
      {!phone && current.lane === 'scene' && current.index > 0 && <TimeField short label={t('gapBefore')} value={entries[current.index]?.gapBefore ?? 0} onChange={value => {
        setEntries(entries.map((entry, i) => i === current.index ? { ...entry, timelineStart: undefined, gapBefore: Math.max(-120, Math.min(3600, round(value))) } : entry));
      }} />}
      {!phone && current.lane !== 'background' && <TimeField label={t('trimStart')} value={current.start} onChange={value => {
        const start = Math.max(0, Math.min((current.duration || Infinity) - .1, value));
        setClip(current, { ...(clipOf(current) ?? { start }), start: round(start, 100), end: round(Math.min(current.duration || Infinity, start + current.length), 100) });
      }} />}
      {full && <div className="mixer-field"><span>{t('volumePoints', { count: current.points?.length ?? 0 })}</span>
        <span className="mixer-tools is-small">
          <button type="button" className="mixer-tool" aria-label={t('addPoint')} title={t('addPoint')} onClick={addPointHere}><Icon name="plus" size={16} /></button>
          <button type="button" className="mixer-tool" aria-label={t('removePoint')} title={t('removePoint')} disabled={!current.points?.length} onClick={removePointHere}><Icon name="minus" size={16} /></button>
        </span></div>}
      {phone && <button type="button" className="mixer-more" aria-expanded={more} onClick={() => setMore(!more)}>{t(more ? 'less' : 'more')}</button>}
      {full && current.lane !== 'background' && <button type="button" className="mixer-remove" aria-label={t('removeClip')} title={t('removeClip')} onClick={() => removeClip(current)}><Icon name="trash-2" size={15} />{!phone && <span>{t('removeClip')}</span>}</button>}
    </div>}
    {(loadFailed || error) && <p className="mixer-error" role="alert">{error ?? t('loadFailed')}</p>}
    {adding && <CueLibrary close={() => setAdding(false)} onPick={addTrack} />}
    {clipMenu && <ContextMenu label={clipMenu.view.name} at={clipMenu.at} actions={clipActions(clipMenu.view)} onClose={() => setClipMenu(undefined)} returnFocus={clipMenu.from} />}
  </div>;

  return <Dialog className="mixer-dialog" {...(phone ? {} : { icon: 'music' as const })} title={title ?? t('title')} sub={phone ? '' : sub} surface={phone ? 'phone' : 'desktop'} width={1320} onClose={() => { setPlaying(false); onClose(); }}
    {...(sounds ? { tabs: [{ value: 'tracks', label: t('tracks') }, { value: 'sounds', label: t('sounds') }], tab, onTab: (value: string) => { setPlaying(false); setTab(value as 'tracks' | 'sounds'); } } : {})}
    footNote={phone && footNoteShort ? footNoteShort : footNote}
    secondary={{ label: t('reset'), kind: 'ghost', onClick: () => { setPlaying(false); setMusic(initial); setSolo(new Set()); onReset(); } }}
    primary={{ label: t(apply), onClick: () => { setPlaying(false); onApply(music); }, ...(busy !== undefined ? { busy } : {}) }}>
    {tab === 'sounds' && sounds ? <div className="mixer-sounds"><GameCuesContext.Provider value={gameCues}>{typeof sounds === 'function' ? sounds(music.cues, cues => setMusic(value => withCues(value, cues))) : sounds}</GameCuesContext.Provider><p className="mixer-sounds-note">{t('soundsNote')}</p></div> : tracksTab}
  </Dialog>;
}

/** A time in seconds, typed as 0:31.0 or 31 (the unit after it). */
function TimeField({ label, value, onChange, short }: { label: string; value: number; onChange: (value: number) => void; short?: boolean }) {
  const t = useTexts('mixer');
  const shown = value < 0 ? `−${Math.abs(value).toFixed(1)}` : value >= 60 ? stamp(value) : value.toFixed(1);
  const [text, setText] = useState<string>();
  const commit = () => { if (text === undefined) return; const parsed = parseTime(text.replace('−', '-')); setText(undefined); if (parsed !== null) onChange(parsed); };
  return <label className={short ? 'mixer-field is-short' : 'mixer-field'}><span>{label}</span>
    <span className="mixer-time-input"><input type="text" inputMode="decimal" value={text ?? shown} onChange={event => setText(event.currentTarget.value)}
      onBlur={commit} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commit(); } else if (event.key === 'Escape' && text !== undefined) { event.stopPropagation(); setText(undefined); } }} />
      <span aria-hidden="true">{t('seconds')}</span></span></label>;
}
