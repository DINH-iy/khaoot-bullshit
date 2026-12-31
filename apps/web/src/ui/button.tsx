import type { MouseEventHandler } from 'react';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import './components.css';

export type ButtonKind = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger';

/**
 * The app's button. `dark` is for Add; `danger` is outlined red (`solid` for the last confirm in a dialog).
 * Icon-only buttons need `aria`. `busy` keeps the size, shows a spinner and blocks clicks; `kbd` shows its key.
 */
export function Button({ label, kind = 'primary', size = 'md', icon, kbd, busy = false, busyLabel, disabled = false, full = false, solid = false, aria, type = 'button', onClick, className, savesPopup = false }: {
  label?: string; kind?: ButtonKind; size?: 'sm' | 'md' | 'lg'; icon?: IconName; kbd?: string; busy?: boolean; busyLabel?: string;
  disabled?: boolean; full?: boolean; solid?: boolean; aria?: string; type?: 'button' | 'submit'; onClick?: MouseEventHandler<HTMLButtonElement>; className?: string | undefined;
  /** The button that saves the popup it is in: *Save* in the question before unsaved work is closed presses it. */
  savesPopup?: boolean;
}) {
  const t = useTexts('ui-components');
  const iconOnly = !label;
  const iconSize = size === 'lg' ? 18 : size === 'sm' ? 14 : 15;
  const text = busy && busyLabel ? busyLabel : label;
  const classes = ['ui-button', 'ui-press', kind, size, full && 'full', iconOnly && 'icon-only', solid && 'solid', className].filter(Boolean).join(' ');
  return <button type={type} className={classes} disabled={disabled || busy} aria-busy={busy || undefined} aria-label={iconOnly ? aria : undefined}
    title={iconOnly ? aria : undefined} data-popup-save={savesPopup || undefined} onClick={onClick}>
    {busy ? <Icon name="loader-circle" size={iconSize} className="ui-spinner" label={iconOnly || !busyLabel ? t('working') : undefined} />
      : icon && <Icon name={icon} size={iconSize} />}
    {text && <span className="ui-ell">{text}</span>}
    {kbd && !busy && <span className="ui-kbd" aria-hidden="true">{kbd}</span>}
  </button>;
}
