/**
 * The break screen's drawn graphic (owner, 14 Dec 2026: no box around an emoji): a steaming mug on its saucer in the
 * game's own colours, the steam curling up, the mug rocking gently and a few dots drifting by. With reduced motion it
 * stands still. The game can show its own picture or GIF instead (Game settings → Room).
 */
export function BreakArt() {
  return <svg className="break-art" viewBox="0 0 240 220" aria-hidden="true">
    <ellipse className="break-art-glow" cx="120" cy="150" rx="104" ry="58" />
    {[[46, 70, 0], [196, 58, 1.4], [184, 132, 2.6], [58, 140, 3.4]].map(([x, y, delay], index) =>
      <circle key={index} className="break-art-dot" cx={x} cy={y} r={index % 2 ? 4 : 6} style={{ animationDelay: `${-delay!}s` }} />)}
    <g className="break-art-steam">
      {[[96, 0], [120, 1.1], [144, .55]].map(([x, delay], index) =>
        <path key={index} d={`M${x} 92c-10-12 10-20 0-32s10-20 0-32`} style={{ animationDelay: `${-delay!}s` }} />)}
    </g>
    <g className="break-art-mug">
      <ellipse className="break-art-saucer" cx="120" cy="186" rx="78" ry="12" />
      <path className="break-art-handle" d="M166 118c26-6 34 26 6 38" />
      <path className="break-art-cup" d="M68 102h104l-8 66a18 18 0 0 1-18 16H94a18 18 0 0 1-18-16z" />
      <ellipse className="break-art-coffee" cx="120" cy="104" rx="50" ry="8" />
      <path className="break-art-shine" d="M84 118l4 46" />
    </g>
  </svg>;
}
