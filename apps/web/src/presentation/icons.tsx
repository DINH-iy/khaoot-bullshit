import type { CSSProperties } from 'react';
import { ICONS, type IconName } from './icon-paths.js';

export type { IconName } from './icon-paths.js';

/**
 * An icon in the text colour; `turn` rotates it (degrees). Decorative unless it has a `label`.
 * With `size` (px) it is that size; without, it is a text icon (class text-icon): 1em, sized by the CSS around it.
 */
export function Icon({ name, size, turn = 0, label, className }: { name: IconName; size?: number | undefined; turn?: number; label?: string | undefined; className?: string | undefined }) {
  const style: CSSProperties | undefined = turn ? { transform: `rotate(${turn}deg)` } : undefined;
  return <svg className={`app-icon${size ? '' : ' text-icon'}${className ? ` ${className}` : ''}`} width={size ?? '1em'} height={size ?? '1em'} viewBox="0 0 24 24" focusable="false" style={style}
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
    <path d={ICONS[name]} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}
