import { useEffect, useRef, useState } from 'react';

import { rumble, screenEffect, soundEffect, type SoundEffect } from './phone-feedback.js';

const SOUND_KEY = 'party_sound';
export const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } };
export const setSound = (on: boolean) => { try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* only a convenience */ } };

let audio: AudioContext | null = null;
/** Phones only allow sound after a tap: the first tap anywhere prepares it. */
export function unlockSound() { try { audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume().catch(() => {}); } catch { audio = null; } }
export const activeSoundContext = () => audio?.state === 'running' && soundOn() ? audio : null;
/**
 * Plays on the sound context once it runs. A new context can still be starting (Firefox starts it a moment after a
 * resume, where Chrome starts it at once): the sound waits for that instead of being dropped.
 */
export function whenSoundReady(play: (context: AudioContext) => void) {
  unlockSound(); const context = audio;
  if (!context || !soundOn()) return;
  if (context.state === 'running') { play(context); return; }
  void context.resume().then(() => { if (context.state === 'running') play(context); }, () => {});
}
/** A short rising chime, made on the phone (no sound files): bigger wins ring a little longer. */
export function playChime(strength: number, effect: SoundEffect = 'chime') {
  if (!soundOn() || !audio || audio.state !== 'running') return;
  const melody = { chime: [392, 523.25, 659.25], arcade: [330, 440, 660, 880], bell: [880, 1174.66, 880, 1318.51] }[effect];
  const soft = effect === 'chime';
  const notes = melody.slice(0, soft ? (strength > 1 ? 3 : 2) : strength > 1 ? 4 : 3); const start = audio.currentTime;
  notes.forEach((frequency, index) => {
    const oscillator = audio!.createOscillator(); const gain = audio!.createGain(); const at = start + index * 0.08;
    oscillator.type = effect === 'arcade' ? 'triangle' : 'sine'; oscillator.frequency.value = frequency;
    const length = soft ? 0.21 : 0.45;
    gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(soft ? 0.13 : 0.22, at + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(audio!.destination); oscillator.start(at); oscillator.stop(at + length + 0.05);
  });
}

/**
 * "+10" with confetti and a chime when this player's points for a round are
 * shown. Once per round. Players who ask for less motion get the number
 * without confetti; the sound follows the phone's sound setting in the dock.
 */
export function PointsCelebration({ roundId, points, label, customizable }: { roundId: string | null; points: number | null; label: string; customizable: boolean }) {
  const [shown, setShown] = useState<{ round: string; points: number; label: string } | null>(null); const done = useRef(new Set<string>());
  const effect = customizable ? screenEffect() : 'confetti';
  useEffect(() => {
    if (!roundId || !points || points <= 0 || done.current.has(roundId)) return;
    done.current.add(roundId); setShown({ round: roundId, points, label }); playChime(points >= 10 ? 2 : 1, customizable ? soundEffect() : 'chime');
    rumble([30, 40, 60]);
    const timer = setTimeout(() => setShown(null), 2600); return () => clearTimeout(timer);
  }, [roundId, points, customizable]); // eslint-disable-line react-hooks/exhaustive-deps -- the label belongs to these points
  if (!shown) return null;
  return <div className={`celebration celebration-${effect}`} aria-hidden="true">
    {effect === 'confetti' && <div className="confetti">{Array.from({ length: 28 }, (_, index) => <i key={index} style={{ '--x': `${(index * 37) % 100}%`, '--delay': `${(index % 7) * 60}ms`, '--hue': `${(index * 47) % 360}` } as React.CSSProperties} />)}</div>}
    {/* The number it started with: the round may move on (or the game end) while it shows. */}
    <p className="celebration-points">+{shown.label}</p>
  </div>;
}
