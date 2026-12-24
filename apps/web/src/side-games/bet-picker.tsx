import { useId } from 'react';
import { st } from './side-api.js';

/**
 * The bet (board 52): "Bet" on the left, the amounts as one segmented row. Radios, so the arrow keys move between them.
 * `label` names an amount (Free for 0); an amount that is more than you have is left out of reach.
 */
export function BetPicker<Amount extends number>({ amounts, value, onChange, disabled = false, max, label = String }: {
  amounts: readonly Amount[]; value: Amount; onChange: (amount: Amount) => void; disabled?: boolean; max?: number; label?: (amount: Amount) => string;
}) {
  const name = useId();
  return <fieldset className="bet-picker" disabled={disabled}><legend>{st('bet')}</legend>
    <span className="bet-options">{amounts.map(amount => <label key={amount} className={value === amount ? 'chosen' : ''}>
      <input type="radio" name={name} checked={value === amount} disabled={max !== undefined && amount > max} onChange={() => onChange(amount)} />{label(amount)}
    </label>)}</span>
  </fieldset>;
}
