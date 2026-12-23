import type { ReactNode } from 'react';
import { type ArcadeGame, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { translate, useTexts } from '../../../i18n/texts.js';
import { useText } from '../../../presentation/look.js';
import { Icon } from '../../../presentation/icons.js';
import { GameCover } from '../../../presentation/game-cover.js';
import { gameName } from '../../../presentation/game-names.js';
import { Avatar } from '../../../players/avatar.js';
import { howToPlay } from '../how-to-play.js';
import { clock, introFacts, type Moment } from './kit.js';
import './frame.css';

// The phone side of the game kit (boards MgPhoneIntro, MgPhoneCount, MgPhoneWait, MgPhonePaused): one quiet head with
// the game's cover and name, a time bar while playing, and the same moments for every minigame.

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** The head: cover and name left; “How to play”, the time left or “Results” right; the time bar while playing. */
export function MinigamePhoneHead({ stage, moment, remaining: clockLeft, tools, banner, shownAs }: { stage: Stage; moment: Moment; remaining: number | null; tools?: ReactNode;
  /** A team round (board MgPhoneTeam): who you play for, between the name and the time bar. */ banner?: ReactNode;
  /** The game named in the head instead (an arcade Territory turn is a map question, board 49/18). */ shownAs?: ArcadeGame | undefined }) {
  const k = useTexts('minigame-kit'); const game = stage.minigame!.game as MinigameKey;
  // Stop the clock is about guessing the time: it never shows how much is left.
  const remaining = game === 'stop-clock' ? null : clockLeft;
  const right = moment === 'intro' ? k('howToPlay') : moment === 'result' ? k('results') : moment === 'play' && remaining !== null ? clock(remaining) : '';
  const share = moment === 'play' && remaining !== null && stage.timerMs ? Math.max(0, Math.min(1, remaining / stage.timerMs)) : null;
  const running = moment === 'play' && remaining !== null;
  return <div className="mg-head" role="group" aria-label={translate('room', 'thisRound')}>
    <div className="mg-head-line">
      <p className="mg-head-name"><GameCover game={shownAs ?? game} className="mg-head-cover" /><span>{gameName(shownAs ?? game)}</span></p>
      {right && <p className={`mg-head-right${running && remaining <= 3000 ? ' is-ending' : ''}`}>{running ? <span role="timer" aria-label={translate('room-extras', 'timeLeft')}>{right}</span> : right}</p>}
      {tools}
    </div>
    {banner}
    {share !== null && <span className={`mg-timebar${remaining !== null && remaining <= 3000 ? ' is-ending' : ''}`} role="progressbar" aria-label={k('timeLeft')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}><span style={{ width: `${share * 100}%` }} /></span>}
  </div>;
}

/** How to play, with “I’m ready”: play starts when everyone is ready, or by itself after the Ready moment's seconds. */
export function MinigamePhoneIntro({ state, stage, remaining, disabled, onReady }: { state: RoomSnapshot; stage: Stage; remaining: number | null; disabled: boolean; onReady: () => void }) {
  const t = useText(); const k = useTexts('minigame-kit'); const minigame = stage.minigame!; const game = minigame.game as MinigameKey;
  const ready = stage.explain?.readyIds ?? []; const mine = Boolean(state.selfPlayerId && ready.includes(state.selfPlayerId));
  const total = stage.eligibleCount || state.players.length; const count = ready.length;
  const paused = state.view.status === 'PAUSED';
  return <div className="mg-intro">
    <div className="mg-intro-body">
      <GameCover game={game} className="mg-intro-cover" />
      <p className="mg-intro-name">{gameName(game)}</p>
      <p className="mg-intro-how">{stage.explain?.text ?? howToPlay(t, { ...minigame, game })}</p>
      <IntroFacts stage={stage} />
    </div>
    <div className="mg-action">
      <button type="button" className={`mg-ready${mine ? ' is-ready' : ''}`} disabled={disabled || mine} aria-pressed={mine} onClick={onReady}>{mine ? k('readyDone') : k('ready')}</button>
      <p className="mg-action-note" role="status">{paused || remaining === null ? k('readyLinePaused', { count, total }) : k('readyLine', { count, total, seconds: Math.max(0, Math.ceil(remaining / 1000)) })}</p>
    </div>
  </div>;
}

export function IntroFacts({ stage }: { stage: Stage }) {
  const facts = introFacts(stage);
  return facts.length ? <ul className="mg-facts">{facts.map(fact => <li key={fact.icon}><Icon name={fact.icon} />{fact.text}</li>)}</ul> : null;
}

/** 3-2-1, the same moment on every phone (the server's clock). */
export function MinigameCount({ left, screen = false, game }: { left: number; screen?: boolean; game: MinigameKey }) {
  const k = useTexts('minigame-kit'); const c = useTexts('controls'); const number = Math.max(1, Math.ceil(left / 1000));
  return <div className={screen ? 'mg-count mg-count-screen' : 'mg-count'} role="timer" aria-label={c('starts')}>
    <span className="mg-count-label">{k('getReady')}</span>
    <strong key={number} className="mg-count-number">{number}</strong>
    <span className="mg-count-note">{screen ? k('sameMoment', { name: gameName(game) }) : k('thumb')}</span>
  </div>;
}

/** Done, waiting for the others: your result, and who is done (faces) and who is still playing (dashed rings). */
export function MinigameDone({ state, stage, result, detail, children, late }: { state: RoomSnapshot; stage: Stage; result: ReactNode | null; detail?: ReactNode; children?: ReactNode;
  /** Time ran out before this phone finished (a step game says so itself: its moves are not one answer). */ late?: boolean }) {
  const k = useTexts('minigame-kit');
  const done = new Set(stage.answeredIds ?? []); const total = stage.eligibleCount || state.players.length;
  const count = stage.answeredIds ? done.size : stage.submittedCount;
  const everyone = [...state.players].sort((a, b) => Number(done.has(b.id)) - Number(done.has(a.id))).slice(0, 9);
  const timeUp = late ?? (stage.status === 'CLOSED' && !state.view.ownSubmission);
  return <div className="mg-done-moment" role="status">
    <span className={`mg-done-mark${timeUp ? ' is-late' : ''}`} aria-hidden="true"><Icon name={timeUp ? 'clock' : 'check'} size={46} /></span>
    <p className="mg-done-title">{timeUp ? k('timeUp') : result ? k('done', { result: '' }).trim() : k('doneNoResult')}{!timeUp && result ? <> {result}</> : null}</p>
    {detail && <p className="mg-done-detail">{detail}</p>}
    {children}
    <p className="mg-done-note">{k('waitingOthers', { count, total })}</p>
    <span className="mg-done-faces" aria-hidden="true">{everyone.map(player => done.has(player.id)
      ? <Avatar key={player.id} look={player.look} size={30} /> : <span key={player.id} className="mg-done-open">{[...player.displayName][0]?.toLocaleUpperCase()}</span>)}</span>
  </div>;
}

/** Paused by the host: the game freezes for everyone and keeps what was done. */
export function MinigamePaused({ screen = false, remaining }: { screen?: boolean; remaining?: number | null }) {
  const k = useTexts('minigame-kit');
  return <div className={screen ? 'mg-pause mg-pause-screen' : 'mg-pause'} role="status">
    <span className="mg-pause-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6z M14 4h4v16h-4z" /></svg></span>
    <p className="mg-pause-title">{k('paused')}</p>
    <p className="mg-pause-note">{screen ? remaining ? k('pausedScreen', { time: clock(remaining) }) : k('pausedScreenNoTime') : k('pausedPhone')}</p>
  </div>;
}
