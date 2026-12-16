import { useEffect, useRef } from 'react';
import { COUNTDOWN_SOUND_SECONDS, countdownTicks, type EventCueSettings, type RoomSnapshot } from '@party/contracts';
import { playEventCue } from './sounds.js';
import { unlockSound } from './celebrate.js';
import { finaleCue, holdSeconds, scoreboardKey, scoresCue } from './score-hold.js';
import { dipMusic } from './music-dip.js';
/** How long the winner's standard fanfare lasts, and how long the music stays low after the end screen's sounds. */
const WINNER_SECONDS = 2; const DIP_AFTER_SECONDS = 1;

/**
 * The shared screen's short cues (on the host's screen without one), when the room allows them: a tick for each
 * of a round's last five seconds (a sound of the author's own plays once over the last three, countdownTicks), a gong when it closes, a chime at the reveal (brighter when there is a right
 * answer), and a fanfare when the game ends; a scene's start and a scoreboard coming up (score-hold.ts) play a sound
 * only when one is chosen. A scene's own
 * choice (its Music tab) replaces the game's for that moment; a folder plays one of its sounds at random.
 * Each plays once; nothing plays while the room is paused.
 */
export function EventSounds({ state, offset }: { state: RoomSnapshot; offset: number }) {
  const stage = state.view.stage; const on = state.settings.eventSounds !== false;
  const revealSound = state.settings.revealSound ?? 'soft';
  const own = state.view.music?.scene.cues; const folders = state.view.music?.folders;
  const pick = (moment: keyof EventCueSettings) => { const mine = own?.[moment]; return mine !== undefined && mine !== 'default' ? mine : state.settings.eventCues?.[moment]; };
  const cues: EventCueSettings = { open: pick('open'), tick: pick('tick'), end: pick('end'), winner: pick('winner') };
  const finale = finaleCue(state);
  const winnerLater = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(winnerLater.current), []);
  const ownReveal = own?.reveal !== undefined && own.reveal !== 'default' ? own.reveal : undefined;
  const reveal = ownReveal ?? state.settings.eventCues?.reveal ?? (revealSound === 'soft' ? 'default' : revealSound);
  const folderList = useRef(folders); folderList.current = folders;
  const seen = useRef<{ stage?: string | undefined; status?: string | undefined; revealed?: boolean; game?: string | undefined; ticked: Set<string> }>({ ticked: new Set() });
  // The first click or key here (or on the test bench around this screen) prepares the sound, so the first cue is ready.
  useEffect(() => {
    const pages: Document[] = [document];
    try { if (window.parent !== window && window.parent.document) pages.push(window.parent.document); } catch { /* another site */ }
    const prepare = () => unlockSound();
    for (const page of pages) for (const type of ['pointerdown', 'keydown'] as const) page.addEventListener(type, prepare, { capture: true });
    return () => { for (const page of pages) for (const type of ['pointerdown', 'keydown'] as const) page.removeEventListener(type, prepare, { capture: true }); };
  }, []);
  // Round end, reveal and winner: when the state changes, not when a screen first loads it.
  useEffect(() => {
    const before = seen.current; const status = state.view.status;
    const list = folderList.current;
    if (on && before.stage === stage?.id) {
      if (before.revealed === false && stage?.revealed && reveal !== 'off') {
        playEventCue(stage.reveal?.answer?.kind === 'choice' && stage.reveal.answer.correctChoiceKey ? 'correct' : 'reveal', reveal, list);
      } else if (before.status === 'ACTIVE' && stage?.status === 'CLOSED') playEventCue('end', cues.end, list);
    } else if (on && before.game !== undefined && stage?.id && status === 'RUNNING') playEventCue('open', cues.open, list);
    // The game ends: the sound before the end screen (which waits for it, score-hold.ts), then the winner's as it shows.
    if (on && before.game !== undefined && before.game !== 'FINISHED' && status === 'FINISHED') {
      const wait = holdSeconds(finale); const winner = cues.winner;
      // The music dips under the drumroll and the fanfare unless the end screen says not to (a winner's own default is the fanfare).
      if (state.view.finaleLook?.dip !== false && (wait > 0 || winner !== 'off')) dipMusic(wait + (holdSeconds(winner) || (winner === 'off' ? 0 : WINNER_SECONDS)) + DIP_AFTER_SECONDS);
      if (wait > 0) { playEventCue('finale', finale, list); winnerLater.current = setTimeout(() => playEventCue('winner', winner, folderList.current), wait * 1000); }
      else playEventCue('winner', winner, list);
    }
    seen.current = { ...before, stage: stage?.id, status: stage?.status, revealed: stage?.revealed ?? false, game: status };
  }, [on, reveal, cues.open, cues.end, cues.winner, finale, stage?.id, stage?.status, stage?.revealed, state.view.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // A scoreboard coming up (a Scoreboard scene, the Scoreboard step): its sound, while the scoreboard waits for it.
  const board = scoreboardKey(stage); const scores = scoresCue(state);
  const lastBoard = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const first = lastBoard.current === undefined; const changed = lastBoard.current !== board; lastBoard.current = board;
    if (on && !first && changed && board && state.view.status === 'RUNNING' && scores && scores !== 'default' && scores !== 'off') playEventCue('scores', scores, folderList.current);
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
