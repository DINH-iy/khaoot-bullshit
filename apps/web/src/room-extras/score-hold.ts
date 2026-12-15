import { useEffect, useRef, useState } from 'react';
import type { BuiltinSound, EventCueChoice, EventCueSettings, RoomSnapshot } from '@party/contracts';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * A sound before a scoreboard (owner, 15 Dec 2026): the Scoreboard moment plays when a scoreboard comes up, and the
 * scoreboard waits until it has built up: a Drumroll lets the rows in on its crash. A built-in sound waits for its own
 * build-up, a library sound for its trimmed length, anything else (a whole file, one from a folder) for
 * UNKNOWN_HOLD_SECONDS; every screen works this out the same way, so the phones show the scores with the shared screen.
 */
const BUILTIN_HOLD: Record<BuiltinSound, number> = {
  drumroll: 1.55, fanfare: 1.3, 'sad-trombone': 1.35, applause: 1.5, airhorn: 0.6, tada: 0.2, ding: 0.3, boing: 0.5,
};
export const UNKNOWN_HOLD_SECONDS = 3;
/** The longest a scoreboard waits, whatever the sound. */
export const MAX_HOLD_SECONDS = 6;

/** How long the scoreboard waits for this sound; 0 when the moment is silent. */
export function holdSeconds(choice: EventCueChoice | undefined): number {
  if (choice === undefined || choice === 'default' || choice === 'off') return 0;
  if (choice === 'percussion') return 0.25;
  if (typeof choice === 'string') return BUILTIN_HOLD[choice];
  if (choice.kind === 'media' && choice.length) return Math.min(choice.length, MAX_HOLD_SECONDS);
  return UNKNOWN_HOLD_SECONDS;
}

/** The scoreboard on screen now, if any: a Scoreboard scene, or the Scoreboard step after a scene's reveal. */
export function scoreboardKey(stage: Stage | null | undefined): string | null {
  if (!stage) return null;
  if (stage.kind === 'scoreboard' && stage.status === 'ACTIVE') return `scene:${stage.id}`;
  if (stage.step?.side === 'after' && stage.step.name === 'scores') return `step:${stage.id}`;
  return null;
}

/** The Scoreboard moment's sound: the scene's own choice, else the game's (as every moment sound). */
export function scoresCue(state: RoomSnapshot): EventCueChoice | undefined {
  const own: EventCueSettings | undefined = state.view.music?.scene.cues;
  const mine = own?.scores;
  return mine !== undefined && mine !== 'default' ? mine : state.settings.eventCues?.scores;
}

/** The Winner moment's sound (the game ending, the end screen coming up): the last scene's own choice, else the game's. */
export function winnerCue(state: RoomSnapshot): EventCueChoice | undefined {
  const mine = state.view.music?.scene.cues?.winner;
  return mine !== undefined && mine !== 'default' ? mine : state.settings.eventCues?.winner;
}

/** What waits for a sound now: the scoreboard on screen, or the end screen once the game has finished (`finale`). */
export function holdKey(state: RoomSnapshot): string | null {
  return state.view.status === 'FINISHED' ? 'finale' : scoreboardKey(state.view.stage);
}

/**
 * Whether the scoreboard that just came up (or the end screen, owner 15 Dec 2026: it waits for the Winner sound the
 * author chose; the standard fanfare does not hold it) still waits for its sound. Only a scoreboard that comes up while this screen
 * watches waits (one already showing when the page opens shows at once, as no sound plays for it either).
 */
export function useScoreHold(state: RoomSnapshot | null | undefined): boolean {
  const key = state ? holdKey(state) : null;
  const seconds = !state || state.settings.eventSounds === false ? 0 : state.view.status === 'RUNNING' ? holdSeconds(scoresCue(state)) : state.view.status === 'FINISHED' ? holdSeconds(winnerCue(state)) : 0;
  const seen = useRef<string | null | undefined>(undefined);
  const [held, setHeld] = useState<string | null>(null);
  useEffect(() => {
    const first = seen.current === undefined; const changed = seen.current !== key; seen.current = key;
    if (first || !changed || !key || seconds <= 0) { if (key !== held) setHeld(null); return; }
    setHeld(key);
    const timer = setTimeout(() => setHeld(current => current === key ? null : current), seconds * 1000);
    return () => clearTimeout(timer);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return held !== null && held === key;
}
