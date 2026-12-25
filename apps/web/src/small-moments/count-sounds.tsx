import { useEffect, useRef } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { whenSoundReady } from '../room-extras/celebrate.js';

/** When 3, 2, 1 of this scene ends: before a question, or before a minigame starts. */
export function countUntil(state: RoomSnapshot): string | null {
  const stage = state.view.stage; if (!stage || state.view.status !== 'RUNNING' || stage.status !== 'ACTIVE' || stage.explain || stage.step || stage.teams?.forming) return null;
  return stage.kind === 'collect' ? stage.countdownUntil ?? null : stage.kind === 'minigame' ? stage.minigame?.startsAt ?? null : null;
}
/** A short tone per number, higher each time, and the 1 a little longer. */
function play(second: number) {
  whenSoundReady(audio => {
    const start = audio.currentTime + .02; const long = second === 1 ? .5 : .2; const oscillator = audio.createOscillator(); const gain = audio.createGain();
    oscillator.type = 'triangle'; oscillator.frequency.value = [783.99, 587.33, 440][second - 1] ?? 392;
    gain.gain.setValueAtTime(.0001, start); gain.gain.exponentialRampToValueAtTime(.2, start + .02); gain.gain.exponentialRampToValueAtTime(.0001, start + long);
    oscillator.connect(gain).connect(audio.destination); oscillator.start(start); oscillator.stop(start + long + .02);
  });
}
/** The sound of 3, 2, 1 on the screen that plays the room's sounds, unless the room or the scene has its countdown sounds off. */
export function CountSounds({ state, offset }: { state: RoomSnapshot; offset: number }) {
  const until = countUntil(state); const own = state.view.music?.scene.cues?.tick; const cue = own !== undefined && own !== 'default' ? own : state.settings.eventCues?.tick;
  const on = state.settings.eventSounds !== false && cue !== 'off'; const last = useRef('');
  useEffect(() => {
    if (!on || !until) return; const end = Date.parse(until);
    const timer = setInterval(() => {
      const left = Math.ceil((end - (Date.now() + offset)) / 1000); if (left < 1) { clearInterval(timer); return; }
      const key = `${until}:${left}`; if (last.current !== key) { last.current = key; play(left); }
    }, 50);
    return () => clearInterval(timer);
  }, [on, until, offset]);
  return null;
}
