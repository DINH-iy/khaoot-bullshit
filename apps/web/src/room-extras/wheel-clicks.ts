import { EVENT_CUE_MAX_SECONDS, sceneMediaUrl, type EventCueChoice, type EventCueSettings } from '@party/contracts';
import { playEventCue, renderPegSound, type CueFolders } from './sounds.js';
import { activeSoundContext, soundOn, whenSoundReady } from './celebrate.js';

export function wheelAngle(disc: HTMLElement) {
  const matrix = new DOMMatrix(getComputedStyle(disc).transform);
  return (Math.atan2(matrix.b, matrix.a) * 180 / Math.PI + 360) % 360;
}

export const wheelDefaults = { wheelClick: 'percussion', wheelWin: 'off' } as const;

export type WheelAudio = { cues?: EventCueSettings | undefined; folders?: CueFolders };

/**
 * The wheel's sounds: the scene's own choice for each (its Music & sounds), else the game's (owner, 17 Dec 2026: a
 * landing sound set on the wheel scene never played, because only the game's were read).
 */
export function wheelCues(game: EventCueSettings | undefined, scene: EventCueSettings | undefined): EventCueSettings | undefined {
  const own = (key: 'wheelClick' | 'wheelWin') => scene?.[key] !== undefined && scene[key] !== 'default' ? { [key]: scene[key] } : {};
  const merged = { ...game, ...own('wheelClick'), ...own('wheelWin') };
  return Object.keys(merged).length ? merged : undefined;
}

export function wheelLanded(choice?: EventCueChoice, folders?: CueFolders) {
  if (document.hidden || !soundOn()) return;
  playEventCue('winner', !choice || choice === 'default' ? wheelDefaults.wheelWin : choice, folders);
}

// Prepare short uploads during the spin on the same unlocked context as the
// clicks. Starting a new media element at landing can be blocked in a frame.
export function prepareWheelWin(choice: EventCueChoice | undefined, signal: AbortSignal) {
  if (typeof choice !== 'object' || choice.kind !== 'media') return;
  let clip: AudioBuffer | undefined;
  whenSoundReady(audio => {
    if (signal.aborted) return;
    void fetch(sceneMediaUrl(choice.id), { signal }).then(async response => {
      // Stream long tracks through the regular player instead of decoding them in memory.
      if (!response.ok || Number(response.headers.get('content-length')) > 5 * 1024 * 1024) {
        await response.body?.cancel();
        return;
      }
      const bytes = await response.arrayBuffer();
      if (!signal.aborted) clip = await audio.decodeAudioData(bytes);
    }).catch(() => { /* Keep normal media playback as a fallback. */ });
  });
  return () => {
    const audio = activeSoundContext();
    if (signal.aborted || document.hidden || !soundOn()) return;
    if (!clip || !audio) return wheelLanded(choice);
    const source = audio.createBufferSource();
    source.buffer = clip;
    source.connect(audio.destination);
    source.start(0, choice.start ?? 0, choice.length ?? EVENT_CUE_MAX_SECONDS);
  };
}

// Decode once per spin. Replaying a full soundboard clip for every peg would
// overlap dozens of long sounds, so take just the first 100 ms and taper it.
async function pegSample(audio: AudioContext, choice: EventCueChoice, folders: CueFolders, signal?: AbortSignal) {
  if (choice === 'off') return;
  if (choice === 'default') choice = wheelDefaults.wheelClick;
  let sample: AudioBuffer;
  let offset = 0;
  if (typeof choice === 'string') sample = await renderPegSound(choice, audio.sampleRate);
  else {
    const list = choice.kind === 'folder' ? folders?.[choice.folder] : undefined;
    const url = choice.kind === 'media' ? sceneMediaUrl(choice.id) : list?.[Math.floor(Math.random() * list.length)]?.url;
    if (!url) return;
    const response = await fetch(url, signal ? { signal } : {});
    if (!response.ok) return;
    sample = await audio.decodeAudioData(await response.arrayBuffer());
    if (choice.kind === 'media') offset = Math.floor((choice.start ?? 0) * sample.sampleRate);
  }
  const length = Math.min(Math.floor(sample.sampleRate * .1), sample.length - offset);
  if (length <= 0) return;
  const clip = audio.createBuffer(1, length, sample.sampleRate);
  const data = clip.getChannelData(0);
  data.set(sample.getChannelData(0).subarray(offset, offset + length));
  for (let i = 0; i < length; i++) data[i] = data[i]! * Math.min(1, (length - i) / (.01 * sample.sampleRate));
  return clip;
}

export function previewWheelClick(choice?: EventCueChoice, folders?: CueFolders) {
  if (choice === 'off') return;
  whenSoundReady(audio => {
    const play = (buffer?: AudioBuffer) => {
      if (!buffer) return;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      source.start();
    };
    void pegSample(audio, choice ?? 'default', folders).then(play, () => {});
  });
}

// Follow the displayed angle so CSS spins and editor boosts share the same timing.
// Collapse missed boundaries into one click on slow frames or very dense wheels.
export function trackWheelClicks(disc: HTMLElement, count: number, animation: Animation, { cues, folders }: WheelAudio = {}, announce = true) {
  const controller = new AbortController();
  const landed = (announce && prepareWheelWin(cues?.wheelWin, controller.signal))
    || (() => wheelLanded(cues?.wheelWin, folders));
  if (announce) animation.addEventListener('finish', landed, { once: true });
  // The pointer follows the pegs even when sound is muted or blocked.
  const pointer = disc.parentElement?.querySelector<HTMLElement>('.wheel-pointer');
  let bounce: Animation | undefined;
  let strike: AudioBuffer | undefined;
  if (cues?.wheelClick !== 'off') whenSoundReady(audio => {
    if (controller.signal.aborted) return;
    void pegSample(audio, cues?.wheelClick ?? 'default', folders, controller.signal)
      .then(buffer => { strike = buffer; }, () => { /* An unavailable or cancelled clip stays silent. */ });
  });

  const sector = () => Math.floor(wheelAngle(disc) * count / 360);
  let previous = sector();
  let last = -Infinity;
  function tick(now: number) {
    if (animation.playState !== 'running' || !disc.isConnected) return;
    const current = sector();
    if (current !== previous && now - last >= 24 && !document.hidden) {
      const speed = Math.min(1, 70 / (now - last));
      bounce?.cancel();
      bounce = pointer?.animate([
        { transform: `rotate(${-18 - speed * 15}deg)` },
        { transform: 'rotate(7deg)', offset: .48 },
        { transform: 'rotate(-3deg)', offset: .75 },
        { transform: 'rotate(0deg)' },
      ], { duration: 175 - speed * 100, easing: 'ease-out' });
      const audio = strike && activeSoundContext();
      if (strike && audio) {
        const source = audio.createBufferSource();
        source.buffer = strike;
        source.playbackRate.value = .91 + speed * .12 + Math.random() * .06;
        source.connect(audio.destination);
        source.start();
      }
      last = now;
    }
    previous = current;
    frame = requestAnimationFrame(tick);
  }
  let frame = requestAnimationFrame(tick);
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    bounce?.cancel();
    animation.removeEventListener('finish', landed);
  };
}
