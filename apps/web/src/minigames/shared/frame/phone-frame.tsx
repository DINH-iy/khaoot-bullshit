import type { ReactNode } from 'react';
import { type ArcadeGame, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { translate, useTexts } from '../../../i18n/texts.js';
import { useText } from '../../../presentation/look.js';
import { AnswerStatus } from '../../../room/answer-status.js';
import { Icon } from '../../../presentation/icons.js';
import { GameCover } from '../../../presentation/game-cover.js';
import { gameName } from '../../../presentation/game-names.js';
import { useMapFiles } from '../../../getting-ready/signal.js';
import { clock, introFacts, type Moment } from './kit.js';
import { TimeFill } from '../../../room/time-fill.js';
import { togetherLine } from '../../draw-together/words.js';
import '../../draw-together/draw-together.css';
import { howShown } from '../../../how-it-works/shown.js';
import { HowPhone } from '../../../how-it-works/how-phone.js';
import { longText } from '../../../how-it-works/long-text.js';
import { Avatar } from '../../../players/avatar.js';
import { GameMark, PhoneLine } from '../../../room-extras/phone-line.js';
import { MAP_PRESETS, mapPresetName, type MapPreset } from '../../../editor/controls/map-presets.js';
import './frame.css';

// The phone side of the game kit (boards MgPhoneIntro, MgPhoneCount, MgPhoneWait, MgPhonePaused): one quiet head with
// the game's cover and name, a time bar while playing, and the same moments for every minigame.

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * The head: the line at the top (page 50: Menu, the game's mark and name, the time, React), the time bar while playing.
 * In teams the team's mark and its place or name take the game's place (`team`).
 */
export function MinigamePhoneHead({ stage, moment, remaining: clockLeft, tools, team, shownAs, preview = false }: { stage: Stage; moment: Moment; remaining: number | null; tools?: ReactNode;
  /** A team round: your team's mark and the line under the name. */ team?: { mark: ReactNode; sub: string; crown: boolean; color?: string } | undefined;
  /** The game named in the head instead (an arcade Territory turn is a map question, board 49/18). */ shownAs?: ArcadeGame | undefined;
  /** The editor's phone pictures. */ preview?: boolean }) {
  const k = useTexts('minigame-kit'); const game = stage.minigame!.game as MinigameKey;
  // Stop the clock is about guessing the time: it never shows how much is left.
  // Draw together: every step has its own clock and its own line under the name (page 54).
  const step = game === 'draw-together' ? togetherLine(stage, clockLeft) : null;
  const remaining = game === 'stop-clock' ? null : step ? step.left : clockLeft; const length = step ? step.total : stage.timerMs;
  const running = moment === 'play' && remaining !== null;
  const share = running && length ? Math.max(0, Math.min(1, remaining / length)) : null;
  const ending = running && remaining <= 3000;
  // A map game played another way is named by that way (page 50: Whose flag?), as the editor's picker names it.
  const play = game === 'where-in-the-world' ? (stage.minigame!.settings as { play?: string } | undefined)?.play : undefined;
  const name = shownAs ? gameName(shownAs) : play && (MAP_PRESETS as readonly string[]).includes(play) ? mapPresetName(play as MapPreset) : gameName(game);
  return <PhoneLine name={name} mark={team?.mark ?? <GameMark game={shownAs ?? game} />} sub={(moment === 'play' ? step?.sub : undefined) ?? team?.sub} crown={step ? false : team?.crown} tools={tools} preview={preview} ending={ending}
    time={running ? <span role="timer" aria-label={translate('room-extras', 'timeLeft')}>{clock(remaining)}</span> : null}>
    {step && team?.color && <span className="dt-topbar" style={{ background: team.color }} aria-hidden="true" />}
    {share !== null && <span className={`mg-timebar${ending ? ' is-ending' : ''}`} role="progressbar" aria-label={k('timeLeft')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}><TimeFill share={share} left={remaining ?? 0} running={stage.pausedRemainingMs == null} /></span>}
  </PhoneLine>;
}

/**
 * How it works before a minigame: its three steps with their moving pictures (page 58, how-it-works/how-phone.tsx). A
 * maker's own explanation is shown as written, with the cover, the name and the round's facts. Play starts when everyone
 * is ready, or by itself after the Ready moment's seconds.
 */
export function MinigamePhoneIntro({ state, stage, remaining, disabled, onReady }: { state: RoomSnapshot; stage: Stage; remaining: number | null; disabled: boolean; onReady: () => void }) {
  const t = useText(); const k = useTexts('minigame-kit'); const minigame = stage.minigame!; const game = minigame.game as MinigameKey;
  const how = howShown(state, stage);
  if (how) return <HowPhone state={state} stage={stage} how={how} remaining={remaining} longText={longText(t, stage)} disabled={disabled} onReady={onReady} />;
  const ready = stage.explain?.readyIds ?? []; const mine = Boolean(state.selfPlayerId && ready.includes(state.selfPlayerId));
  const total = stage.eligibleCount || state.players.length; const count = ready.length;
  const paused = state.view.status === 'PAUSED';
  const readyFaces = ready.map(id => state.players.find(player => player.id === id)).filter(player => player !== undefined).slice(0, 6);
  const slots = Math.max(0, Math.min(6, total) - readyFaces.length);
  return <div className="mg-intro">
    <div className="mg-intro-body">
      <GameCover game={game} className="mg-intro-cover" />
      <p className="mg-intro-name">{gameName(game)}</p>
      <p className="mg-intro-how">{longText(t, stage)}</p>
      <IntroFacts stage={stage} />
    </div>
    <div className="mg-action">
      <button type="button" className={`mg-ready${mine ? ' is-ready' : ''}`} disabled={disabled || mine} aria-pressed={mine} onClick={onReady}><Icon name="check" size={24} />{mine ? k('readyDone').replace(/^✓\s*/, '') : k('ready')}</button>
      <span className="mg-ready-faces" aria-hidden="true">{readyFaces.map(player => <Avatar key={player.id} look={player.look} size={30} />)}{Array.from({ length: slots }, (_, index) => <span key={index} className="mg-ready-slot" />)}</span>
      <p className="mg-action-note visually-hidden" role="status">{paused || remaining === null ? k('readyLinePaused', { count, total }) : k('readyLine', { count, total, seconds: Math.max(0, Math.ceil(remaining / 1000)) })}</p>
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
  // A map round that comes before this phone has the map: it says so here, and plays on the simpler one (page 56).
  const files = useMapFiles(); const simpler = game === 'where-in-the-world' && (files.phase === 'loading' || files.phase === 'simple');
  return <div className={screen ? 'mg-count mg-count-screen' : 'mg-count'} role="timer" aria-label={c('starts')}>
    <span className="mg-count-label">{k('getReady')}</span>
    <strong key={number} className="mg-count-number">{number}</strong>
    <span className="mg-count-note">{screen ? k('sameMoment', { name: gameName(game) }) : simpler ? translate('getting-ready', 'withSimpler') : k('thumb')}</span>
  </div>;
}

/** Done, waiting for the others: your result, and who is done (faces) and who is still playing (dashed rings). */
export function MinigameDone({ state, stage, result, detail, children, late, hero }: { state: RoomSnapshot; stage: Stage; result: ReactNode | null; detail?: ReactNode; children?: ReactNode;
  /** What this phone did, big, in place of the tick and “Done!” (Stop the clock's time, page 53, 11). */ hero?: ReactNode;
  /** Time ran out before this phone finished (a step game says so itself: its moves are not one answer). */ late?: boolean }) {
  const k = useTexts('minigame-kit');
  const timeUp = late ?? (stage.status === 'CLOSED' && !state.view.ownSubmission);
  // Who else is done is the round's one status row, pinned at the bottom (page 53, 11).
  return <><div className="mg-done-moment" role="status">
    {hero && !timeUp ? hero : <span className={`mg-done-mark${timeUp ? ' is-late' : ''}`} aria-hidden="true"><Icon name={timeUp ? 'clock' : 'check'} size={46} /></span>}
    <p className={`mg-done-title${hero && !timeUp ? ' visually-hidden' : ''}`}>{timeUp ? k('timeUp') : result ? k('done', { result: '' }).trim() : k('doneNoResult')}{!timeUp && result ? <> {result}</> : null}</p>
    {detail && <p className="mg-done-detail">{detail}</p>}
    {children}
  </div>
  <AnswerStatus stage={stage} players={state.players} state={timeUp ? 'late' : stage.status === 'CLOSED' ? 'locked' : 'in'}
    title={timeUp ? k('timeUp') : k('doneNoResult')} sub={k('waitingOthers', { count: stage.answeredIds?.length ?? stage.submittedCount, total: stage.eligibleCount || state.players.length })} /></>;
}

/** Paused by the host: the game freezes for everyone and keeps what was done. */
export function MinigamePaused({ screen = false, remaining, kept = true }: { screen?: boolean; remaining?: number | null; /** A minigame keeps what was done so far. */ kept?: boolean }) {
  const k = useTexts('minigame-kit');
  return <div className={screen ? 'mg-pause mg-pause-screen' : 'mg-pause'} role="status">
    <span className="mg-pause-mark" aria-hidden="true">{screen ? <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6z M14 4h4v16h-4z" /></svg> : <Icon name="pause" size={96} />}</span>
    <p className="mg-pause-title">{k('paused')}</p>
    {/* A phone (page 53, 38): one short line; what was done is kept, for screen readers. */}
    {screen ? <p className="mg-pause-note">{remaining ? k('pausedScreen', { time: clock(remaining) }) : k('pausedScreenNoTime')}</p>
      : <><p className="mg-pause-note">{k('pausedMoment')}</p>{kept && <p className="visually-hidden">{k('pausedPhone')}</p>}</>}
  </div>;
}
