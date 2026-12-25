import type { CSSProperties } from 'react';
import { LOOK_COLORS, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { translate, useTexts } from '../../../i18n/texts.js';
import { GameCover } from '../../../presentation/game-cover.js';
import { gameName } from '../../../presentation/game-names.js';
import { Avatar } from '../../../players/avatar.js';
import { withRound } from '../../../room/question-stage.js';
import { clock, type Moment } from './kit.js';
import './frame.css';

// The shared screen's side of the game kit (boards MgTvCount, MgTvPlay, MgTvPlay40, MgTvResult, MgTvPaused):
// a header chip with the cover and the status right, then the stage (How it works is how-it-works/how-screen.tsx). Board sizes (1440 × 810), scaled to the screen.

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** “Minigame · Tap race” with the cover; the status right (the round, the time left and players, done count, Results). */
export function MinigameScreenHead({ state, stage, moment, remaining: clockLeft }: { state: RoomSnapshot; stage: Stage; moment: Moment; remaining: number | null }) {
  const k = useTexts('minigame-kit'); const game = stage.minigame!.game as MinigameKey;
  // Stop the clock is about guessing the time: it never shows how much is left.
  const remaining = game === 'stop-clock' ? null : clockLeft;
  const total = stage.eligibleCount || state.players.length;
  // The round leads the chip on every moment (Round 2 · Trivia · Minigame · Tap race).
  const right = moment === 'play' ? [remaining !== null ? k('left', { time: clock(remaining) }) : null, k('players', { count: total })].filter(Boolean).join(' · ')
    : moment === 'done' ? k('doneCount', { count: stage.submittedCount, total }) : moment === 'result' ? k('results') : '';
  return <div className="mg-screen-head" role="group" aria-label={translate('room', 'thisRound')}>
    <p className="mg-screen-chip"><GameCover game={game} className="mg-screen-chip-cover" /><span>{withRound(stage, k('minigame', { name: gameName(game) }))}</span></p>
    {right && <p className="mg-screen-status">{right}</p>}
  </div>;
}

/** The live race: one lane per player in their colour, the most first; past `lanes` “and N more” (board MgTvPlay40). */
export function MinigameRace({ state, progress, unit }: { state: RoomSnapshot; progress: { playerId: string; count: number }[]; unit: 'taps' }) {
  const k = useTexts('minigame-kit');
  const counts = new Map(progress.map(entry => [entry.playerId, entry.count]));
  const rows = state.players.map(player => ({ player, count: counts.get(player.id) ?? 0 })).sort((a, b) => b.count - a.count);
  const many = rows.length > 9; const shown = rows.slice(0, many ? 8 : 9); const most = Math.max(1, ...rows.map(row => row.count));
  return <div className={`mg-race-board${many ? ' is-many' : ''}`}>
    <ol className="mg-lanes" aria-label={unit}>{shown.map((row, index) => <li key={row.player.id} className="mg-lane" style={{ '--lane': LOOK_COLORS[row.player.look.color] ?? 'var(--r-accent)' } as CSSProperties}>
      <span className="mg-lane-place">{index + 1}</span><Avatar look={row.player.look} size={36} /><span className="mg-lane-name">{row.player.displayName}</span>
      <span className="mg-lane-track"><span className="mg-lane-bar" style={{ width: `${Math.round(row.count / most * 100)}%` }} /><span className="mg-lane-value">{row.count}</span></span>
    </li>)}</ol>
    {many && <p className="mg-more">{k('andMoreTapping', { count: rows.length - shown.length })}</p>}
  </div>;
}
