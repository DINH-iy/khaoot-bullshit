import { Mark } from '../../presentation/mark-icons.js';
import { Icon } from '../../presentation/icons.js';
import './majority.css';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import type { StepControlProps, StepRenderer, StepScreenProps } from '../shared/steps/step-game.js';
import { SideFace } from '../shared/steps/side-face.js';

const c = (key: TextKeyOf<'controls'>, values?: Record<string, string | number>) => translate('controls', key, values);

/** Left or right (board Mg_majority): hush, how many picked, and two big coloured tiles. */
function SidePicker({ options, sides, disabled, onChoose, note }: StepControlProps) {
  const picked = sides.filter(side => !side.options).length;
  return <div className="mg-field majority-field">
    <div className="mg-field-area">
      <span className="majority-hush" aria-hidden="true">🤫</span>
      <div><p className="mg-field-title">{translate('majority', 'noTalking')}</p><p className="mg-field-sub" role="status">{translate('majority', 'picked', { picked, total: sides.length })}</p></div>
    </div>
    <div className="majority-picks">
      {(['left', 'right'] as const).map(option => <button key={option} type="button" className={`majority-pick is-${option}`} disabled={disabled || !options.includes(option)} onClick={() => onChoose(option)}>
        <Icon name={option === 'left' ? 'arrow-left' : 'arrow-right'} size={40} />{c(option)}</button>)}
    </div>
    <p className="mg-field-note">{note ?? translate('majority', 'rule')}</p>
  </div>;
}

/** Board MgTv_majority while the sides pick: the two big sides with a “?” (the counts stay secret until the reveal) and who has picked. */
function Screen({ state, sides }: StepScreenProps) {
  const picked = sides.filter(side => !side.options);
  return <div className="majority-screen mg-tv-fill">
    <div className="majority-cols" aria-hidden="true">{(['left', 'right'] as const).map(option => <div key={option} className={`majority-col is-${option}`}>
      <Icon name={option === 'left' ? 'arrow-left' : 'arrow-right'} size={84} /><span className="majority-col-count">?</span></div>)}</div>
    <p className="majority-screen-line" role="status"><span className="majority-faces">{picked.slice(0, 12).map(side => <SideFace key={side.teamId ?? side.playerId} state={state} side={side} size={36} />)}</span>
      {translate('majority', 'picked', { picked: picked.length, total: sides.length })}</p>
  </div>;
}

export const majority: StepRenderer = {
  question: () => c('majority'),
  label: option => <span className="side-choice"><Mark text={option === 'left' ? '←' : '→'} />{c(option === 'left' ? 'left' : 'right')}</span>,
  // Only whether a side has chosen: what it chose stays secret until the reveal.
  board: side => <span className={`step-chosen${side.options ? '' : ' yes'}`}>{side.options ? '…' : c('chosen')}</span>,
  controls: props => <SidePicker {...props} />,
  controlsShowBoard: true,
  screen: props => <Screen {...props} />,
};
