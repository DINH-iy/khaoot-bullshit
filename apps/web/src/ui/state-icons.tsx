import { useEffect, useState } from 'react';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { UI_TEXTS } from './components.text.js';
import { Button, type ButtonKind } from './button.js';
import './motion.css';

/**
 * Icons that show the state they control (docs/design/style.md › Icons show the state they control).
 * TurnIcon: a chevron turns 180° when open; `degrees={45}` turns + into ✕.
 */
export function TurnIcon({ name, turned, degrees = 180, size }: { name: IconName; turned: boolean; degrees?: number; size?: number }) {
  return <span className={`ui-turn${turned ? ' turned' : ''}`} style={{ '--turn': `${degrees}deg` } as React.CSSProperties} aria-hidden="true"><Icon name={name} size={size} /></span>;
}

/** Two icons in one place that crossfade with a quarter turn: menu ↔ ✕, play ↔ pause, sound ↔ muted. Still swaps with reduced motion. */
export function SwapIcon({ on, off, to, size }: { on: boolean; off: IconName; to: IconName; size?: number }) {
  return <span className={`ui-swap${on ? ' on' : ''}`} aria-hidden="true"><Icon name={off} size={size} className="ui-swap-off" /><Icon name={to} size={size} className="ui-swap-to" /></span>;
}

/** A copy button: copies `text`, shows a check for 1.5 s (✕ if copying failed), and says so to screen readers. */
export function CopyButton({ text, label, kind = 'secondary', size = 'md', showLabel = false }: { text: string; label: string; kind?: ButtonKind; size?: 'sm' | 'md' | 'lg'; showLabel?: boolean }) {
  const t = useTexts(UI_TEXTS);
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => { if (state === 'idle') return; const timer = setTimeout(() => setState('idle'), 1500); return () => clearTimeout(timer); }, [state]);
  const said = state === 'copied' ? t('copied') : state === 'failed' ? t('copyFailed') : label;
  return <>
    <Button kind={kind} size={size} {...(showLabel ? { label: said } : { aria: said })} icon={state === 'copied' ? 'check' : state === 'failed' ? 'x' : 'copy'}
      className={state === 'copied' ? 'ui-copied' : undefined}
      onClick={() => { void navigator.clipboard.writeText(text).then(() => setState('copied'), () => setState('failed')); }} />
    <span className="visually-hidden" role="status">{state === 'idle' ? '' : said}</span>
  </>;
}
