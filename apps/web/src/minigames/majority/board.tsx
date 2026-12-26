import { Mark } from '../../presentation/mark-icons.js';
import { Icon } from '../../presentation/icons.js';
import './majority.css';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import type { StepControlProps, StepRenderer, StepScreenProps } from '../shared/steps/step-game.js';
import { SideFace } from '../shared/steps/side-face.js';
import { PhoneTitle, TileWord } from '../shared/frame/phone-title.js';

const c = (key: TextKeyOf<'controls'>, values?: Record<string, string | number>) => translate('controls', key, values);

/** Left or right (page 68): the question, how many picked, and two tall tiles in the shared screen's colours. */
function SidePicker({ options, sides, disabled, onChoose, note }: StepControlProps) {
  const picked = sides.filter(side => !side.options).length;
  return <div className="mg-field majority-field">
    <div className="play-ask-block"><PhoneTitle size={46} text={translate('majority', 'ask')} />
      <p className="mg-field-note" role="status">{translate('majority', 'picked', { picked, total: sides.length })}</p>{note && <p className="mg-field-note">{note}</p>}</div>
    <div className="play-pair">
      {(['left', 'right'] as const).map(option => <button key={option} type="button" className={`play-tile majority-pick is-${option}`} disabled={disabled || !options.includes(option)} onClick={() => onChoose(option)}>
        <Icon name={option === 'left' ? 'arrow-left' : 'arrow-right'} size={110} /><TileWord text={c(option)} /></button>)}
    </div>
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
