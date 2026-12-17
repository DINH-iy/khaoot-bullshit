import type { CSSProperties } from 'react';
import './wheel-confetti.css';

/** Two short bursts from the sides leave the selected answer readable. */
export function WheelConfetti() {
  return <div className="wheel-confetti" aria-hidden="true">
    {Array.from({ length: 76 }, (_, i) => <i key={i} style={{
      left: i % 2 ? '100%' : '0%',
      background: ['#ffcc42', '#60ebff', '#ff658e', '#86ffab', '#fff', '#cb8dff'][i % 6],
      '--dx': (i % 2 ? -1 : 1) * (8 + i * 31 % 53) + 'cqw',
      '--dy': -(28 + i * 17 % 61) + 'cqh',
      '--twist': (i % 2 ? -1 : 1) * (320 + i * 73 % 800) + 'deg',
      '--flight': 1.25 + i * 37 % 80 / 100 + 's',
      animationDelay: i * 53 % 175 + 'ms',
    } as CSSProperties} />)}
  </div>;
}
