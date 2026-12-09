import type { ReactNode } from 'react';
import { useTexts } from '../i18n/texts.js';
import { SETTINGS_TEXTS } from './room-settings.text.js';

/**
 * One setting as a row (boards HostRoomSettings*): the name and a short line under it on the left, the switch on the
 * right. `locked`: the game set it, shown with a badge and not changeable. `children`: the settings that belong to
 * this one, in an indented box under it while it is on.
 */
export function SettingToggle({ label, checked, onChange, disabled, hint, locked, children }: {
  label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; hint?: string; locked?: boolean; children?: ReactNode;
}) {
  const t = useTexts(SETTINGS_TEXTS);
  const row = <label className="room-toggle">
    <span className="room-toggle-copy"><span>{label}{locked && <em className="room-toggle-badge">{t('setByGame')}</em>}</span>{hint && <small>{hint}</small>}</span>
    <input className="room-toggle-track" type="checkbox" role="switch" aria-label={label} aria-checked={checked} checked={checked} disabled={disabled || locked}
      onChange={event => onChange(event.currentTarget.checked)} />
  </label>;
  if (children === undefined) return row;
  return <div className="room-toggle-group">{row}{checked && children && <div className="room-sub">{children}</div>}</div>;
}

/** A number with − and + (board UiStepper): for seconds, percentages and counts in the room settings. */
export function Stepper({ label, value, unit, min, max, step = 1, onChange, disabled, small }: {
  label: string; value: number; unit?: string; min: number; max: number; step?: number; onChange: (value: number) => void; disabled?: boolean; small?: boolean;
}) {
  const t = useTexts(SETTINGS_TEXTS);
  const go = (next: number) => { const clamped = Math.min(max, Math.max(min, next)); if (clamped !== value) onChange(clamped); };
  return <span className={`room-stepper${small ? ' is-small' : ''}`} role="group" aria-label={label}>
    <button type="button" aria-label={t('less', { name: label })} disabled={disabled || value <= min} onClick={() => go(value - step)}>−</button>
    <output aria-live="polite">{value}</output>{unit && <span className="room-stepper-unit">{unit}</span>}
    <button type="button" aria-label={t('more', { name: label })} disabled={disabled || value >= max} onClick={() => go(value + step)}>+</button>
  </span>;
}

/** A row with a name, a short line and its control on the right (a stepper, buttons, a picker). */
export function SettingRow({ label, hint, children, sub }: { label: string; hint?: string | undefined; children: ReactNode; sub?: boolean }) {
  return <div className={sub ? 'room-row is-sub' : 'room-row'}>
    <span className="room-toggle-copy"><span>{label}</span>{hint && <small>{hint}</small>}</span>
    <span className="room-row-control">{children}</span>
  </div>;
}
