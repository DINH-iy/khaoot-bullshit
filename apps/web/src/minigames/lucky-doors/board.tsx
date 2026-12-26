import { DoorsViewSchema, type MinigameSettings } from '@party/contracts';
import './lucky-doors.css';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { PhoneTitle } from '../shared/frame/phone-title.js';
import type { StepControlProps, StepRenderer } from '../shared/steps/step-game.js';

const c = (key: TextKeyOf<'controls'>, values?: Record<string, string | number>) => translate('controls', key, values);

/** The doors as the buttons (page 68): as large as the phone allows, up to three beside each other, more in rows of two (of four on a phone on its side). */
function DoorPicker({ options, settings, disabled, onChoose, votes, note }: StepControlProps) {
  const doorsMilli = (settings as MinigameSettings<'lucky-doors'>).doorsMilli; const count = doorsMilli.length;
  return <div className="mg-field doors-field">
    <PhoneTitle text={translate('lucky-doors', 'pick')} />
    <div className="mg-field-area">
      <div className={`door-picks${votes ? ' is-voted' : ''}${count > 3 ? ' is-rows' : ''}`} role="group" aria-label={c('doors')}>
        {Array.from({ length: count }, (_, index) => { const voted = votes?.find(vote => vote.option === String(index))?.count ?? 0; const top = votes ? Math.max(...votes.map(vote => vote.count)) : 0;
          return <div key={index} className="door-slot">
            <button type="button" className={`play-tile door-pick${voted > 0 && voted === top ? ' is-chosen' : ''}`} disabled={disabled || !options.includes(String(index))}
              aria-label={c('door', { number: index + 1 })} onClick={() => onChoose(String(index))}><span className="play-word" aria-hidden="true">{index + 1}</span></button>
            {votes && <span className="door-votes">{voted > 0 ? c(voted === 1 ? 'oneVote' : 'votes', { count: voted }) : ''}</span>}
          </div>; })}
      </div>
    </div>
    {note && <p className="mg-field-note">{note}</p>}
  </div>;
}

export const doors: StepRenderer = {
  question: () => c('chooseDoor'),
  label: option => c('door', { number: Number(option) + 1 }),
  board: (side, settings) => {
    const picked = DoorsViewSchema.safeParse(side.view).data?.picked ?? null; const count = (settings as MinigameSettings<'lucky-doors'>).doorsMilli.length;
    return <ol className="mg-doors step-doors" aria-label={c('doors')}>{Array.from({ length: count }, (_, index) => <li key={index} className={`mg-door${picked === index ? ' picked' : ''}`}>{index + 1}</li>)}</ol>;
  },
  controls: props => <DoorPicker {...props} />,
  controlsShowBoard: true,
};
