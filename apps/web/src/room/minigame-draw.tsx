import { useEffect, useState, type ReactNode } from 'react';
import { isMinigameKey, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { GameCover } from '../presentation/game-cover.js';
import { gameName } from '../presentation/game-names.js';
import { Dialog } from '../ui/dialog.js';
import { roundText } from './question-stage.js';
import './minigame-draw.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Route = NonNullable<Stage['route']>;
const p = (key: TextKeyOf<'play'>, values?: Record<string, string | number>) => translate('play', key, values);

// The draw's timeline, in ms after the server recorded it: a highlight runs around the cards
// in order, fast at first and slowing down, lands on the drawn game, flashes, and that game pops forward.
const FLASH = 900;
// Each step is a little longer than the one before: quick ticks that ease into slow, readable ones.
const stepMs = (step: number, steps: number) => 55 + 440 * (step / Math.max(1, steps - 1)) ** 3;
const stepAt = (index: number, steps: number) => { let total = 0; for (let step = 0; step < index; step++) total += stepMs(step, steps); return total; };
/** How long the whole draw takes for this path, landing and flash included. */
export const drawDuration = (path: number[]) => stepAt(path.length - 1, path.length) + FLASH;

/**
 * The highlight's path: card after card in order, round and round (at least a few full laps,
 * about twenty steps), ending on the drawn one. Where it starts is seeded by the round, so
 * every screen (and a screen that reloads) runs the same lap.
 */
export function drawPath(seed: string, count: number, drawn: number): number[] {
  const hash = [...seed].reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0, 2166136261);
  const start = hash % count; const laps = Math.max(2, Math.ceil(18 / count));
  const steps = laps * count + (drawn - start + count) % count;
  return Array.from({ length: steps + 1 }, (_, step) => (start + step) % count);
}
export type DrawMoment = { phase: 'waiting' } | { phase: 'cycle'; lit: number } | { phase: 'landed'; lit: number } | { phase: 'done' };
/** Where the animation is `elapsed` ms after the draw. */
export function drawMoment(elapsed: number | null, path: number[]): DrawMoment {
  if (elapsed === null) return { phase: 'waiting' };
  const landed = stepAt(path.length - 1, path.length);
  if (elapsed >= landed + FLASH) return { phase: 'done' };
  if (elapsed >= landed) return { phase: 'landed', lit: path.at(-1)! };
  let step = 0; while (step + 1 < path.length && elapsed >= stepAt(step + 1, path.length)) step++;
  return { phase: 'cycle', lit: path[step]! };
}
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

type Option = { key: string; label: string };
/** Draw cards: an option's minigame cover, when it leads to one (a one-scene draw's options are the games themselves). */
const coverOf = (option: Option, game: MinigameKey | null | undefined) => game ?? (isMinigameKey(option.key) ? option.key : null);
/**
 * The cards of a draw and where the animation is (boards Rm_drawTv, Rm_drawTvDone, Rm_drawPhone): face up while waiting
 * (`drawn` null), then the highlight from `at` (this device's clock) to the drawn card, and "Next up". Shared by the
 * room's two kinds of draw and the editor's preview. `waiting`: the title before a draw; `doneNote`: the line under
 * "Next up"; `layout`: the shared screen's row or the phone's two columns.
 */
export function DrawBoard({ options, games, drawn, at, seed, waiting, round, doneNote, layout, children }: { options: Option[]; games?: (MinigameKey | null)[] | undefined; drawn: number | null; at: number | null;
  seed: string; waiting: string; round?: string | null | undefined; doneNote?: string | null | undefined; layout?: 'screen' | 'phone' | undefined; children?: ReactNode }) {
  const path = drawn === null ? [] : drawPath(seed, options.length, drawn);
  const done = drawn === null ? 0 : drawDuration(path);
  const elapsedNow = () => drawn === null ? null : at === null || reducedMotion() ? done : Date.now() - at;
  const [elapsed, setElapsed] = useState(elapsedNow);
  useEffect(() => {
    setElapsed(elapsedNow());
    if (drawn === null) return;
    let frame = 0;
    const tick = () => { const value = elapsedNow(); setElapsed(value); if (value !== null && value < done) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, at, seed]);
  const moment = drawMoment(elapsed, path);
  const lit = moment.phase === 'cycle' || moment.phase === 'landed' ? moment.lit : null;
  const landed = moment.phase === 'done' && drawn !== null;
  const title = landed ? p('drawnGame', { game: options[drawn]!.label }) : moment.phase === 'waiting' ? waiting : p('drawing');
  return <div className={`minigame-draw draw-${moment.phase}${layout ? ` draw-${layout}` : ''}`} role="region" aria-label={p('drawCards')}>
    <div className="draw-head"><p className="draw-chip">{p('drawPhase')}</p>{round && <p className="draw-round">{round}</p>}</div>
    {/* Screen readers hear the title as it changes: Drawing…, then the drawn game. */}
    <div className="draw-title" role="status"><p className="draw-heading">{title}</p>
      <p className="draw-sub">{landed ? doneNote ?? '' : p('drawCards')}</p></div>
    <ul className="draw-cards">
      {options.map((option, index) => {
        const won = landed && index === drawn; const game = coverOf(option, games?.[index]);
        return <li key={option.key} className={`draw-card${lit === index ? ' is-lit' : ''}${won ? ' is-drawn' : ''}${landed && !won ? ' is-out' : ''}`}>
          {game ? <GameCover game={game} className="draw-cover" /> : <span className="draw-cover draw-plain" aria-hidden="true"><Icon name="gamepad-2" /></span>}
          <strong>{option.label}</strong>
        </li>;
      })}
    </ul>
    {moment.phase === 'waiting' && children}
  </div>;
}

/** The host chooses the game instead of drawing it (*Choose it myself*): the games as cover buttons. */
export function DrawPickDialog({ options, games, onPick, onClose }: { options: Option[]; games?: (MinigameKey | null)[] | undefined; onPick: (index: number) => void; onClose: () => void }) {
  return <Dialog title={p('pickMyself')} sub={p('pickGame')} onClose={onClose} width={640} className="draw-pick-dialog">
    <ul className="draw-pick">{options.map((option, index) => { const game = coverOf(option, games?.[index]);
      return <li key={option.key}><button type="button" onClick={() => { onPick(index); onClose(); }}>
        {game ? <GameCover game={game} className="draw-pick-cover" /> : <span className="draw-pick-cover draw-plain" aria-hidden="true"><Icon name="gamepad-2" /></span>}
        <strong>{option.label}</strong></button></li>; })}</ul>
  </Dialog>;
}

/** What a draw offers the host: the cards, and the command that draws or picks one. Null where there is nothing to draw. */
export function drawChoice(stage: Stage | null | undefined): { options: Option[]; games?: (MinigameKey | null)[] | undefined; pick: (index: number) => [string, Record<string, unknown>] } | null {
  if (stage?.kind === 'route' && stage.route?.method === 'draw' && !stage.route.decision && stage.status === 'ACTIVE') {
    const route = stage.route;
    return { options: route.options, games: route.games, pick: index => ['route.decide', { stageRunId: stage.id, optionKey: route.options[index]!.key }] };
  }
  if (stage?.kind === 'minigame' && stage.minigameDraw && !stage.minigameDraw.drawn && stage.status === 'ACTIVE') {
    return { options: stage.minigameDraw.games.map(game => ({ key: game, label: gameName(game) })), pick: index => ['stage.draw', { stageRunId: stage.id, index }] };
  }
  return null;
}

/**
 * A minigame draw in the room: the host draws (or the timer does), every screen shuffles the same way (seeded by the
 * round, timed by the server's draw time) and lands on the drawn game. A late screen, or one that asks for less motion,
 * shows the result at once. The host chooses the game with *Choose it myself* next to *Draw a game* (host-room.tsx).
 * A party choice that draws a route shows each route's minigame; a one-scene draw its own games.
 */
export function MinigameDraw({ state, stage, offset }: { state: RoomSnapshot; stage: Stage; offset: number }) {
  const phone = state.role === 'player'; const round = roundText(stage);
  const waiting = phone ? p('drawWaiting') : p('drawWho');
  if (stage.kind === 'minigame' && stage.minigameDraw) {
    const draw = stage.minigameDraw; const drawn = draw.drawn;
    return <DrawBoard options={draw.games.map(game => ({ key: game, label: gameName(game) }))} drawn={drawn?.index ?? null} at={drawn?.at ? Date.parse(drawn.at) - offset : null}
      seed={stage.id} waiting={waiting} round={round} layout={phone ? 'phone' : 'screen'} doneNote={stage.explain?.auto ? p('drawnNext') : null} />;
  }
  const route = stage.route as Route;
  const decision = route.decision; const index = decision ? route.options.findIndex(option => option.key === decision.optionKey) : -1;
  // The server's draw time on this device's clock.
  const at = decision?.at ? Date.parse(decision.at) - offset : null;
  return <DrawBoard options={route.options} games={route.games} drawn={index < 0 ? null : index} at={at} seed={stage.id} waiting={waiting} round={round} layout={phone ? 'phone' : 'screen'} />;
}
