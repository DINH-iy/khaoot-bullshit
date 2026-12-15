import { podiumOrder, podiumSteps } from '../../../presentation/podium.js';
import type { CSSProperties, ReactNode } from 'react';
import { LOOK_COLORS, defaultLook, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { translate, useTexts } from '../../../i18n/texts.js';
import { useText } from '../../../presentation/look.js';
import { Icon } from '../../../presentation/icons.js';
import { GameCover } from '../../../presentation/game-cover.js';
import { gameName } from '../../../presentation/game-names.js';
import { Avatar } from '../../../players/avatar.js';
import { formatPoints } from '../../../room/results.js';
import { withRound } from '../../../room/question-stage.js';
import { howToPlay } from '../how-to-play.js';
import { IntroFacts } from './phone-frame.js';
import { clock, patternIcon, phoneLine, playSeconds, type Moment } from './kit.js';
import './frame.css';

// The shared screen's side of the game kit (boards MgTvIntro, MgTvCount, MgTvPlay, MgTvPlay40, MgTvResult, MgTvPaused):
// a header chip with the cover and the status right, then the stage. Board sizes (1440 × 810), scaled to the screen.

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;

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

/** How to play on the big screen, with what to do on the phone and who is ready. */
export function MinigameScreenIntro({ state, stage, remaining }: { state: RoomSnapshot; stage: Stage; remaining: number | null }) {
  const t = useText(); const k = useTexts('minigame-kit'); const minigame = stage.minigame!; const game = minigame.game as MinigameKey;
  const total = stage.eligibleCount || state.players.length; const count = stage.explain?.readyIds.length ?? 0;
  return <div className="mg-screen-intro">
    <div className="mg-screen-intro-game">
      <GameCover game={game} className="mg-screen-intro-cover" />
      <p className="mg-screen-intro-name">{gameName(game)}</p>
      <p className="mg-screen-intro-how">{stage.explain?.text ?? howToPlay(t, { ...minigame, game })}</p>
      <IntroFacts stage={stage} />
    </div>
    <div className="mg-screen-phone">
      <p className="mg-screen-phone-title">{k('onYourPhone')}</p>
      <div className="mg-screen-phone-row"><span className="mg-screen-phone-device" aria-hidden="true"><Icon name={patternIcon(game)} /></span>
        <p className="mg-screen-phone-line">{phoneLine(game, playSeconds(stage))}</p></div>
      <div className="mg-screen-ready">
        <p className="mg-screen-ready-line"><span>{k('readyTitle')}</span><span>{k('readyCount', { count, total })}</span></p>
        <span className="mg-screen-ready-track" aria-hidden="true"><span style={{ width: `${total ? Math.round(count / total * 100) : 0}%` }} /></span>
        <p className="mg-screen-ready-hint">{k('readyHint', { seconds: remaining === null ? 15 : Math.max(0, Math.ceil(remaining / 1000)) })}</p>
      </div>
    </div>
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

/** The result on the big screen: the first three on a podium, then places 4–9 with their result and points (board MgTvResult). */
export function MinigamePodium({ state, stage, answer, format }: { state: RoomSnapshot; stage: Stage; answer: Answer; format: (value: number | null) => ReactNode }) {
  const k = useTexts('minigame-kit');
  const ranked = answer.entries.filter(entry => entry.playerId && entry.place !== null).sort((a, b) => a.place! - b.place!);
  const player = (id: string | null) => state.players.find(entry => entry.id === id);
  const points = (id: string | null) => { const award = stage.reveal?.awards.find(entry => entry.playerId === id); return award ? Number(award.amountMilli) : 0; };
  // Players who tie share a step (presentation/podium.ts).
  const groups = podiumSteps(ranked, entry => entry.place!);
  const podium = podiumOrder(groups.map(group => ({ entries: group.items, entry: group.items[0]!, order: group.place })));
  const places = groups.map(group => group.place);
  const rest = ranked.filter(entry => !places.includes(entry.place!)).slice(0, 6);
  const onPodium = groups.reduce((sum, group) => sum + group.items.length, 0);
  return <div className="mg-podium-board">
    <div className="mg-podium-steps">{podium.map(item => item && <div key={item.entry.playerId} className={`mg-step mg-step-${item.order}`} data-shared={item.entries.length > 1 ? item.entries.length : undefined}
      style={{ '--delay': `${[300, 600, 0][item.order - 1]}ms`, '--on-step': Math.min(item.entries.length, 4) } as CSSProperties}>
      <span className="mg-step-faces">{item.entries.slice(0, 4).map(entry => <Avatar key={entry.playerId} look={player(entry.playerId)?.look ?? defaultLook(entry.playerId ?? 'former')} size={item.order === 1 ? 92 : 76} className="mg-step-face" />)}</span>
      <p className="mg-step-name">{item.entries.map(entry => player(entry.playerId)?.displayName ?? '—').slice(0, 4).join(' · ')}{item.entries.length > 4 ? ` +${item.entries.length - 4}` : ''}</p>
      <p className="mg-step-value">{format(item.entry.value)}</p>
      <span className="mg-step-block">{item.entry.place}</span>
    </div>)}</div>
    {(rest.length > 0 || ranked.length > onPodium) && <ol className="mg-rest">{rest.map((entry, index) => <li key={entry.playerId} style={{ '--delay': `${200 + index * 60}ms` } as CSSProperties}>
      <span className="mg-rest-place">{entry.place}</span><Avatar look={player(entry.playerId)?.look ?? defaultLook(entry.playerId ?? 'former')} size={30} />
      <span className="mg-rest-name">{player(entry.playerId)?.displayName ?? '—'}</span><span className="mg-rest-value">{format(entry.value)}</span>
      <span className="mg-rest-points">{points(entry.playerId) > 0 ? `+${formatPoints(String(points(entry.playerId)))}` : '0'}</span>
    </li>)}
      {ranked.length > onPodium + rest.length && <li className="mg-rest-more">{k('andMore', { count: ranked.length - onPodium - rest.length })}</li>}</ol>}
  </div>;
}
