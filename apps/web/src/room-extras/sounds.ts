import { COUNTDOWN_SOUND_SECONDS, EVENT_CUE_MAX_SECONDS, SOUND_MAX_SECONDS, type BuiltinSound, type EventCueSettings, type Sound } from '@party/contracts';
import { whenSoundReady } from './celebrate.js';

// The soundboard's sounds on the screen that plays them. Built-in sounds are made here with the Web Audio
// API (no files); a game's own sounds are songs from its media library, cut off after SOUND_MAX_SECONDS.

type Note = { at: number; frequency: number; length: number; type?: OscillatorType; to?: number | undefined; volume?: number };

function tone(audio: BaseAudioContext, start: number, note: Note) {
  const oscillator = audio.createOscillator(); const gain = audio.createGain(); const at = start + note.at; const volume = note.volume ?? 0.2;
  oscillator.type = note.type ?? 'triangle'; oscillator.frequency.setValueAtTime(note.frequency, at);
  if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to, at + note.length);
  gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
  gain.gain.setValueAtTime(volume, at + Math.max(0.03, note.length - 0.08)); gain.gain.exponentialRampToValueAtTime(0.0001, at + note.length);
  oscillator.connect(gain).connect(audio.destination); oscillator.start(at); oscillator.stop(at + note.length + 0.02);
}
/** Noise shaped by a gain envelope: a drum hit, a crash, applause. */
function noise(audio: BaseAudioContext, start: number, at: number, length: number, volume: number, filter = 2000) {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate); const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
  const source = audio.createBufferSource(); const gain = audio.createGain(); const pass = audio.createBiquadFilter();
  pass.type = 'bandpass'; pass.frequency.value = filter; source.buffer = buffer;
  gain.gain.setValueAtTime(volume, start + at); gain.gain.exponentialRampToValueAtTime(0.0001, start + at + length);
  source.connect(pass).connect(gain).connect(audio.destination); source.start(start + at);
}

const SYNTH: Record<BuiltinSound, (audio: BaseAudioContext, start: number) => void> = {
  fanfare: (audio, start) => [[0, 523.25, 0.14], [0.15, 523.25, 0.14], [0.3, 523.25, 0.14], [0.45, 659.25, 0.5], [0.95, 587.33, 0.16], [1.12, 659.25, 0.16], [1.29, 783.99, 0.8]]
    .forEach(([at, frequency, length]) => tone(audio, start, { at: at!, frequency: frequency!, length: length!, type: 'sawtooth', volume: 0.12 })),
  tada: (audio, start) => { for (const frequency of [523.25, 659.25, 783.99]) tone(audio, start, { at: 0, frequency, length: 0.12 }); for (const frequency of [587.33, 739.99, 880, 1174.66]) tone(audio, start, { at: 0.16, frequency, length: 0.9, volume: 0.14 }); },
  ding: (audio, start) => { tone(audio, start, { at: 0, frequency: 1318.51, length: 1.2, type: 'sine', volume: 0.3 }); tone(audio, start, { at: 0, frequency: 2637, length: 0.6, type: 'sine', volume: 0.08 }); },
  airhorn: (audio, start) => [0, 0.3, 0.6].forEach((at, index) => { for (const frequency of [466, 470]) tone(audio, start, { at, frequency, length: index === 2 ? 0.9 : 0.24, type: 'sawtooth', volume: 0.1 }); }),
  drumroll: (audio, start) => { for (let hit = 0; hit < 30; hit++) noise(audio, start, hit * 0.05, 0.06, 0.25 + hit * 0.01, 900); noise(audio, start, 1.55, 1.2, 0.5, 5000); },
  boing: (audio, start) => { tone(audio, start, { at: 0, frequency: 180, to: 620, length: 0.25, type: 'sine', volume: 0.3 }); tone(audio, start, { at: 0.25, frequency: 620, to: 140, length: 0.5, type: 'sine', volume: 0.3 }); },
  'sad-trombone': (audio, start) => [[0, 392], [0.45, 369.99], [0.9, 349.23], [1.35, 329.63]]
    .forEach(([at, frequency], index) => tone(audio, start, { at: at!, frequency: frequency!, to: index === 3 ? frequency! * 0.94 : undefined, length: index === 3 ? 1.2 : 0.42, type: 'sawtooth', volume: 0.12 })),
  applause: (audio, start) => { for (let clap = 0; clap < 60; clap++) noise(audio, start, clap * 0.04 + Math.random() * 0.03, 0.05, 0.15 + Math.random() * 0.2, 1500 + Math.random() * 1500); },
};

let playing: HTMLAudioElement | null = null;
/** A sound file at an address: a team's own sound, uploaded in the room. */
export type UrlSound = { kind: 'url'; url: string };
/** How long each built-in sound can be heard, its tail included. */
const HEARD_SECONDS: Record<BuiltinSound, number> = { fanfare: 2.1, tada: 1.1, ding: 1.2, airhorn: 1.5, drumroll: 2.75, boing: 0.75, 'sad-trombone': 2.55, applause: 2.5 };
/** How long a file may take to start before what comes after its sound goes on without it. */
const START_WAIT_SECONDS = 4;
/** Plays a sound here (a built-in one as soon as this browser allows sound); `ended` runs once when it is over, or could not play. */
export function playSound(sound: Sound | UrlSound, seconds = SOUND_MAX_SECONDS, start = 0, ended?: () => void): boolean {
  if (sound.kind === 'media' || sound.kind === 'url') {
    playing?.pause();
    const element = new Audio(sound.kind === 'url' ? sound.url : `/api/media/${sound.id}`); playing = element;
    if (start > 0) element.currentTime = start;
    let stop: ReturnType<typeof setTimeout> | undefined;
    let over = false; const finish = () => { if (over) return; over = true; clearTimeout(lost); ended?.(); };
    const lost = setTimeout(finish, (seconds + START_WAIT_SECONDS) * 1000);
    const clear = () => { clearTimeout(stop); finish(); };
    element.addEventListener('playing', () => { stop = setTimeout(() => element.pause(), seconds * 1000); }, { once: true });
    element.addEventListener('ended', clear, { once: true });
    element.addEventListener('pause', clear, { once: true });
    void element.play().catch(clear);
    return true;
  }
  const synth = SYNTH[sound.name];
  whenSoundReady(audio => synth(audio, audio.currentTime + 0.02));
  if (ended) setTimeout(ended, HEARD_SECONDS[sound.name] * 1000);
  return true;
}

/** The shared screen's short cues: the last seconds of a round, its end, the reveal (a right answer) and the winner. */
export type EventCue = 'tick' | 'end' | 'reveal' | 'correct' | 'percussion' | 'winner';
const CUES: Record<EventCue, (audio: BaseAudioContext, start: number) => void> = {
  tick: (audio, start) => noise(audio, start, 0, 0.055, 0.14, 1450),
  end: (audio, start) => {
    noise(audio, start, 0, 0.14, 0.18, 620);
    tone(audio, start, { at: 0, frequency: 165, to: 124, length: 0.22, type: 'sine', volume: 0.12 });
  },
  reveal: (audio, start) => tone(audio, start, { at: 0, frequency: 440, length: 0.24, type: 'sine', volume: 0.13 }),
  correct: (audio, start) => {
    tone(audio, start, { at: 0, frequency: 440, length: 0.18, type: 'sine', volume: 0.11 });
    tone(audio, start, { at: 0.065, frequency: 659.25, length: 0.25, type: 'sine', volume: 0.12 });
  },
  percussion: (audio, start) => { noise(audio, start, 0, 0.10, 0.18, 900); noise(audio, start, 0.10, 0.15, 0.15, 1450); },
  winner: (audio, start) => SYNTH.fanfare(audio, start),
};
export function playCue(cue: EventCue) {
  whenSoundReady(audio => CUES[cue](audio, audio.currentTime + 0.02));
}

/** Sound lists the room sends with its music: a folder cue plays one of its songs at random. */
export type CueFolders = Record<string, { id: string; url: string }[]> | undefined;
/** The moments' sounds that can still be heard here: what follows them (a team's celebration) waits its turn. */
let cuesPlaying = 0;
export const cuePlaying = () => cuesPlaying > 0;
/**
 * One moment's cue (`open` when a scene starts plays nothing by default). An upload plays at most
 * EVENT_CUE_MAX_SECONDS (the countdown's own sound at most its last COUNTDOWN_SOUND_SECONDS); a folder plays one of its
 * sounds at random. `ended` runs once when it is over.
 */
export function playEventCue(cue: EventCue | 'open' | 'scores' | 'finale', choice: EventCueSettings[keyof EventCueSettings], folders?: CueFolders, ended?: () => void) {
  cuesPlaying++; const over = () => { cuesPlaying--; ended?.(); };
  const short = (name?: EventCue) => { if (name) playCue(name); setTimeout(over, name === 'winner' ? HEARD_SECONDS.fanfare * 1000 : name ? 300 : 0); };
  const most = cue === 'tick' ? COUNTDOWN_SOUND_SECONDS : EVENT_CUE_MAX_SECONDS;
  if (typeof choice === 'object') {
    if (choice.kind === 'folder') {
      const list = folders?.[choice.folder] ?? []; const pick = list[Math.floor(Math.random() * list.length)];
      if (pick) playSound({ kind: 'url', url: pick.url }, most, 0, over); else short();
      return;
    }
    playSound(choice, Math.min(choice.length ?? most, most), choice.start, over);
    return;
  }
  switch (choice) {
    case 'off': return short();
    case 'percussion': return short('percussion');
    case undefined:
    case 'default': return short(cue !== 'open' && cue !== 'scores' && cue !== 'finale' ? cue : undefined);
    default: playSound({ kind: 'builtin', name: choice }, undefined, 0, over);
  }
}

// Render only the attack of a built-in effect for repeated wheel peg hits.
export function renderPegSound(choice: BuiltinSound | 'percussion', rate: number) {
  const audio = new OfflineAudioContext(1, Math.ceil(rate * .1), rate);
  if (choice === 'percussion') CUES.percussion(audio, 0);
  else SYNTH[choice](audio, 0);
  return audio.startRendering();
}
