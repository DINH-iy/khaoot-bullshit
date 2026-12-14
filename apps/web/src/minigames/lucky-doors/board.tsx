import { DoorsViewSchema, type MinigameSettings } from '@party/contracts';
import './lucky-doors.css';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { currentLanguage } from '../../i18n/language.js';
import { formatPoints } from '../../room/results.js';
import type { StepControlProps, StepRenderer } from '../shared/steps/step-game.js';

const c = (key: TextKeyOf<'controls'>, values?: Record<string, string | number>) => translate('controls', key, values);

/** What hides behind the doors, smallest first ("0, 5 or 10"): never which door has what. */
function behind(doorsMilli: readonly string[]) {
  const values = [...new Set(doorsMilli)].sort((a, b) => Number(a) - Number(b)).map(formatPoints);
  return new Intl.ListFormat(currentLanguage(), { type: 'disjunction' }).format(values);
}

/** The doors as the buttons (board Mg_doors): coloured doors with their number, one row up to 4, then two rows. */
function DoorPicker({ options, settings, disabled, onChoose, votes, note }: StepControlProps) {
  const doorsMilli = (settings as MinigameSettings<'lucky-doors'>).doorsMilli; const count = doorsMilli.length;
  return <div className="mg-field doors-field">
    <div className="mg-field-target"><p className="mg-field-title">{translate('lucky-doors', 'pick')}</p><p className="mg-field-sub">{translate('lucky-doors', 'behind', { values: behind(doorsMilli) })}</p></div>
    <div className="mg-field-area">
      <div className={`door-picks${votes ? ' is-voted' : ''}`} role="group" aria-label={c('doors')} style={{ gridTemplateColumns: `repeat(${count <= 4 ? count : Math.ceil(count / 2)}, minmax(0, 1fr))` }}>
        {Array.from({ length: count }, (_, index) => { const voted = votes?.find(vote => vote.option === String(index))?.count ?? 0; const top = votes ? Math.max(...votes.map(vote => vote.count)) : 0;
          return <div key={index} className="door-slot">
            <button type="button" className={`door-pick door-${index}${voted > 0 && voted === top ? ' is-leading' : ''}`} disabled={disabled || !options.includes(String(index))}
              aria-label={c('door', { number: index + 1 })} onClick={() => onChoose(String(index))}>
              <span className="door-panel"><span className="door-number" aria-hidden="true">{index + 1}</span></span><span className="door-panel" /><span className="door-knob" aria-hidden="true" />
            </button>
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
