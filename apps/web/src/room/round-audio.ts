import { useEffect, useRef } from 'react';
import type { RoundGraphic } from '@party/contracts';
import { soundOn, whenSoundReady } from '../room-extras/celebrate.js';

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
const decoded = new Map<string, Promise<AudioBuffer | null>>();
function load(audio: AudioContext, url: string) {
  const cached = decoded.get(url);
  if (cached) return cached;
  const buffer = fetch(url).then(response => response.arrayBuffer()).then(data => audio.decodeAudioData(data))
    .catch(() => { decoded.delete(url); return null; });
  decoded.set(url, buffer);
  return buffer;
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
function entrance(audio: AudioContext, graphic: RoundGraphic | 'beams', parts: Parts, elapsed: number) {
  const bus = audio.createGain();
  bus.gain.value = .7;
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
  if (graphic === 'swamp') {
    sample(swamp, 0, .4);
    song = new Audio(allStar);
    const music = audio.createGain();
    music.gain.value = .55;
    audio.createMediaElementSource(song).connect(music).connect(bus);
    void song.play().catch(() => { /* The splash still plays if media playback is blocked. */ });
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
    for (const [i, hz] of [523, 659, 784, 1047, 784, 1047, 1319, 1568].entries()) {
      const at = .12 + i * .16;
      voice(at, i === 7 ? .55 : .18, hz, hz, .075, 'square');
      voice(at, .32, hz / 4, hz / 4, .14, 'triangle');
      voice(at + .22, .25, hz, hz, .024, 'square', .005, .55);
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
  return { firework, stop() {
    stopped = true;
    song?.pause();
    bus.gain.setTargetAtTime(0, audio.currentTime, .005);
    for (const source of sources) source.stop(audio.currentTime + .025);
    setTimeout(() => bus.disconnect(), 35);
  } };
}

export function useRoundAudio(graphic: RoundGraphic | 'beams', enabled: boolean, { title, digits, name, text }: Parts) {
  const firework = useRef<FireworkCue | null>(null);
  const mounted = useRef(performance.now());
  useEffect(() => {
    if (!enabled) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || !soundOn()) return;
    let cancelled = false;
    let current: ReturnType<typeof entrance> | undefined;
    const stop = () => {
      cancelled = true;
      firework.current = null;
      current?.stop();
      current = undefined;
    };
    motion.addEventListener('change', stop);
    whenSoundReady(audio => {
      const elapsed = (performance.now() - mounted.current) / 1000;
      if (cancelled || elapsed > 4 || !soundOn()) return;
      current = entrance(audio, graphic, { title, digits, name, text }, elapsed);
      firework.current = current.firework;
    });
    return () => { motion.removeEventListener('change', stop); stop(); };
  }, [enabled, graphic, title, digits, name, text]);
  return firework;
}
