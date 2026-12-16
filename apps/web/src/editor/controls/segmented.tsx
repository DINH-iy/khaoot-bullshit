import { useId } from 'react';
import { InfoTip } from './info-tip.js';
import { Icon, type IconName } from './icons.js';

/**
 * One setting with a few choices, shown as buttons (the pressed one is the current
 * choice) instead of a dropdown that hides them. Short labels sit side by side;
 * `stacked` puts longer ones in a short list, one per row, like radio buttons. A
 * choice's hint is behind an ⓘ next to it (and read out with the choice).
 */
export interface Choice<T extends string> { value: T; label: string; hint?: string; icon?: IconName }
export function Segmented<T extends string>({ label, value, choices, onChange, stacked = false, inline = false, cards = false, tiles = false }: {
  label: string; value: T; choices: readonly Choice<T>[]; onChange: (value: T) => void; stacked?: boolean; inline?: boolean; cards?: boolean; tiles?: boolean;
}) {
  const id = useId();
  // `cards` (board MinigameMusic): one card per choice with its icon, name, the hint as a second line, and the radio on the right.
  // `tiles` (owner, 15 Dec 2026: the round graphics must fit without scrolling): small centred tiles, two or three to a row,
  // icon over name; the chosen one's hint under them.
  if (tiles) { const chosen = choices.find(choice => choice.value === value);
    return <div className="ed-choice"><p className="field-title" aria-hidden="true">{label}</p>
      <div className="choice-tiles" role="group" aria-label={label}>{choices.map(choice => <button key={choice.value} type="button" className="choice-tile" title={choice.hint} aria-description={choice.hint}
        aria-pressed={value === choice.value} onClick={() => { if (value !== choice.value) onChange(choice.value); }}>
        {choice.icon && <Icon name={choice.icon} size={18} />}<span>{choice.label}</span></button>)}</div>
      {chosen?.hint && <p className="hint">{chosen.hint}</p>}</div>; }
  if (cards) return <div className="ed-choice"><p className="field-title" aria-hidden="true">{label}</p>
    <div className="choice-cards" role="group" aria-label={label}>{choices.map(choice => <button key={choice.value} type="button" className="choice-card" aria-description={choice.hint} aria-pressed={value === choice.value} onClick={() => { if (value !== choice.value) onChange(choice.value); }}>
      {choice.icon && <span className="choice-card-icon" aria-hidden="true"><Icon name={choice.icon} size={16} /></span>}
      <span className="choice-card-text"><strong>{choice.label}</strong>{choice.hint && <small aria-hidden="true">{choice.hint}</small>}</span><span className="seg-radio" aria-hidden="true" /></button>)}</div></div>;
  return <div className={`ed-choice${inline ? ' inline' : ''}`}>
    <p className="field-title" aria-hidden="true">{label}</p>
    <div className={`segmented${stacked ? ' stacked' : ''}`} role="group" aria-label={label}>
      {choices.map((choice, index) => {
        const button = <button key={choice.value} type="button" aria-pressed={value === choice.value} aria-describedby={choice.hint ? `${id}-${index}` : undefined} onClick={() => { if (value !== choice.value) onChange(choice.value); }}>
          {stacked && <span className="seg-radio" aria-hidden="true" />}{choice.label}</button>;
        return stacked ? <div key={choice.value} className="seg-row">{button}
          {choice.hint && <InfoTip label={`About “${choice.label}”`}>{choice.hint}</InfoTip>}</div> : button;
      })}
    </div>
    {choices.map((choice, index) => choice.hint && <span key={choice.value} id={`${id}-${index}`} hidden>{choice.hint}</span>)}
  </div>;
}
