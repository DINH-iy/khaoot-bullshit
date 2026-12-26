import { useEffect, useRef } from 'react';
import { COUNTDOWN_SOUND_SECONDS, countdownTicks, type EventCueSettings, type RoomSnapshot } from '@party/contracts';
import { playEventCue } from './sounds.js';
import { unlockSound } from './celebrate.js';
import { cueSeconds, finaleCue, holdSeconds, revealCue, scoreboardKey, scoresCue } from './score-hold.js';
import { whenShown } from './when-shown.js';
import { dipMusic } from './music-dip.js';
/** How long the winner's standard fanfare lasts, and how long the music stays low after the end screen's sounds. */
const WINNER_SECONDS = 2; const DIP_AFTER_SECONDS = 1;

/**
 * The shared screen's short cues (on the host's screen without one), when the room allows them: a tick for each
 * of a round's last five seconds (a sound of the author's own plays once over the last three, countdownTicks), a gong when it closes, a chime at the reveal (brighter when there is a right
 * answer), and a fanfare when the game ends; a scene's start and a scoreboard coming up (score-hold.ts) play a sound
 * only when one is chosen. A scene's own
 * choice (its Music tab) replaces the game's for that moment; a folder plays one of its sounds at random.
 * Each plays once; nothing plays while the room is paused. Every sound waits until its screen can be seen (when-shown.ts);
 * a drumroll's screen is the one before the answer or the scores, which stays until the roll is done (score-hold.ts).
 */
export function EventSounds({ state, offset }: { state: RoomSnapshot; offset: number }) {
  const stage = state.view.stage; const on = state.settings.eventSounds !== false;
  const own = state.view.music?.scene.cues; const folders = state.view.music?.folders;
  const pick = (moment: keyof EventCueSettings) => { const mine = own?.[moment]; return mine !== undefined && mine !== 'default' ? mine : state.settings.eventCues?.[moment]; };
  const cues: EventCueSettings = { open: pick('open'), tick: pick('tick'), end: pick('end'), winner: pick('winner') };
  const finale = finaleCue(state);
  const winnerLater = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(winnerLater.current), []);
  const finished = useRef(false); finished.current = state.view.status === 'FINISHED';
  useEffect(() => () => { finished.current = false; }, []);
  const reveal = revealCue(state);
  const folderList = useRef(folders); folderList.current = folders;
  // The sound that waits for its screen: called off when the room is already further.
  const waiting = useRef<(() => void) | null>(null);
  const soon = (play: () => void) => { waiting.current?.(); waiting.current = whenShown(play); };
  const boardWaiting = useRef<(() => void) | null>(null);
  useEffect(() => () => { waiting.current?.(); boardWaiting.current?.(); }, []);
  const seen = useRef<{ stage?: string | undefined; status?: string | undefined; revealed?: boolean; game?: string | undefined; ticked: Set<string> }>({ ticked: new Set() });
  // The first click or key here (or on the test bench around this screen) prepares the sound, so the first cue is ready.
  useEffect(() => {
    const pages: Document[] = [document];
    try { if (window.parent !== window && window.parent.document) pages.push(window.parent.document); } catch { /* another site */ }
    const prepare = () => unlockSound();
    for (const page of pages) for (const type of ['pointerdown', 'keydown'] as const) page.addEventListener(type, prepare, { capture: true });
    return () => { for (const page of pages) for (const type of ['pointerdown', 'keydown'] as const) page.removeEventListener(type, prepare, { capture: true }); };
  }, []);
  // Round end (the thud of the stamp before the results), reveal and winner: when the state changes, not when a screen first loads it.
  useEffect(() => {
    const before = seen.current; const status = state.view.status;
    const list = folderList.current;
    if (on && before.stage === stage?.id) {
      if (before.revealed === false && stage?.revealed && reveal !== 'off') {
        const cue = stage.reveal?.answer?.kind === 'choice' && stage.reveal.answer.correctChoiceKey ? 'correct' : 'reveal';
        soon(() => playEventCue(cue, reveal, list));
      } else if (before.status === 'ACTIVE' && stage?.status === 'CLOSED') soon(() => playEventCue('end', cues.end, list));
    } else if (on && before.game !== undefined && stage?.id && status === 'RUNNING') soon(() => playEventCue('open', cues.open, list));
    // The game ends: the sound before the end screen (which waits for a drumroll, score-hold.ts), then the winner's.
    if (on && before.game !== undefined && before.game !== 'FINISHED' && status === 'FINISHED') {
      const wait = cueSeconds(finale); const winner = cues.winner;
      // The music dips under the drumroll and the fanfare unless the end screen says not to (a winner's own default is the fanfare).
      if (state.view.finaleLook?.dip !== false && (wait > 0 || winner !== 'off')) dipMusic(wait + (cueSeconds(winner) || (winner === 'off' ? 0 : WINNER_SECONDS)) + DIP_AFTER_SECONDS);
      const playWinner = () => playEventCue('winner', winner, folderList.current);
      // After a drumroll on its crash, with the end screen; after any other sound once that is over.
      const next = () => { if (finished.current) soon(playWinner); }; const roll = holdSeconds(finale);
      soon(wait > 0 ? () => { playEventCue('finale', finale, list, roll > 0 ? undefined : next); if (roll > 0) winnerLater.current = setTimeout(next, roll * 1000); } : playWinner);
    }
    seen.current = { ...before, stage: stage?.id, status: stage?.status, revealed: stage?.revealed ?? false, game: status };
  }, [on, reveal, cues.open, cues.end, cues.winner, finale, stage?.id, stage?.status, stage?.revealed, state.view.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // A scoreboard coming up (a Scoreboard scene, the Scoreboard step): its sound, once the scoreboard (or the drum before it) can be seen.
  const board = scoreboardKey(stage); const scores = scoresCue(state);
  const lastBoard = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const first = lastBoard.current === undefined; const changed = lastBoard.current !== board; lastBoard.current = board;
    if (changed) boardWaiting.current?.();
    if (on && !first && changed && board && state.view.status === 'RUNNING' && scores && scores !== 'default' && scores !== 'off') {
      boardWaiting.current = whenShown(() => playEventCue('scores', scores, folderList.current));
    }
  }, [board]); // eslint-disable-line react-hooks/exhaustive-deps
  // The last five seconds of a running round: a tick each second, or the chosen sound once from three seconds before the end.
  const ticks = countdownTicks(cues.tick);
  useEffect(() => {
    if (!on || !stage?.deadlineAt || stage.status !== 'ACTIVE' || state.view.status !== 'RUNNING') return;
    const deadline = Date.parse(stage.deadlineAt);
    const timer = setInterval(() => {
      const left = Math.ceil((deadline - (Date.now() + offset)) / 1000);
      const key = ticks ? `${stage.id}:${left}` : `${stage.id}:once`;
      const due = ticks ? left >= 1 && left <= 5 : left >= 1 && left <= COUNTDOWN_SOUND_SECONDS;
      if (due && !seen.current.ticked.has(key)) { seen.current.ticked.add(key); playEventCue('tick', cues.tick, folderList.current); }
    }, 200);
    return () => clearInterval(timer);
  }, [on, cues.tick, ticks, stage?.id, stage?.deadlineAt, stage?.status, state.view.status, offset]);
  return null;
}
