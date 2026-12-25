import type { CSSProperties } from 'react';
import './getting-ready.css';

/**
 * The one ring of Getting ready (page 56): around a face, in the host's line and note, behind the game's name. It fills
 * with `share`; null is a small piece that goes round. Never read out: the text next to it says what happens.
 */
export function ReadyRing({ size, thickness, share, done = false, className = '' }: { size: number; thickness: number; share: number | null; done?: boolean; className?: string }) {
  const middle = size / 2; const radius = middle - thickness / 2;
  return <svg className={`gr-ring${share === null ? ' is-turning' : ''}${done ? ' is-done' : ''}${className ? ` ${className}` : ''}`} viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
    <circle className="gr-track" cx={middle} cy={middle} r={radius} strokeWidth={thickness} />
    <circle className="gr-fill" cx={middle} cy={middle} r={radius} strokeWidth={thickness} pathLength={100} strokeDasharray="100" transform={`rotate(-90 ${middle} ${middle})`}
      style={{ '--gr-gap': 100 - Math.round((share ?? .1) * 100) } as CSSProperties} />
  </svg>;
}
