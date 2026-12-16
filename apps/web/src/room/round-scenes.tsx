import type { CSSProperties, ReactNode } from 'react';

/**
 * The drawn round graphics for an occasion (Christmas, Birthday): one SVG scene at the shared screen's board size
 * (1440 × 810), cropped to fill any screen. Everything is placed once from a fixed seed, so every screen draws the same
 * picture. The middle stays clear for the round's texts.
 */
const W = 1440; const H = 810;

/** A small fixed pseudo-random sequence (mulberry32), so the scene is the same on every screen and every render. */
function seeded(seed: number) {
  let a = seed;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
type Point = readonly [number, number];
/** A point on a sagging string (a quadratic curve from a over c to b) and the string's angle there, in degrees. */
function along(a: Point, c: Point, b: Point, t: number) {
  const u = 1 - t;
  const x = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0]; const y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1];
  const dx = 2 * u * (c[0] - a[0]) + 2 * t * (b[0] - c[0]); const dy = 2 * u * (c[1] - a[1]) + 2 * t * (b[1] - c[1]);
  return { x, y, angle: Math.atan2(dy, dx) * 180 / Math.PI };
}
const curve = (a: Point, c: Point, b: Point) => `M${a[0]} ${a[1]}Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`;
/** Falls from above the screen to below it, starting part-way so the screen is never empty; still where reduced motion asks. */
const fall = (y: number, seconds: number, at: number): CSSProperties => ({ '--from': `${-(y + 40)}px`, '--to': `${H + 40 - y}px`, animationDuration: `${seconds}s`, animationDelay: `${-at * seconds}s` } as CSSProperties);

/** Rises from below the screen to above it (a balloon with its string), starting part-way. */
const rise = (y: number, seconds: number, at: number): CSSProperties => ({ '--from': `${H + 140 - y}px`, '--to': `${-(y + 340)}px`, animationDuration: `${seconds}s`, animationDelay: `${-at * seconds}s` } as CSSProperties);

function Scene({ children, className }: { children: ReactNode; className: string }) {
  return <svg className={`round-scene ${className}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">{children}</svg>;
}

/** Birthday: bunting swagged across both top corners, balloons floating up, confetti drifting down. */
const PARTY = ['#ff5a87', '#ffc53d', '#2ec4b6', '#8f6bff', '#ff8a3d'];
export function BirthdayScene() {
  const random = seeded(8);
  const strings: [Point, Point, Point][] = [[[-30, 18], [250, 190], [560, -6]], [[1470, 18], [1190, 190], [880, -6]]];
  const confetti = Array.from({ length: 46 }, (_, index) => ({ x: random() * W, y: random() * H, w: 7 + random() * 7, h: 12 + random() * 8, turn: random() * 360,
    color: PARTY[index % PARTY.length]!, round: random() < .3, seconds: 7 + random() * 6, at: random() }));
  // Balloons float up from below the screen and off the top, each at its own speed (owner, 15 Dec 2026); kept near the
  // edges, part-way up already so the screen is never empty. Still where reduced motion asks.
  const balloons = Array.from({ length: 10 }, (_, index) => ({ x: (index % 2 ? 1160 : 35) + Math.floor(index / 2) * 58 + random() * 25, y: 120 + random() * 600, color: PARTY[index % PARTY.length]!,
    s: .62 + random() * .4, seconds: 11 + random() * 7, at: random() }));
  return <Scene className="is-birthday">
    <defs>
      <radialGradient id="bd-sky" cx="50%" cy="42%" r="75%"><stop offset="0" stopColor="#47206b" /><stop offset=".6" stopColor="#2a1142" /><stop offset="1" stopColor="#170a26" /></radialGradient>
      <linearGradient id="bd-flag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <radialGradient id="bd-gloss" cx="35%" cy="28%" r="40%"><stop offset="0" stopColor="#fff" stopOpacity=".75" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      <filter id="bd-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30" /></filter>
    </defs>
    <rect width={W} height={H} fill="url(#bd-sky)" />
    {/* Soft party lights far behind. */}
    {[[220, 300, PARTY[3]], [1230, 260, PARTY[0]], [720, 760, PARTY[1]], [1080, 620, PARTY[2]], [380, 700, PARTY[4]]].map(([x, y, color], index) =>
      <circle key={index} cx={x as number} cy={y as number} r="120" fill={color as string} opacity=".22" filter="url(#bd-soft)" />)}
    <g className="round-scene-fall">{confetti.map((piece, index) => <g key={index} className="round-scene-faller" style={fall(piece.y, piece.seconds, piece.at)}>
      <g transform={`translate(${piece.x} ${piece.y}) rotate(${piece.turn})`}><g className="round-scene-spin" style={{ animationDuration: `${2 + (index % 5) * .6}s` }}>
        {piece.round ? <circle r={piece.w / 2} fill={piece.color} /> : <rect x={-piece.w / 2} y={-piece.h / 2} width={piece.w} height={piece.h} rx="2" fill={piece.color} />}</g></g></g>)}</g>
    {strings.map(([a, c, b], side) => <g key={side} className="round-scene-sway round-scene-bunting" style={{ animationDelay: `${-side * 1.3}s` }}>
      <path d={curve(a, c, b)} fill="none" stroke="#f3e6ff" strokeOpacity=".7" strokeWidth="3" />
      {Array.from({ length: 8 }, (_, index) => { const at = along(a, c, b, (index + .6) / 8.4); const color = PARTY[(index + side * 2) % PARTY.length]!;
        return <g key={index} transform={`translate(${at.x} ${at.y}) rotate(${side ? at.angle + 180 : at.angle})`}>
          <g className="round-scene-flutter" style={{ animationDelay: `${-index * .35 - side * .8}s` }}>
          <path d="M-27 0L27 0L0 62Z" fill={color} stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <path d="M-27 0L27 0L0 62Z" fill="url(#bd-flag)" /><path d="M-20 9L20 9" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" /></g></g>; })}
    </g>)}
    {balloons.map((balloon, index) => <g key={index} className="round-scene-faller" style={rise(balloon.y, balloon.seconds, balloon.at)}><g transform={`translate(${balloon.x} ${balloon.y}) scale(${balloon.s})`}>
      <g className="round-scene-bob" style={{ animationDelay: `${-index * .9}s`, animationDuration: `${4 + (index % 3) * .8}s` }}>
        <path d="M0 74C-14 110 16 130 2 170S-8 230 6 260" fill="none" stroke="#f3e6ff" strokeOpacity=".55" strokeWidth="2" />
        <ellipse rx="50" ry="62" fill={balloon.color} /><ellipse rx="50" ry="62" fill="url(#bd-gloss)" />
        <path d="M-7 60L7 60L4 70L-4 70Z" fill={balloon.color} /><ellipse cx="18" cy="16" rx="30" ry="40" fill="#000" opacity=".1" />
      </g></g></g>)}
    <GiftBurst />
  </Scene>;
}

/** Christmas: a winter night, a string of bulbs swagged across the top, snow drifting down, snowy hills with pine trees. */
const BULBS = ['#ff4d5e', '#ffc94a', '#3ddc84', '#4cb8ff', '#ff7ad9'];
function Pine({ x, y, size, star = false }: { x: number; y: number; size: number; star?: boolean }) {
  const tier = (top: number, half: number, bottom: number) => `M${x} ${y - top}L${x + half} ${y - bottom}L${x - half} ${y - bottom}Z`;
  return <g>
    <rect x={x - size * .07} y={y - size * .14} width={size * .14} height={size * .18} fill="#3b2617" />
    <path d={tier(size, size * .32, size * .52)} fill="#145c3a" /><path d={tier(size * .72, size * .42, size * .28)} fill="#11502f" />
    <path d={tier(size * .46, size * .52, size * .06)} fill="#0d4428" />
    {/* Snow on the tiers. */}
    <path d={`M${x - size * .2} ${y - size * .64}Q${x} ${y - size * .58} ${x + size * .2} ${y - size * .64}`} stroke="#fff" strokeOpacity=".85" strokeWidth={size * .03} fill="none" strokeLinecap="round" />
    <path d={`M${x - size * .3} ${y - size * .36}Q${x} ${y - size * .3} ${x + size * .3} ${y - size * .36}`} stroke="#fff" strokeOpacity=".8" strokeWidth={size * .03} fill="none" strokeLinecap="round" />
    {star && Array.from({ length: 14 }, (_, i) => <circle key={i} className="round-scene-bulb"
      cx={x + Math.sin(i * 2.4) * size * (.09 + .018 * i)} cy={y - size * (.76 - i * .046)}
      r={size * .023} fill={BULBS[i % BULBS.length]} style={{ animationDelay: -i * .27 + 's' }} />)}
    {star && <path className="round-scene-twinkle" d={`M${x} ${y - size - 22}l6 13 14 2-10 10 3 14-13-7-13 7 3-14-10-10 14-2Z`} fill="#ffd45e" />}
  </g>;
}
export function ChristmasScene() {
  const random = seeded(25);
  const swags: [Point, Point, Point][] = [[[-30, 14], [345, 132], [720, 4]], [[720, 4], [1095, 132], [1470, 14]]];
  const flakes = Array.from({ length: 80 }, () => ({ x: random() * W, y: random() * H, r: .9 + random() * random() * 3.6, o: .45 + random() * .55, seconds: 9 + random() * 10, at: random(), drift: 2.5 + random() * 3 }));
  return <Scene className="is-christmas">
    <defs>
      <linearGradient id="xm-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a1a33" /><stop offset=".65" stopColor="#123257" /><stop offset="1" stopColor="#1d4870" /></linearGradient>
      <radialGradient id="xm-moonlight" cx="50%" cy="40%" r="45%"><stop offset="0" stopColor="#9cc8ff" stopOpacity=".25" /><stop offset="1" stopColor="#9cc8ff" stopOpacity="0" /></radialGradient>
      <linearGradient id="xm-snow-back" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dbe8f7" /><stop offset="1" stopColor="#b5c9e2" /></linearGradient>
      <linearGradient id="xm-snow-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d6e3f3" /></linearGradient>
      <filter id="xm-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="7" /></filter>
    </defs>
    <rect width={W} height={H} fill="url(#xm-sky)" /><rect width={W} height={H} fill="url(#xm-moonlight)" />
    <WinterVillage />
    {/* Snowy hills and pines, low and to the sides so the texts stay clear. */}
    <path d="M0 655Q220 585 470 700Q720 795 980 712Q1200 640 1440 648V810H0Z" fill="url(#xm-snow-back)" />
    <Pine x={110} y={700} size={190} star /><Pine x={240} y={712} size={130} /><Pine x={1330} y={690} size={200} star /><Pine x={1205} y={708} size={128} /><Pine x={1110} y={722} size={92} />
    <path d="M0 742Q300 700 620 778Q900 820 1180 748Q1320 715 1440 728V810H0Z" fill="url(#xm-snow-front)" />
    <g className="round-scene-fall">{flakes.map((flake, index) => <g key={index} className="round-scene-faller" style={fall(flake.y, flake.seconds, flake.at)}>
      <circle className="round-scene-drift" cx={flake.x} cy={flake.y} r={flake.r} fill="#fff" opacity={flake.o} style={{ animationDuration: `${flake.drift}s`, animationDelay: `${-flake.at * flake.drift}s` }} /></g>)}</g>
    <ChristmasStar />
    {swags.map(([a, c, b], side) => <g key={side}>
      <path d={curve(a, c, b)} fill="none" stroke="#1b2a1f" strokeWidth="3" />
      {Array.from({ length: 12 }, (_, index) => { const at = along(a, c, b, (index + 1) / 13); const color = BULBS[(index + side * 3) % BULBS.length]!;
        return <g key={index} transform={`translate(${at.x} ${at.y}) rotate(${at.angle})`}>
          <g className="winter-bulb" style={{ '--on': (.08 + (side * 12 + index) * .029) + 's' } as CSSProperties}>
          <g className="round-scene-bulb" style={{ animationDelay: `${-((index * 7 + side * 3) % 10) * .23}s` }}>
            <circle cy="24" r="17" fill={color} opacity=".55" filter="url(#xm-glow)" />
            <rect x="-5" y="1" width="10" height="9" rx="2" fill="#2f3b33" />
            <path d="M0 9C9 9 11 22 9 29C7 36 3 40 0 40C-3 40-7 36-9 29C-11 22-9 9 0 9Z" fill={color} />
            <ellipse cx="-3" cy="20" rx="2.5" ry="6" fill="#fff" opacity=".55" /></g></g></g>; })}
    </g>)}
  </Scene>;
}

/** A wrapped parcel shakes on the first three notes and scatters paper on the downbeat. */
function GiftBurst() {
  const random = seeded(91);
  return <g className="birthday-opening">
    <g transform="translate(720 390)">
      <g className="gift-box">
        <rect x="-114" y="-49" width="228" height="166" rx="12" fill="#db326d" />
        <path d="M-112 -42H112V-12H-112Z" fill="#9b2252" />
        <rect x="-23" y="-49" width="46" height="166" fill="#ffd158" />
        <g className="gift-lid">
          <rect x="-128" y="-87" width="256" height="58" rx="10" fill="#ff6384" />
          <path d="M-23 -87H23V-29H-23Z" fill="#ffe684" />
          <path d="M0 -87C-147 -89 -75 -209 0 -87C76 -209 147 -89 0 -87Z" fill="none" stroke="#ffd04d" strokeWidth="19" />
          <circle cy="-96" r="20" fill="#fff1a7" />
        </g>
      </g>
      {Array.from({ length: 92 }, (_, i) => {
        const direction = i % 2 ? 1 : -1;
        const x = direction * (120 + random() * 690);
        const y = -100 - random() * 420;
        return <g key={i} className="gift-paper" style={{ '--x': x + 'px', '--peak': y + 'px',
          '--duration': 1.17 + random() * 1.28 + 's', '--spin': direction * (210 + random() * 620) + 'deg' } as CSSProperties}>
          <rect x="-6" y="-12" width="12" height={10 + random() * 23} rx="2" fill={PARTY[i % PARTY.length]} />
        </g>;
      })}
    </g>
  </g>;
}

function WinterVillage() {
  return <>
    <path d="M0 537L175 362L367 559L476 488L690 671L972 525L1108 579L1287 392L1440 515V810H0Z" fill="#274678" />
    <path d="M68 469L175 362L279 469L216 442L194 462L161 419L135 453L124 439Z M1190 494L1287 392L1394 478L1325 455L1310 467L1273 438L1243 478L1236 465Z" fill="#98b9ea" />
    {[272, 1147].map((x, i) => <g key={x} transform={`translate(${x} ${i ? 684 : 660}) scale(${i ? .84 : 1})`}>
      <rect x="-65" y="-68" width="130" height="94" fill="#663949" />
      <path d="M-65 -66L0 -130L65 -66Z" fill="#8d4a47" />
      <path d="M-80 -59L0 -135L80 -59" fill="none" stroke="#d7eaff" strokeWidth="17" strokeLinecap="round" />
      <rect x="-12" y="-33" width="24" height="56" fill="#402337" />
      {[-42, 42].map(offset => <g key={offset} transform={`translate(${offset} -31)`} className="cabin-light">
        <circle r="33" fill="#ffaf36" opacity=".34" filter="url(#xm-glow)" />
        <rect x="-12" y="-16" width="24" height="32" fill="#ffdd81" />
        <path d="M0 -16V16M-12 0H12" stroke="#98532f" strokeWidth="3" />
      </g>)}
    </g>)}
  </>;
}

function ChristmasStar() {
  return <g className="winter-opening">
    <g className="winter-comet">
      <path d="M0 0Q-130 -10 -334 94Q-140 -36 0 -9Z" fill="#fff1ad" opacity=".76" />
      <circle r="31" fill="#ffbf3e" opacity=".7" filter="url(#xm-glow)" />
      <path d="M0 -42L9 -10L39 0L9 10L0 42L-9 10L-39 0L-9 -10Z" fill="#fff8d4" />
    </g>
    <g transform="translate(720 362)">
      {Array.from({ length: 38 }, (_, i) => <g key={i} transform={`rotate(${i * 137.5})`}>
        <path className="winter-spark" style={{ '--reach': 142 + i * 47 % 288 + 'px', '--wait': 1.16 + (i % 6) * .022 + 's' } as CSSProperties}
          d="M0 -12L3 -3L12 0L3 3L0 12L-3 3L-12 0L-3 -3Z" fill={i % 3 ? '#ffdc7f' : '#fff'} />
      </g>)}
    </g>
  </g>;
}
