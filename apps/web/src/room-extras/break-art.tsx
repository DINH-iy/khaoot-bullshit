/**
 * The break screen's drawn graphic (owner, 14 Dec 2026: no box around an emoji; 16 Dec 2026: a smoke break is a cigarette,
 * not a coffee cup): a cigarette resting over its ashtray in the game's own colours, its ember glowing, smoke curling up
 * from the tip and a few dots drifting by. With reduced motion it stands still.
 */
export function BreakArt() {
  return <svg className="break-art" viewBox="0 0 240 220" aria-hidden="true">
    <ellipse className="break-art-glow" cx="120" cy="150" rx="104" ry="58" />
    {[[46, 70, 0], [214, 70, 1.4], [184, 196, 2.6], [40, 140, 3.4]].map(([x, y, delay], index) =>
      <circle key={index} className="break-art-dot" cx={x} cy={y} r={index % 2 ? 4 : 6} style={{ animationDelay: `${-delay!}s` }} />)}
    <g className="break-art-steam">
      {/* Two uneven wisps rising from the ember. */}
      {(['M195 122c-12-14 12-22 0-36s14-22 2-40', 'M201 124c10-12-8-22 4-34s-6-20 6-30'] as const).map((d, index) =>
        <path key={index} d={d} style={{ animationDelay: `${-index * 1.3}s` }} />)}
    </g>
    <ellipse className="break-art-saucer" cx="120" cy="184" rx="86" ry="14" />
    <ellipse className="break-art-tray" cx="120" cy="181" rx="62" ry="8" />
    <g className="break-art-cigarette" transform="rotate(-14 120 150)">
      <rect className="break-art-filter" x="38" y="138" width="50" height="24" rx="6" />
      <rect className="break-art-paper" x="86" y="138" width="98" height="24" />
      <path className="break-art-band" d="M88 138v24" />
      <rect className="break-art-ash" x="182" y="138" width="12" height="24" />
      <ellipse className="break-art-ember" cx="196" cy="150" rx="6" ry="12" />
      <path className="break-art-shine" d="M44 144h132" />
    </g>
  </svg>;
}
