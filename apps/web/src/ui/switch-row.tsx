import { useId } from 'react';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { UI_TEXTS } from './components.text.js';
import './components.css';

/**
 * A setting that is on or off: label and hint on the left, the switch on the right. `locked` names who set it
 * (“Game”) and keeps it as it is. Labels never wrap; the hint may.
 */
export function SwitchRow({ label, hint, on, onChange, disabled = false, locked, surface = 'desktop' }: {
  label: string; hint?: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean; locked?: string; surface?: 'desktop' | 'phone';
}) {
  const t = useTexts(UI_TEXTS);
  const labelId = useId(); const hintId = useId();
  const off = disabled || Boolean(locked);
  return <div className={`ui-control-row${surface === 'phone' ? ' phone' : ''}${disabled ? ' disabled' : ''}`}>
    <span className="ui-control-text">
      <span className="ui-control-label"><span id={labelId} className="ui-ell">{label}</span>
        {locked && <span className="ui-lock" title={t('lockedBy', { who: locked })}><Icon name="lock" size={10} />{locked}</span>}</span>
      {hint && <span id={hintId} className="ui-hint">{hint}</span>}
    </span>
    <button type="button" role="switch" className="ui-switch ui-press" aria-checked={on} aria-labelledby={labelId} aria-describedby={hint ? hintId : undefined}
      disabled={off} onClick={() => onChange(!on)} />
  </div>;
}
