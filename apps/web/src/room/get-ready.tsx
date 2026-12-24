import { useEffect, useState } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Icon, type IconName } from '../presentation/icons.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import './get-ready.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const r = (key: TextKeyOf<'room'>) => translate('room', key);
const q = (key: TextKeyOf<'question'>, values?: Record<string, string | number>) => translate('question', key, values);

/** Milliseconds left of a round's “Get ready” countdown (0 when there is none or it is over); ticks only while it runs. */
export function useGetReady(until: string | undefined, offset: number): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    if (!until) return;
    const end = Date.parse(until); const tick = () => setNow(Date.now() + offset);
    tick(); if (Date.now() + offset >= end) return;
    const timer = setInterval(() => { tick(); if (Date.now() + offset >= end) clearInterval(timer); }, 100);
    return () => clearInterval(timer);
  }, [until, offset]);
  return until ? Math.max(0, Date.parse(until) - now) : 0;
}

const KINDS: Record<string, [IconName, string]> = {
  drawing: ['pencil', 'drawingRound'], text: ['type', 'writingRound'], order: ['list-ordered', 'orderRound'], media: ['image', 'pictureRound'],
};
function kindOf(stage: Stage): [IconName, string] {
  const kind = stage.input?.kind ?? '';
  if (kind === 'number') return ['sliders-horizontal', q('numberRound')];
  const known = KINDS[kind];
  return known ? [known[0], r(known[1] as TextKeyOf<'room'>)] : ['circle-help', q('questionRound')];
}

/**
 * Before an answer round (boards MPhone_ready, MTv_timer): “Up next”, the kind of round and the seconds counting down
 * over the whole screen. The shared screen shows the count as a ring and how many phones are there.
 */
export function GetReady({ stage, left, total, screen, players }: { stage: Stage; left: number; total: number; screen: boolean; players?: { ready: number; total: number } }) {
  const [icon, name] = kindOf(stage); const seconds = Math.ceil(left / 1000);
  const kind = stage.input?.kind;
  const hint = screen ? players ? q('readyScreen', players) : '' : q(kind === 'drawing' ? 'readyDraw' : kind === 'media' ? 'readyUpload' : 'readyAnswer');
  const share = total > 0 ? Math.min(1, left / total) : 0;
  // A phone (page 53, 35): under the round's line, a ring that empties with the seconds in it, the kind's icon and name.
  if (!screen) return <div className="get-ready is-phone" role="timer" aria-label={q('startsIn', { seconds })}>
    <h2 className="visually-hidden">{q('upNext')}: {name}</h2>
    <span className="get-ready-ring" style={{ '--ready-share': `${share * 100}%` } as React.CSSProperties} aria-hidden="true"><b key={seconds}>{seconds}</b></span>
    <span className="get-ready-kind" aria-hidden="true"><Icon name={icon} size={32} /></span>
    <p className="get-ready-kind-name" aria-hidden="true">{name}</p>
    <p className="visually-hidden">{hint}</p>
  </div>;
  return <div className={`get-ready${screen ? ' is-screen' : ''}`} role="timer" aria-label={q('startsIn', { seconds })}>
    <p className="get-ready-chip">{q('getReady')}</p>
    <div className="get-ready-body">
      <p className="get-ready-kicker">{q('upNext')}</p>
      <h2 className="get-ready-name"><Icon name={icon} size={screen ? 56 : 28} />{name}</h2>
      <span className="get-ready-count" style={{ '--ready-share': `${share * 100}%` } as React.CSSProperties} aria-hidden="true"><b key={seconds}>{seconds}</b></span>
      {hint && <p className="get-ready-hint">{hint}</p>}
    </div>
  </div>;
}
