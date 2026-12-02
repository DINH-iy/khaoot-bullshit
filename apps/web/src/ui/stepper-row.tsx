import { useEffect, useId, useState } from 'react';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { UI_TEXTS } from './components.text.js';
import { clampValue, parseTyped, stepValue } from './stepper.js';
import './components.css';

/**
 * A number setting with − and +: label and hint on the left, the stepper on the right. Typing works too; the
 * value is kept within min and max and saved when the field is left or Enter is pressed.
 */
export function StepperRow({ label, hint, value, onChange, step = 1, min, max, unit, disabled = false }: {
  label: string; hint?: string; value: number; onChange: (value: number) => void; step?: number; min?: number; max?: number; unit?: string; disabled?: boolean;
}) {
  const t = useTexts(UI_TEXTS);
  const hintId = useId();
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const limits = { step, ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) };
  const commit = () => { const typed = parseTyped(text, limits); if (typed === null) setText(String(value)); else if (typed !== value) onChange(typed); else setText(String(value)); };
  return <div className={`ui-control-row${disabled ? ' disabled' : ''}`} style={{ alignItems: 'center' }}>
    <span className="ui-control-text">
      <span className="ui-control-label"><span className="ui-ell">{label}</span></span>
      {hint && <span id={hintId} className="ui-hint">{hint}</span>}
    </span>
    <span className="ui-stepper ui-field">
      <button type="button" className="ui-press" aria-label={t('less')} disabled={disabled || (min !== undefined && value <= min)}
        onClick={() => onChange(stepValue(value, -1, limits))}><Icon name="minus" size={14} /></button>
      <input type="text" inputMode="decimal" aria-label={label} aria-describedby={hint ? hintId : undefined} disabled={disabled} value={text}
        onChange={event => setText(event.target.value)} onBlur={commit}
        onKeyDown={event => {
          if (event.key === 'Enter') commit();
          else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); onChange(stepValue(value, event.key === 'ArrowUp' ? 1 : -1, limits)); }
        }} />
      {unit && <span className="ui-stepper-unit" aria-hidden="true">{unit}</span>}
      <button type="button" className="ui-press" aria-label={t('more')} disabled={disabled || (max !== undefined && value >= max)}
        onClick={() => onChange(clampValue(stepValue(value, 1, limits), limits))}><Icon name="plus" size={14} /></button>
    </span>
  </div>;
}
