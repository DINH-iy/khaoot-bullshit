import { useEffect, useState } from 'react';
import type { MinigameKey, RoomSnapshot } from '@party/contracts';
import { useServerNow } from '../clock.js';
import { drawShowing, minigameMoment, type Moment } from './kit.js';
import { MinigameCount, MinigamePaused, MinigamePhoneIntro } from './phone-frame.js';
import { CountMoment } from '../../../small-moments/count-screen.js';
import { ExplainScreen } from '../../../how-it-works/explain-screen.js';

// The game kit's frame in a room: which minigame stages it draws, the moment they are in, and the moments that look
// the same for every game (How to play with Ready, 3-2-1, Paused). Play, Done and the result stay with each game.

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * A minigame in the kit's frame: running or paused (or its result), not while teams are being made and not when the
 * scene has its own intro for the host to start (that keeps the explanation panel).
 */
export function inMinigameFrame(state: RoomSnapshot | null | undefined, stage: Stage | null | undefined, now = Date.now()): stage is Stage {
  if (!state || !stage || stage.kind !== 'minigame') return false;
  if (state.view.status !== 'RUNNING' && state.view.status !== 'PAUSED') return false;
  if (stage.teams?.forming) return false;
  // A minigame draw in one scene shows its cards first (the game is not known until it is drawn).
  if (drawShowing(stage, now)) return true;
  if (!stage.minigame || (stage.explain && !stage.explain.auto)) return false;
  return true;
}

/** The moment a framed minigame is in, redrawn when its countdown ends (one timer, not every frame). */
export function useMinigameMoment(state: RoomSnapshot | null | undefined, stage: Stage | null | undefined, offset: number): Moment | null {
  const now = Date.now() + offset;
  const framed = inMinigameFrame(state, stage, now);
  const startsAt = framed ? stage.minigame?.startsAt ?? null : null;
  // A drawn game's show ends at `until`: then its Ready moment (or its own intro) follows.
  const drawUntil = stage?.minigameDraw?.drawn?.until ?? null;
  const [tick, redraw] = useState(0);
  useEffect(() => {
    const waits = [startsAt, drawUntil].flatMap(at => at ? [Date.parse(at) - (Date.now() + offset)] : []).filter(wait => wait > 0);
    if (!waits.length) return;
    const timer = setTimeout(() => redraw(count => count + 1), Math.min(...waits) + 20);
    return () => clearTimeout(timer);
  }, [startsAt, drawUntil, offset, tick]);
  return framed ? minigameMoment(state!, stage, now) : null;
}

/** The moments every minigame shares; null for Play, Done and the result, which the game draws itself. */
export function MinigameMoment({ state, stage, moment, offset, remaining, screen, disabled, onReady }: {
  state: RoomSnapshot; stage: Stage; moment: Moment; offset: number; remaining: number | null; screen: boolean; disabled: boolean; onReady: () => void;
}) {
  if (moment === 'intro') return screen ? <ExplainScreen state={state} stage={stage} remaining={remaining} offset={offset} />
    : state.role === 'player' ? <MinigamePhoneIntro state={state} stage={stage} remaining={remaining} disabled={disabled} onReady={onReady} /> : null;
  if (moment === 'countdown') return <Count state={state} stage={stage} offset={offset} screen={screen} />;
  if (moment === 'paused' && (screen || state.role === 'player')) return <MinigamePaused screen={screen} remaining={remaining} />;
  return null;
}

function Count({ state, stage, offset, screen }: { state: RoomSnapshot; stage: Stage; offset: number; screen: boolean }) {
  const now = useServerNow(offset, true);
  const left = Date.parse(stage.minigame!.startsAt!) - now;
  if (left > 0 && screen) return <div className="results-slot"><CountMoment state={state} stage={stage} left={left} /></div>;
  return left > 0 ? <MinigameCount left={left} game={stage.minigame!.game as MinigameKey} /> : null;
}
