import { useEffect, useState } from 'react';
import { Icon, type IconName } from '../../presentation/icons.js';
import { COURSE_WIDTH, SPEED_RUN_COURSE, SPEED_RUN_START, type MinigameSettings, type RaceDirection } from '@party/contracts';
import { translate, useTexts } from '../../i18n/texts.js';
import type { StepControlProps, StepRenderer } from '../shared/steps/step-game.js';
import './speed-run.css';

const ARROWS: Record<RaceDirection, IconName> = { up: 'arrow-up', left: 'arrow-left', down: 'arrow-down', right: 'arrow-right' };
/** The pad's places: one on top, three below (page 68). */
const SLOTS: readonly RaceDirection[] = ['up', 'left', 'down', 'right'];

export function SpeedRunBoard({ cell = SPEED_RUN_START, course = SPEED_RUN_COURSE }: { cell?: number; course?: readonly string[] }) {
  const t = useTexts('speed-run');
  return <div className="speed-run-board" role="img" style={{ gridTemplateColumns: `repeat(${COURSE_WIDTH}, minmax(0, 1fr))` }}
    aria-label={`${t('course')}. ${t('position', { row: Math.floor(cell / COURSE_WIDTH) + 1, column: cell % COURSE_WIDTH + 1 })}`}>
    {/* Flat tiles (page 68): the floor, walls, the green flag, and the runner as a round piece in the accent. */}
    {course.join('').split('').map((tile, index) => <span key={index} aria-hidden="true"
      className={`race-cell${tile === '#' ? ' wall' : ''}${index === cell ? ' runner' : ''}${tile === 'F' ? ' finish' : ''}`}>
      {tile === 'F' && index !== cell ? <Icon name="flag" size={24} className="race-flag" /> : null}
    </span>)}
  </div>;
}

/** A seeded shuffle of the four arrows (the same for this player all round), never the straight order. */
export function scrambledArrows(seed: string): RaceDirection[] {
  let hash = [...seed].reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0, 2166136261);
  const next = () => { hash = (Math.imul(hash ^ (hash >>> 15), 2246822507) + 1) >>> 0; return hash; };
  for (let attempt = 0; attempt < 8; attempt++) {
    const order = [...SLOTS];
    for (let index = order.length - 1; index > 0; index--) { const swap = next() % (index + 1); [order[index], order[swap]] = [order[swap]!, order[index]!]; }
    if (order.some((direction, index) => direction !== SLOTS[index])) return order;
  }
  return ['right', 'up', 'left', 'down'];
}

/** The run's time so far (0:12.4), ten times a second. */
function useRunTime(startsAt: number, offset: number) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now() + offset), 100); return () => clearInterval(timer); }, [offset]);
  const tenths = Math.max(0, Math.floor((now - startsAt) / 100));
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}

/** The arrow pad (page 68): moves into a wall are greyed; scrambled arrows stand in other places and say so. */
function SpeedRunPad({ options, settings, disabled, onChoose, seed, startsAt, offset, team, note }: StepControlProps) {
  const t = useTexts('speed-run');
  const scrambled = (settings as MinigameSettings<'speed-run'>).scrambled === true;
  const order = scrambled ? scrambledArrows(seed) : SLOTS;
  const time = useRunTime(startsAt, offset);
  return <div className={`speed-pad-area${scrambled ? ' is-scrambled' : ''}`}>
    <p className="visually-hidden" role="timer">{t('reachFlag', { time })}</p>
    {scrambled && <p className="mg-field-note speed-scrambled"><Icon name="shuffle" size={18} /> {t('scrambled')}</p>}
    {/* A team shares one runner. */}
    {team && <p className="speed-team"><Icon name="users" size={20} /><span><strong>{t('shareRunner', { team })}</strong><small>{note ?? t('anyoneMoves')}</small></span></p>}
    <div className="speed-pad" role="group" aria-label={t('pad')}>
      {order.map((direction, index) => <button key={direction} type="button" className={`play-second speed-arrow slot-${index}`} disabled={disabled || !options.includes(direction)}
        aria-label={translate('speed-run', direction)} onClick={() => onChoose(direction)}><Icon name={ARROWS[direction]} size={58} /></button>)}
    </div>
  </div>;
}

export const speedRunRenderer: StepRenderer = {
  question: () => translate('speed-run', 'move'),
  label: option => {
    const direction = option as RaceDirection;
    return <><Icon name={ARROWS[direction]} size={18} /> {translate('speed-run', direction)}</>;
  },
  board: (side, settings) => <SpeedRunBoard cell={(side.view as { cell: number } | null)?.cell ?? SPEED_RUN_START} course={(settings as MinigameSettings<'speed-run'>).course ?? SPEED_RUN_COURSE} />,
  controls: props => <SpeedRunPad {...props} />,
};
