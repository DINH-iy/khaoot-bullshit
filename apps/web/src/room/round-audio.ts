import { useEffect, useRef } from 'react';
import type { RoundGraphic } from '@party/contracts';
import { activeSoundContext, soundOn, whenSoundReady } from '../room-extras/celebrate.js';

// elf.mp3 mixes six footsteps and three laughs from two CC0 recordings.
// xkeril https://freesound.org/people/xkeril/sounds/611277/
// canucklovingbrit https://freesound.org/people/canucklovingbrit/sounds/110641/
import elf from './scores/elf.mp3';
import romania from './scores/romania.mp3';
import premiere from './scores/premiere.mp3';
import panels from './scores/panels.mp3';
import horizon from './scores/horizon.mp3';
import allStar from './scores/all-star.mp3';
import swamp from './scores/swamp.mp3';
import jungle from './scores/jungle.mp3';
import christmas from './scores/christmas.mp3';
import birthday from './scores/birthday.mp3';
import beams from './scores/beams.mp3';
import curtain from './scores/curtain.mp3';
import lamp from './scores/lamp.mp3';
import tube from './scores/tube.mp3';
import impact from './scores/impact.mp3';
import bloom1 from './scores/bloom1.mp3';
import bloom2 from './scores/bloom2.mp3';
import bloom3 from './scores/bloom3.mp3';
import warp from './scores/warp.mp3';
import vinyl from './scores/vinyl.mp3';

const blooms = [bloom1, bloom2, bloom3];
// The short samples of each entrance (the long song of swamp and snowglobe streams and is not among them).
const SAMPLES: Partial<Record<RoundGraphic | 'beams', readonly string[]>> = {
  swamp: [swamp], snowglobe: [swamp], premiere: [premiere], panels: [panels], horizon: [horizon], elf: [elf], romania: [romania],
  jungle: [jungle], christmas: [christmas], birthday: [birthday], beams: [beams], spotlight: [curtain, lamp], slam: [impact],
  neon: [tube], warp: [warp], vinyl: [vinyl], newyear: blooms,
};
// The files as they came in, until they are decoded: fetched ahead, so an entrance only waits for the decoding.
const fetched = new Map<string, Promise<ArrayBuffer | null>>();
function bytes(url: string) {
  let data = fetched.get(url);
  if (!data) {
    data = fetch(url).then(response => response.ok ? response.arrayBuffer() : null).catch(() => null);
    data.then(result => { if (!result) fetched.delete(url); }, () => {});
    fetched.set(url, data);
  }
  return data;
}
const decoded = new Map<string, Promise<AudioBuffer | null>>();
function load(audio: AudioContext, url: string) {
  const cached = decoded.get(url);
  if (cached) return cached;
  const buffer = bytes(url).then(data => { if (!data) throw new Error('not loaded'); return audio.decodeAudioData(data.slice(0)); })
    .then(result => { fetched.delete(url); return result; })
    .catch(() => { decoded.delete(url); return null; });
  decoded.set(url, buffer);
  return buffer;
}

/**
 * Gets the entrances' sounds ready ahead, so the first one plays from its start instead of clipped: every short sample
 * is fetched (about 1 MB), and those of `graphics` are decoded too once the sound context runs (decoded sound is large:
 * only the entrances that will play). Safe to call again; each file is fetched and decoded once.
 */
export function warmRoundAudio(graphics: Iterable<RoundGraphic | 'beams' | null | undefined> = []) {
  for (const urls of Object.values(SAMPLES)) for (const url of urls) if (!decoded.has(url)) void bytes(url);
  const audio = activeSoundContext(); if (!audio) return;
  for (const graphic of graphics) if (graphic) for (const url of SAMPLES[graphic] ?? []) void load(audio, url);
}
/**
 * `warmRoundAudio` while `enabled`, again when `graphics` change (the entrances the room will play, as a stable key
 * such as the joined names) and once the sound context starts running (after the first tap or click).
 */
export function useWarmRoundAudio(enabled: boolean, graphics: readonly (RoundGraphic | 'beams' | null | undefined)[] = []) {
  const key = graphics.filter(Boolean).join(' ');
  useEffect(() => {
    if (!enabled) return;
    const list = key ? key.split(' ') as (RoundGraphic | 'beams')[] : [];
    warmRoundAudio(list);
    if (activeSoundContext() || !soundOn()) return;
    // The context starts on a tap (room-extras/celebrate.tsx): then the chosen entrances are decoded.
    const started = () => { if (activeSoundContext()) { warmRoundAudio(list); stop(); } };
    const stop = () => { for (const event of ['pointerdown', 'keydown'] as const) window.removeEventListener(event, later, true); };
    const later = () => { setTimeout(started, 250); };
    for (const event of ['pointerdown', 'keydown'] as const) window.addEventListener(event, later, true);
    return stop;
  }, [enabled, key]);
}

type Parts = { title: boolean; digits: number; name: boolean; text: boolean };
export type FireworkCue = (kind: 'launch' | 'burst', x: number) => void;

const buffers = new WeakMap<AudioContext, AudioBuffer>();
function noiseBuffer(audio: AudioContext) {
  const saved = buffers.get(audio);
  if (saved) return saved;
  const buffer = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  buffers.set(audio, buffer);
  return buffer;
}

// One bus per entrance. Stopping a replay cuts even the cues already scheduled on the audio clock.
// The entrance's whole sound runs through one bus at this level, times the host's volume (room setting `entranceVolume`).
const BUS_LEVEL = .7;
function entrance(audio: AudioContext, graphic: RoundGraphic | 'beams', parts: Parts, elapsed: number, volume = 1) {
  const bus = audio.createGain();
  bus.gain.value = BUS_LEVEL * volume;
  bus.connect(audio.destination);
  const sources = new Set<AudioScheduledSourceNode>();
  const start = audio.currentTime - elapsed;

  function voice(at: number, duration: number, hz: number, end: number, level: number,
    type: OscillatorType | 'noise' = 'sine', attack = .004, pan = 0) {
    if (start + at < audio.currentTime - .075) return;
    const time = Math.max(audio.currentTime, start + at);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    const stereo = audio.createStereoPanner();
    stereo.pan.value = pan;
    gain.connect(stereo).connect(bus);
    let source: AudioScheduledSourceNode;
    if (type === 'noise') {
      const hiss = audio.createBufferSource();
      hiss.buffer = noiseBuffer(audio);
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(hz, time);
      filter.frequency.exponentialRampToValueAtTime(end, time + duration);
      hiss.connect(filter).connect(gain);
      hiss.start(time, Math.random() * (4 - duration));
      source = hiss;
    } else {
      const oscillator = audio.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(hz, time);
      oscillator.frequency.exponentialRampToValueAtTime(end, time + duration);
      oscillator.connect(gain);
      oscillator.start(time);
      source = oscillator;
    }
    sources.add(source);
    source.onended = () => sources.delete(source);
    source.stop(time + duration);
  }

  let stopped = false;
  function sample(url: string, at: number, volume: number, rate = 1, pan = 0) {
    void load(audio, url).then(buffer => {
      if (!buffer || stopped) return;
      const time = start + at;
      // Preserve timing on a cold cache, without joining a short transient halfway through.
      const offset = Math.max(0, audio.currentTime - time - .06) * rate;
      if (offset >= buffer.duration) return;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      const gain = audio.createGain();
      gain.gain.value = volume;
      const stereo = audio.createStereoPanner();
      stereo.pan.value = pan;
      source.connect(gain).connect(stereo).connect(bus);
      sources.add(source);
      source.onended = () => sources.delete(source);
      source.start(Math.max(time, audio.currentTime), offset);
    });
  }

  // Stream the full track so the short-effect cache doesn't retain minutes of decoded PCM.
  let song: HTMLAudioElement | undefined;
  if (graphic === 'swamp' || graphic === 'snowglobe') {
    if (graphic === 'snowglobe') {
      voice(2.78, .54, 620, 2800, .22, 'noise', .12);
      for (const at of [3.42, 3.73, 4.04, 4.35]) voice(at, .27, 1700, 620, .16, 'noise', .065);
      [784, 988, 1175, 1568, 1976, 2349].forEach((hz, i) => voice(4.52 + i * .073, 1.4, hz, hz, .14));
    }
    sample(swamp, 0, .4);
    song = new Audio(allStar);
    const music = audio.createGain();
    music.gain.value = .55;
    audio.createMediaElementSource(song).connect(music).connect(bus);
    void song.play().catch(() => { /* The splash still plays if media playback is blocked. */ });
  }
  else if (graphic === 'premiere') sample(premiere, 0, .66);
  else if (graphic === 'panels') sample(panels, 0, .65);
  else if (graphic === 'horizon') sample(horizon, 0, .69);
  else if (graphic === 'elf') sample(elf, 0, .94);
  else if (graphic === 'romania') sample(romania, 0, .94);
  else if (graphic === 'orbit') {
    // A low swell follows the pass, then two telemetry pings resolve into a chord.
    voice(0, 3.9, 55, 82.4, .25, 'sine', .82);
    voice(.05, 2.55, 630, 95, .34, 'noise', .88, -.55);
    voice(.45, 2.65, 1300, 140, .22, 'noise', .68, .62);
    voice(.33, 2.1, 260, 74, .11, 'triangle', .52);
    for (const [at, hz] of [[1.32, 988], [1.53, 1318]] as const) {
      voice(at, .67, hz, hz, .093, 'sine', .016, .35);
      voice(at + .22, .76, hz, hz, .024, 'sine', .012, -.42);
    }
    for (const hz of [82.41, 164.81, 246.94, 369.99, 415.3]) {
      voice(1.58, 3.7, hz * .995, hz, .095, 'sine', .42);
    }
  }
  else if (graphic === 'jungle') sample(jungle, .02, .54);
  else if (graphic === 'christmas') sample(christmas, .02, .48);
  else if (graphic === 'birthday') sample(birthday, .02, .6);
  else if (graphic === 'beams') sample(beams, .02, .65);
  else if (graphic === 'spotlight') {
    // The two layers pull apart, then the lamp follows the 1.30, 1.54, 1.81 and 1.90 s flickers.
    sample(curtain, .04, .36, 1.04, -.72);
    sample(curtain, .075, .36, .96, .72);
    sample(lamp, 1.3, .24);
  } else if (graphic === 'slam') {
    voice(.03, .44, 2300, 125, .44, 'noise', .385);
    sample(impact, .45, .89);
  } else if (graphic === 'neon') {
    // The ballast rings through the metal housing. Each tube has a slightly different resonance.
    sample(tube, .29, .56, .8);
    if (parts.title) sample(tube, .67, .33, 1.08, -.2);
    for (let i = 0; i < parts.digits; i++) sample(tube, 1.284 + i * .21, .5, .92 + i * .065);
    if (parts.name) sample(tube, 2.05, .34, 1.03, .18);
    if (parts.text) sample(tube, 2.705, .29, .96);
  } else if (graphic === 'film') {
    // Let the projector coast to a stop under the title, with no closing click.
    for (let i = 0; i < 72; i++) {
      const fade = Math.min(1, (72 - i) / 9);
      voice(i / 24, .036, i % 4 ? 1560 : 810, 410, (i % 4 ? .065 : .16) * fade, 'noise', .002);
    }
    for (const at of [0, 1, 2]) voice(at, .17, 1000, 1000, .105, 'sine', .02);
  } else if (graphic === 'arcade') {
    // Water pops as the line snaps up, then a short lute and recorder flourish.
    voice(.64, .48, 2800, 530, .13, 'noise', .045, .65);
    for (const [i, hz] of [420, 710, 530].entries()) voice(.68 + i * .08, .14, hz, hz * 1.74, .11, 'sine', .016, .6);
    for (const [i, hz] of [294, 440, 587, 740, 659, 494, 554, 587].entries()) {
      const at = 1.13 + i * .16 + (i >= 4 ? .16 : 0);
      voice(at, i === 7 ? 1.54 : .69, hz, hz, .14, 'sine', .036);
      voice(at, .42, hz * 2, hz * 2, .037, 'triangle', .012);
      voice(at + .18, .64, hz, hz, .026, 'sine', .04, -.32);
    }
    for (const [i, bass] of [147, 196, 110, 147].entries()) {
      voice(1.13 + i * .42, 1.14, bass, bass, .15, 'triangle', .012);
      voice(1.19 + i * .42, .94, bass * 1.5, bass * 1.5, .08, 'sine', .018);
    }
  } else if (graphic === 'warp') sample(warp, .035, .66);
  else if (graphic === 'vinyl') sample(vinyl, .035, .55);
  else if (graphic === 'newyear') for (const url of blooms) void load(audio, url);

  let index = Math.floor(Math.random() * blooms.length);
  const firework: FireworkCue = (kind, x) => {
    const at = audio.currentTime - start;
    const pan = x * 2 - 1;
    if (kind === 'launch') {
      voice(at, .86, 230, 1600, .12, 'noise', .24, pan);
    } else {
      sample(blooms[index++ % blooms.length]!, at + .055, .61, .9 + Math.random() * .23, pan * .72);
    }
  };
  return { firework, setVolume(next: number) { if (!stopped) bus.gain.setTargetAtTime(BUS_LEVEL * next, audio.currentTime, .05); }, stop() {
    stopped = true;
    song?.pause();
    bus.gain.setTargetAtTime(0, audio.currentTime, .005);
    for (const source of sources) source.stop(audio.currentTime + .025);
    setTimeout(() => bus.disconnect(), 35);
  } };
}

/** `volume`: the host's level for the entrance (0 to 1); changing it while the entrance plays follows at once. */
export function useRoundAudio(graphic: RoundGraphic | 'beams', enabled: boolean, { title, digits, name, text }: Parts, volume = 1) {
  const firework = useRef<FireworkCue | null>(null);
  const mounted = useRef(performance.now());
  const playing = useRef<ReturnType<typeof entrance> | undefined>(undefined);
  const level = useRef(volume); level.current = volume;
  useEffect(() => { playing.current?.setVolume(volume); }, [volume]);
  useEffect(() => {
    if (!enabled) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || !soundOn()) return;
    let cancelled = false;
    let current: ReturnType<typeof entrance> | undefined;
    const stop = () => {
      cancelled = true;
      firework.current = null;
      playing.current = undefined;
      current?.stop();
      current = undefined;
    };
    motion.addEventListener('change', stop);
    whenSoundReady(audio => {
      const elapsed = (performance.now() - mounted.current) / 1000;
      if (cancelled || elapsed > 4 || !soundOn()) return;
      current = entrance(audio, graphic, { title, digits, name, text }, elapsed, level.current);
      playing.current = current;
      firework.current = current.firework;
    });
    return () => { motion.removeEventListener('change', stop); stop(); };
  }, [enabled, graphic, title, digits, name, text]);
  return firework;
}
