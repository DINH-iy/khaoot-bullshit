import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { musicMixDefaults, type MusicMix, type MusicProgress, type PublicMusic, type RoomMusicTransport, type RoomSnapshot, type SceneSongClip } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { audioClipGain, audioClipRange, backgroundMixLevel, envelopeGain, updateAudioClip } from './audio-clip.js';
import { SceneSounds, useSceneClock } from './scene-sounds.js';
import { entranceMix } from './round-entrance-audio.js';
import type { RoundGraphic } from '@party/contracts';

import { SequenceTransport } from './sequence-transport.js';

const UNDER_MEDIA = 0.15;
const CAPTION_MS = 8000;
/** How long a song takes to fade in or out when the game fades its music. */
const FADE_MS = 2000;
/** Music switched off or paused fades out this fast, and comes back in as fast. */
const PAUSE_FADE_MS = 600;
/** A new volume from the host's slider glides there instead of jumping. */
const VOLUME_GLIDE_MS = 250;

type Stage = RoomSnapshot['view']['stage'];
type ChannelControl = { start: () => void; seek: (seconds: number) => void; skip: (by: number) => void; play: (playlistIndex: number) => void };
const lobbyPaused = { paused: true } satisfies RoomMusicTransport;

export function effectiveMusicTransport({ settings, view }: RoomSnapshot) {
  return settings.musicTransport ?? (view.status === 'LOBBY' && settings.lobbyMusicAutoplay === false ? lobbyPaused : undefined);
}

export function MusicPlayer({ music, volume, override, stage, questionVisible, offset, transport, onProgress, entrance, wheel = false }: {
  music: PublicMusic; volume: number; override: MusicMix | null | undefined;
  /** The scene spins a wheel of fortune: unless the scene or the host mixed it, the playlist plays quieter (owner, 17 Dec 2026). */
  wheel?: boolean;
  /** A Round scene's entrance playing on this screen (its graphic; `replay` counts the host's replays). */
  entrance?: { graphic: RoundGraphic | 'beams'; replay: number } | undefined;
  stage: Stage; questionVisible: boolean; offset: number; transport: RoomMusicTransport | undefined;
  onProgress: (progress: MusicProgress | null) => void;
}) {
  const t = useTexts('room-extras');
  const primary = useRef<ChannelControl>(null);
  const secondary = useRef<ChannelControl>(null);
  const [primaryBlocked, setPrimaryBlocked] = useState(false);
  const [secondaryBlocked, setSecondaryBlocked] = useState(false);
  const [passed, setPassed] = useState<string>();
  const [finishedClip, setFinishedClip] = useState<string>();
  const handled = useRef(transport?.action?.id);
  const sceneGain = useRef<{ key: string | undefined; value: number }>(undefined);
  const timing = music.scene.timing;
  const countdownUntil = timing?.start === 'question' ? stage?.countdownUntil : undefined;
  useEffect(() => {
    if (!countdownUntil) return;
    const delay = Math.max(0, Date.parse(countdownUntil) - (Date.now() + offset));
    const timer = setTimeout(() => setPassed(countdownUntil), delay);
    return () => clearTimeout(timer);
  }, [countdownUntil, offset]);

  const own = music.scene.mode === 'play' && music.scene.track;
  const questionStarted = questionVisible && (!countdownUntil || passed === countdownUntil || Date.parse(countdownUntil) <= Date.now() + offset);
  const songStarted = timing?.start === 'question' ? questionStarted : timing?.start === 'reveal' ? Boolean(stage?.revealed) : true;
  const songEnded = timing?.end === 'closed' ? stage?.status === 'CLOSED' : timing?.end === 'reveal' && stage?.revealed;
  const clip = music.scene.clip;
  const sequence = music.scene.sequence;
  const clipKey = (clip || sequence?.length) && own ? JSON.stringify([stage?.id, own.id, clip, sequence]) : undefined;
  const clipFinished = clipKey !== undefined && finishedClip === clipKey;
  const sceneSong = own && songStarted && !songEnded && !clipFinished ? own : null;
  // A Round scene's entrance: unless the scene or the host mixed it, the playlist dips under it (round-entrance-audio.ts).
  const entranceDefault = entrance && music.scene.mode === 'keep' && !override && !music.scene.mix ? entranceMix(entrance.graphic) : undefined;
  // A wheel scene: the playlist steps back as under *Quieter*, so the spin's clicks and its landing sound stand out.
  const wheelDefault = wheel && music.scene.mode === 'keep' && !override && !music.scene.mix ? musicMixDefaults('quiet') : undefined;
  const mix = override ?? music.scene.mix ?? entranceDefault ?? wheelDefault;
  const chosen = mix ?? musicMixDefaults(music.scene.mode);
  // The mixer's Mute is kept with the scene: a muted track is silent in the room (Solo is only for listening).
  const levels = { ...chosen, background: chosen.backgroundMuted ? 0 : chosen.background, scene: chosen.sceneMuted ? 0 : chosen.scene };
  const clock = useSceneClock(stage?.id, transport?.paused ?? false);
  // The entrance's dip starts again with each replay of the entrance.
  const entranceClock = useSceneClock(entrance ? `${stage?.id ?? ''}:${entrance.replay}` : undefined, transport?.paused ?? false);
  const envelope = chosen.backgroundMuted ? undefined : chosen.backgroundEnvelope;
  const crossfade = Boolean(!sequence?.length && sceneSong && music.scene.crossfade && clip && music.playlist.length);
  const mixed = Boolean(!sequence?.length && sceneSong && (mix || crossfade) && music.playlist.length);
  const background = chosen.backgroundMuted ? 0 : own && !sceneSong ? 100 : levels.background;
  // The background's volume points run over the scene's seconds and shape its level.
  const shape = () => envelope ? envelopeGain(envelope, (entranceDefault ? entranceClock : clock).current()) : 1;
  const currentBackgroundLevel = crossfade ? () => {
    const read = sceneGain.current;
    const gain = read && read.key === clipKey ? read.value : clip?.fadeIn ? 0 : 1;
    return volume * backgroundMixLevel(background / 100, gain) * shape();
  } : envelope ? () => volume * background / 100 * shape() : undefined;
  const primaryScene: PublicMusic['scene'] = sceneSong && !mixed ? { mode: 'play', track: sceneSong }
    : { mode: music.scene.mode === 'stop' || (background === 0 && !crossfade) ? 'stop' : 'keep', track: null };
  const action = transport?.action;
  useEffect(() => {
    if (!action || action.id === handled.current) return;
    handled.current = action.id;
    if (action.kind === 'seek') {
      if (clipFinished && songStarted && !songEnded && !transport?.paused && action.seconds === 0) setFinishedClip(undefined);
      else (secondary.current ?? primary.current)?.seek(action.seconds);
    }
    else if (action.kind === 'track') primary.current?.play(action.index);
    else primary.current?.skip(action.kind === 'next' ? 1 : -1);
  }, [action, clipFinished, songStarted, songEnded, transport?.paused]);
  return <>
    <div className="music-captions">
      <MusicChannel key={sceneSong && sequence?.length ? stage?.id + JSON.stringify(sequence) : 'primary'} ref={primary}
        sequence={Boolean(sceneSong && sequence?.length)}
        music={sceneSong && sequence?.length ? { ...music, shuffle: false, playlist: sequence, scene: { mode: 'keep', track: null } } : { ...music, scene: primaryScene }} level={volume * (primaryScene.track ? levels.scene : background) / 100}
        dynamicLevel={primaryScene.track ? undefined : currentBackgroundLevel}
        stageId={stage?.id} onBlocked={setPrimaryBlocked} paused={transport?.paused ?? false}
        sceneClip={primaryScene.track ? clip : undefined} onClipEnd={() => setFinishedClip(clipKey)} report={!mixed ? onProgress : undefined} />
      {mixed && sceneSong && <MusicChannel ref={secondary} music={{ ...music, playlist: [], scene: { mode: 'play', track: sceneSong } }}
        level={volume * levels.scene / 100} stageId={stage?.id} onBlocked={setSecondaryBlocked} paused={transport?.paused ?? false}
        sceneClip={clip} onClipEnd={() => setFinishedClip(clipKey)} report={onProgress}
        reportGain={crossfade ? value => { sceneGain.current = { key: clipKey, value }; } : undefined} />}
      {music.scene.sounds?.length ? <SceneSounds tracks={music.scene.sounds} volume={volume} clock={clock}
        paused={transport?.paused ?? false} stageId={stage?.id} /> : null}
    </div>
    {(primaryBlocked || (mixed && secondaryBlocked)) && <StartOnFirstTouch start={() => { primary.current?.start(); secondary.current?.start(); }} />}
    {(primaryBlocked || (mixed && secondaryBlocked)) && <button type="button" className="primary music-start"
      onClick={() => { primary.current?.start(); secondary.current?.start(); }}><Icon name="play" /> {t('startMusic')}</button>}
  </>;
}

/**
 * A browser plays sound only after someone touched the page. The lobby's music (and any music) starts by itself on the
 * first tap, click or key anywhere on this screen, so nobody has to find the Start music button (owner, 13 Dec 2026).
 * In a frame (the test bench's host screen) a touch anywhere on the page around it counts as well: the browser lets a
 * frame play once the page around it was touched, so a click on the bench's bar or on one of its phones starts the
 * music too, and it tries again now and then while it is held (owner, 15 Dec 2026: the bench's lobby stayed silent).
 */
function StartOnFirstTouch({ start }: { start: () => void }) {
  const run = useRef(start); run.current = start;
  useEffect(() => {
    const go = () => run.current();
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    const documents = new Set<Document>([document]);
    const framed = window.top !== window.self;
    if (framed) {
      const add = (frame: Window) => { try { documents.add(frame.document); } catch { /* another site's frame: not ours to watch */ } };
      for (let frame: Window = window; frame !== frame.parent; frame = frame.parent) add(frame.parent);
      if (window.top) for (let index = 0; index < window.top.frames.length; index++) add(window.top.frames[index]!);
    }
    for (const target of documents) for (const event of events) target.addEventListener(event, go, { once: true, capture: true });
    const retry = framed ? window.setInterval(go, 2000) : undefined;
    return () => {
      window.clearInterval(retry);
      for (const target of documents) for (const event of events) target.removeEventListener(event, go, { capture: true });
    };
  }, []);
  return null;
}

type MusicChannelProps = Parameters<typeof SerialMusicChannel>[0];
function MusicChannel(props: MusicChannelProps) {
  const { music, sequence, report, ref } = props;
  const [current, setCurrent] = useState(0);
  const lastReport = useRef(0);
  if (music.scene.mode !== 'keep' || music.shuffle || !music.playlist.some(track => track.timelineStart !== undefined || (track.gapBefore ?? 0) < 0)) return <SerialMusicChannel {...props} />;
  const track = music.playlist[current];
  return <><SequenceTransport ref={ref} tracks={music.playlist} paused={props.paused} repeat={!sequence} onEnd={props.onClipEnd}
    onBlocked={props.onBlocked} level={() => (props.dynamicLevel?.() ?? props.level) * (music.duck ? UNDER_MEDIA : 1)}
    onTime={(_, index, el) => {
      if (index !== current) setCurrent(index);
      if (el && performance.now() - lastReport.current > 500) {
        lastReport.current = performance.now();
        report?.({ trackId: music.playlist[index]!.id, scene: Boolean(sequence), playlistIndex: index, duration: el.duration, position: el.currentTime, playing: !el.paused });
      }
    }} />{track && <p className="music-caption"><strong>{track.title}</strong> {track.credit}</p>}</>;
}

function SerialMusicChannel({ music, level: volume, dynamicLevel, stageId, onBlocked, paused, sceneClip, onClipEnd, report, reportGain, sequence, ref }: {
  music: PublicMusic; level: number; stageId: string | undefined; onBlocked: (blocked: boolean) => void; paused: boolean; ref: Ref<ChannelControl>;
  sceneClip: SceneSongClip | undefined; onClipEnd: () => void;
  report: ((progress: MusicProgress | null) => void) | undefined;
  sequence?: boolean;
  dynamicLevel?: (() => number) | undefined;
  reportGain?: ((gain: number) => void) | undefined;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const held = useRef(false);
  const block = (value: boolean) => { held.current = value; onBlocked(value); };
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [caption, setCaption] = useState(false);
  const failures = useRef(0);
  const playbackAttempt = useRef(0);
  const current = useRef<{ key: string; background: boolean } | null>(null);
  const resume = useRef<{ key: string; time: number } | null>(null);
  const { mode, track } = music.scene;
  const { playlist } = music;
  // Shuffle: a random order, drawn once for this screen (each song still plays before any repeats).
  const [order] = useState(() => { const list = playlist.map((_, at) => at); for (let at = list.length - 1; at > 0; at--) { const other = Math.floor(Math.random() * (at + 1)); [list[at], list[other]] = [list[other]!, list[at]!]; } return list; });
  const length = Math.max(1, playlist.length);
  const position = ((index % length) + length) % length;
  const own = mode === 'play' && track ? track : null;
  const playlistIndex = music.shuffle && order.length === playlist.length ? order[position]! : position;
  const playlistTrack = playlist[playlistIndex];
  const target = mode === 'stop' ? null : own ?? playlistTrack ?? null;
  const gap = !own ? playlistTrack?.gapBefore ?? 0 : 0;
  const remainingGap = useRef(0);
  const gapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gapSince = useRef(0);
  const clip = target ? own ? sceneClip : playlistTrack?.clip : undefined;
  const url = target?.url;
  const key = target ? `${own ? `scene:${stageId ?? ''}` : `playlist:${index}`}:${target.id}:${JSON.stringify(clip ?? null)}` : null;
  const loop = !clip && (Boolean(own) || (!sequence && playlist.length === 1));
  const channelLevel = () => Math.max(0, Math.min(1, (dynamicLevel?.() ?? volume) * (music.duck ? UNDER_MEDIA : 1)));
  const level = channelLevel();
  const completedClip = useRef<string | null>(null);
  const finishClip = () => {
    if (!key || completedClip.current === key) return;
    completedClip.current = key;
    if (own || (sequence && position === length - 1)) onClipEnd();
    else setIndex(value => value + 1);
  };
  const syncClip = (element: HTMLAudioElement) => {
    if (!clip) return false;
    if (!updateAudioClip(element, clip, channelLevel(), !sequence && (clip.loop ?? false))) {
      if (Number.isFinite(element.duration)) reportGain?.(audioClipGain(clip, element.duration, element.currentTime));
      return false;
    }
    finishClip();
    return true;
  };
  const syncClipRef = useRef(syncClip);
  syncClipRef.current = syncClip;
  const reportRef = useRef(report);
  reportRef.current = report;
  const reporting = Boolean(report);
  useEffect(() => {
    if (!reporting) return;
    const publish = () => {
      const element = audio.current;
      if (!target || !element || !(element.duration > 0) || !Number.isFinite(element.duration)) return;
      reportRef.current?.({ trackId: target.id, scene: Boolean(own || sequence), ...(!own ? { playlistIndex } : {}), position: element.currentTime, duration: element.duration, playing: !element.paused, ...(held.current ? { held: true as const } : {}) });
    };
    if (!key) { reportRef.current?.(null); return; }
    const element = audio.current;
    element?.addEventListener('loadedmetadata', publish);
    element?.addEventListener('seeked', publish);
    // Starting or stopping is told at once, so the host's clock never runs on while the song is held.
    element?.addEventListener('playing', publish);
    element?.addEventListener('pause', publish);
    const interval = setInterval(publish, 1000);
    return () => {
      clearInterval(interval);
      element?.removeEventListener('loadedmetadata', publish);
      element?.removeEventListener('seeked', publish);
      element?.removeEventListener('playing', publish);
      element?.removeEventListener('pause', publish);
    };
  }, [key, reporting]); // eslint-disable-line react-hooks/exhaustive-deps

  function start(element: HTMLAudioElement) {
    if (remainingGap.current > 0) {
      if (gapTimer.current === undefined) {
        gapSince.current = performance.now();
        gapTimer.current = setTimeout(() => {
          gapTimer.current = undefined;
          remainingGap.current = 0;
          start(element);
        }, remainingGap.current);
      }
      return;
    }
    const attempt = ++playbackAttempt.current;
    void element.play().then(() => {
      if (playbackAttempt.current !== attempt) return;
      failures.current = 0;
      setPlaying(true);
      block(false);
    }).catch((error: unknown) => {
      if (playbackAttempt.current === attempt && error instanceof DOMException && error.name === 'NotAllowedError') block(true);
    });
  }

  useEffect(() => {
    if (!key || !playing) { setCaption(false); return; }
    setCaption(true);
    const timer = setTimeout(() => setCaption(false), CAPTION_MS);
    return () => clearTimeout(timer);
  }, [key, playing]);
  useImperativeHandle(ref, () => ({
    start: () => { if (!paused && key && audio.current?.paused) start(audio.current); },
    seek: seconds => {
      const element = audio.current;
      if (!key || !element) return;
      const range = clip && Number.isFinite(element.duration) ? audioClipRange(clip, element.duration) : undefined;
      const start = range?.start ?? clip?.start ?? 0;
      const end = range?.end ?? (Number.isFinite(element.duration) ? element.duration : Infinity);
      element.currentTime = Math.min(start + seconds, end);
      if (clip && !paused) syncClip(element);
    },
    skip: by => { if (playlist.length > 1) setIndex(value => value + by); },
    // One song of the playlist (in shuffle, wherever the shuffled order has it).
    play: wanted => {
      const at = music.shuffle && order.length === playlist.length ? order.indexOf(wanted) : wanted;
      if (at >= 0 && at < playlist.length && at !== position) setIndex(value => value + at - position);
    },
  }));

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    remainingGap.current = gap * 1000;
    completedClip.current = null;
    setPlaying(false);
    block(false);
    const previous = current.current;
    if (previous?.background && previous.key !== key && !element.ended && Number.isFinite(element.currentTime)) {
      resume.current = { key: previous.key, time: element.currentTime };
    }
    if (!key || !url) {
      element.pause();
      current.current = null;
      return;
    }

    const savedTime = resume.current?.key === key ? resume.current.time : 0;
    const restore = () => {
      if (clip) syncClipRef.current(element);
      else element.currentTime = Math.min(savedTime, element.duration || savedTime);
    };
    current.current = { key, background: !own };
    if (clip) element.volume = 0;
    if (element.getAttribute('src') === url) element.load();
    else element.src = url;
    if (clip || savedTime > 0) element.addEventListener('loadedmetadata', restore, { once: true });
    if (!own) resume.current = null;
    if (!paused) start(element);
    return () => {
      clearTimeout(gapTimer.current);
      gapTimer.current = undefined;
      playbackAttempt.current++;
      element.removeEventListener('loadedmetadata', restore);
      element.pause();
    };
  }, [key, url, own?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastPaused = useRef(paused);
  useEffect(() => {
    if (lastPaused.current === paused) return;
    lastPaused.current = paused;
    const element = audio.current;
    if (!element || !key) return;
    if (paused) {
      if (gapTimer.current !== undefined) {
        clearTimeout(gapTimer.current);
        gapTimer.current = undefined;
        remainingGap.current = Math.max(0, remainingGap.current - (performance.now() - gapSince.current));
      }
      // Music switched off or paused: it fades out first (owner, 13 Dec 2026), then stops.
      const attempt = ++playbackAttempt.current;
      fadeTo(0, PAUSE_FADE_MS, () => { if (playbackAttempt.current === attempt) element.pause(); });
      setPlaying(false);
      block(false);
    } else {
      // …and comes back in from silence.
      if (!clip && !dynamic) { element.volume = 0; start(element); fadeTo(channelLevel(), PAUSE_FADE_MS); } else start(element);
    }
  }, [paused]); // source changes are handled by the playback effect

  // Fades: a new song comes in from silence, the end of a song goes out, and quieter or louder glides.
  const fader = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const fadeTo = (target: number, ms: number, done?: () => void) => {
    const element = audio.current; if (!element) return;
    clearInterval(fader.current);
    const from = element.volume; const steps = Math.max(1, Math.round(ms / 25)); let step = 0;
    fader.current = setInterval(() => { step++; element.volume = Math.max(0, Math.min(1, from + (target - from) * step / steps)); if (step >= steps) { clearInterval(fader.current); done?.(); } }, 25);
  };
  useEffect(() => () => clearInterval(fader.current), []);
  const dynamic = Boolean(dynamicLevel);
  useEffect(() => {
    if (dynamic) clearInterval(fader.current);
    if (!audio.current || clip) return;
    // A new volume glides there (the host's slider moves it smoothly); the game's own fades take longer.
    if (!dynamic && !paused) fadeTo(level, music.fade ? 700 : VOLUME_GLIDE_MS); else audio.current.volume = level;
  }, [level, key, dynamic]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (music.fade && !clip && !dynamic && key && audio.current) { audio.current.volume = 0; fadeTo(level, FADE_MS); } return () => clearInterval(fader.current); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const getLevel = useRef(channelLevel);
  getLevel.current = channelLevel;
  useEffect(() => {
    const element = audio.current;
    if ((!clip && !dynamic) || paused || !key || !element) return;
    const timer = setInterval(() => {
      if (element.paused) return;
      if (clip) syncClipRef.current(element);
      else element.volume = getLevel.current();
    }, 25);
    return () => clearInterval(timer);
  }, [clip, paused, key, dynamic]);
  const fadingOut = useRef<string | null>(null);
  const nearEnd = () => {
    const element = audio.current; if (clip || dynamic || !music.fade || !element || loop || !key || fadingOut.current === key) return;
    if (Number.isFinite(element.duration) && element.duration - element.currentTime < FADE_MS / 1000) { fadingOut.current = key; fadeTo(0, Math.max(200, (element.duration - element.currentTime) * 1000)); }
  };

  return <>
    <audio ref={audio} loop={loop} preload="auto" aria-hidden="true"
      onTimeUpdate={event => { if (clip && !paused && !event.currentTarget.paused) syncClip(event.currentTarget); else nearEnd(); }}
      onEnded={event => {
        if (clip) { if (!syncClip(event.currentTarget) && !paused) start(event.currentTarget); }
        else if (key && !loop) finishClip();
      }}
      onError={() => {
        // Try each playlist entry at most once until a song actually plays.
        if (sequence || (clip && own)) finishClip();
        else if (key && !loop && ++failures.current < playlist.length) setIndex(value => value + 1);
      }} />
    {caption && target && <p className="music-caption" role="status"><Icon name="music" size={14} /> <strong>{target.title}</strong>{target.credit ? <span className="music-credit"> · {target.credit}</span> : null}</p>}
  </>;
}
