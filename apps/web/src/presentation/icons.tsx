import { useRef, type CSSProperties } from 'react';
import { ICONS, type IconName } from './icon-paths.js';

export type { IconName } from './icon-paths.js';

/**
 * An icon in the text colour; `turn` rotates it (degrees). Decorative unless it has a `label`.
 * With `size` (px) it is that size; without, it is a text icon (class text-icon): 1em, sized by the CSS around it.
 */
export function Icon({ name, size, turn = 0, label, className }: { name: IconName; size?: number | undefined; turn?: number; label?: string | undefined; className?: string | undefined }) {
  const style: CSSProperties | undefined = turn ? { transform: `rotate(${turn}deg)` } : undefined;
  // An icon that shows a state (play ↔ pause, copy → check, eye ↔ eye-off) pops in when its name changes, so every
  // screen gets the swap animation for free (docs/design/style.md › Icons show the state they control). The first
  // name renders still; after a change each new name remounts and plays .app-icon-swap once.
  const first = useRef(name); const changed = useRef(false);
  if (name !== first.current) changed.current = true;
  return <svg key={changed.current ? name : undefined} data-icon={name}
    className={`app-icon${size ? '' : ' text-icon'}${changed.current ? ' app-icon-swap' : ''}${className ? ` ${className}` : ''}`} width={size ?? '1em'} height={size ?? '1em'} viewBox="0 0 24 24" focusable="false" style={style}
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
    <path d={ICONS[name]} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}
