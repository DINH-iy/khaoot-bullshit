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

/** The sound before the end screen (the game ending): the last scene's own choice, else the game's. */
export function finaleCue(state: RoomSnapshot): EventCueChoice | undefined {
  const mine = state.view.music?.scene.cues?.finale;
  return mine !== undefined && mine !== 'default' ? mine : state.settings.eventCues?.finale;
}

/** What waits for a sound now: the scoreboard on screen, or the end screen once the game has finished (`finale`). */
export function holdKey(state: RoomSnapshot): string | null {
  return state.view.status === 'FINISHED' ? 'finale' : scoreboardKey(state.view.stage);
}

/**
 * Whether the scoreboard that just came up (or the end screen, owner 15 Dec 2026: it waits for the sound before the end
 * screen, then the Winner sound plays as it shows) still waits for its sound. Only a scoreboard that comes up while this screen
 * watches waits (one already showing when the page opens shows at once, as no sound plays for it either).
 */
export function useScoreHold(state: RoomSnapshot | null | undefined): boolean {
  const key = state ? holdKey(state) : null;
  const seconds = !state || state.settings.eventSounds === false ? 0 : state.view.status === 'RUNNING' ? holdSeconds(scoresCue(state)) : state.view.status === 'FINISHED' ? holdSeconds(finaleCue(state)) : 0;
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

/** The sound at a round's reveal: the scene's own choice, else the game's, else the room's reveal sound (as EventSounds plays it). */
export function revealCue(state: RoomSnapshot): EventCueChoice | undefined {
  const mine = state.view.music?.scene.cues?.reveal;
  if (mine !== undefined && mine !== 'default') return mine;
  const revealSound = state.settings.revealSound ?? 'soft';
  return state.settings.eventCues?.reveal ?? (revealSound === 'soft' ? 'default' : revealSound);
}

/** How long a revealed round waits for its sound (owner, 21 Dec 2026: a reveal waits for its sound, as a scoreboard does). */
export function revealHoldSeconds(state: RoomSnapshot): number {
  return state.settings.eventSounds === false || state.view.status !== 'RUNNING' ? 0 : holdSeconds(revealCue(state));
}

const later = (time: string, ms: number) => new Date(Date.parse(time) + ms).toISOString();
/**
 * A revealed round's own clocks (result cards on a timer, the dots counting up, a map round's pins dropping in) start once its sound has built up, on
 * every screen alike, also on one that opened after the reveal: the first card is not cut short by the wait.
 */
export function afterRevealSound(state: RoomSnapshot): RoomSnapshot {
  const stage = state.view.stage; const ms = stage?.revealed ? revealHoldSeconds(state) * 1000 : 0;
  if (!stage || ms <= 0) return state;
  const answer = stage.reveal?.answer;
  const cards = stage.resultCards ? { ...stage.resultCards, revealedAt: later(stage.resultCards.revealedAt, ms) } : stage.resultCards;
  const dots = answer?.kind === 'minigame' && answer.dotReveal ? { ...answer, dotReveal: { ...answer.dotReveal, startedAt: later(answer.dotReveal.startedAt, ms) } } : answer;
  // Only the map's reveal as it began with the answers: a step the host presses afterwards has no sound to wait for.
  const geo = stage.geoReveal && stage.geoReveal.since === stage.reveal?.at ? { ...stage.geoReveal, since: later(stage.geoReveal.since, ms) } : stage.geoReveal;
  if (cards === stage.resultCards && dots === answer && geo === stage.geoReveal) return state;
  const reveal = stage.reveal && dots !== answer ? { ...stage.reveal, answer: dots! } : stage.reveal;
  return { ...state, view: { ...state.view, stage: { ...stage, ...(cards ? { resultCards: cards } : {}), ...(geo ? { geoReveal: geo } : {}), reveal } } };
}

/** Whether this screen shows what the room shows: the shared screen, the phones, and the host's screen when there is no shared screen. */
const showsTheRoom = (state: RoomSnapshot) => state.role !== 'host' || (!state.displayConnected && !state.remote);

/**
 * While a round's reveal sound builds up (a drumroll before the answer), this screen keeps showing the room as it was just
 * before the reveal: the answer, the points, the standings and a winning team's celebration come in on its crash, all at once
 * and on every screen alike. Worked out as the screen draws, so nothing shows the revealed round for a moment first. Only a
 * reveal this screen watches waits; the host's own screen (with a shared screen elsewhere) shows it at once.
 */
export type RevealTrack = { before: RoomSnapshot | null; decided: string | null; until: number };
/** One look at the room as this screen draws it (it keeps what it has seen in `track`): what to show, and whether a reveal waits. */
export function revealHoldAt(track: RevealTrack, snapshot: RoomSnapshot | null | undefined, now: number): { shown: RoomSnapshot | null | undefined; held: boolean; wait: number } {
  const stage = snapshot?.view.stage;
  if (snapshot && stage && !stage.revealed) { track.before = snapshot; if (track.decided === stage.id) track.decided = null; }
  else if (snapshot && stage?.revealed && track.decided !== stage.id) {
    // Seen unrevealed a moment ago: this screen watched the reveal happen.
    const watched = track.before?.view.stage?.id === stage.id; const seconds = revealHoldSeconds(snapshot);
    track.decided = stage.id; track.until = watched && seconds > 0 && showsTheRoom(snapshot) ? now + seconds * 1000 : 0;
  }
  const held = Boolean(stage?.revealed && track.decided === stage.id && track.before?.view.stage?.id === stage.id && now < track.until && snapshot?.view.status === 'RUNNING');
  return { shown: held ? track.before : snapshot, held, wait: held ? track.until - now : 0 };
}

export function useRevealHold(snapshot: RoomSnapshot | null | undefined): { shown: RoomSnapshot | null | undefined; held: boolean } {
  const track = useRef<RevealTrack>({ before: null, decided: null, until: 0 });
  const [, wake] = useState(0);
  const { shown, held, wait } = revealHoldAt(track.current, snapshot, Date.now());
  const stageId = snapshot?.view.stage?.id;
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => wake(count => count + 1), wait + 10);
    return () => clearTimeout(timer);
  }, [held, stageId]); // eslint-disable-line react-hooks/exhaustive-deps
  return { shown, held };
}
