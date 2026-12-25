import { useEffect, useMemo, useState } from 'react';
import { CREATURE_MAX_HP, POOL_HEIGHT, POOL_POCKETS, POOL_WIDTH, type HeadToHeadView } from '@party/contracts';
import { PIECES, squaresOf } from '../../head-to-head/pieces.js';
import { loadMapShapes } from '../../maps/load-shapes.js';
import { ICONS, type IconName } from '../../presentation/icon-paths.js';

type Board = HeadToHeadView['board']; type Of<G extends Board['game']> = Extract<Board, { game: G }>; type Seat = 0 | 1;
const HANDS = { rock: 'grab', paper: 'hand', scissors: 'scissors' } as const satisfies Record<string, IconName>;
/** How the match ended, drawn small between the two (page 60): the real last position, throw, table or country. `won`: the winner's seat. */
export function DuelPicture({ board, won }: { board: Board; won: Seat }) {
  return <svg className="res-duel-picture" viewBox="0 0 400 300" aria-hidden="true">{board.game === 'rps' ? <Throws board={board} won={won} /> : board.game === 'tictactoe' ? <Grid board={board} won={won} /> : board.game === 'chess' ? <Mate board={board} /> : board.game === 'creature-duel' ? <Creatures board={board} won={won} />
    : board.game === 'eight-ball' ? <Table board={board} /> : <Country board={board} won={won} />}</svg>;
}
const Glyph = ({ name, x, y, scale, color }: { name: IconName; x: number; y: number; scale: number; color: string }) => <path d={ICONS[name]} transform={`translate(${x} ${y}) scale(${scale})`} style={{ stroke: color, strokeWidth: 2.2 }} />;

function Throws({ board, won }: { board: Of<'rps'>; won: Seat }) {
  const picks = board.last?.picks; if (!picks) return null;
  return <><circle cx={110} cy={150} r={78} style={{ fill: 'var(--t)' }} /><Glyph name={HANDS[picks[won]]} x={59.6} y={99.6} scale={4.2} color="var(--r-bg1)" />
    <circle cx={300} cy={150} r={62} style={{ fill: 'rgb(128 128 140 / .5)' }} /><Glyph name={HANDS[picks[won === 0 ? 1 : 0]]} x={260.4} y={110.4} scale={3.3} color="var(--t)" />
    <path d="M192 150H226M214 134l16 16-16 16" style={{ stroke: 'var(--ac)', strokeWidth: 9 }} /></>;
}
const COLUMNS = [132, 200, 268]; const ROWS = [80, 150, 220];
/** The winner's marks in the accent colour, and the line through them. */
function Grid({ board, won }: { board: Of<'tictactoe'>; won: Seat }) {
  const { line } = board; const spot = (cell: number) => [COLUMNS[cell % 3]!, ROWS[Math.floor(cell / 3)]!] as const; const ends = line && [spot(line[0]!), spot(line.at(-1)!)] as const; const out = (from: number, to: number) => from + Math.sign(from - to) * 22;
  return <><path d="M158 54V246M242 54V246M104 108H296M104 192H296" style={{ stroke: 'var(--t)', strokeWidth: 9 }} />
    {board.cells.map((seat, cell) => { if (seat === null) return null; const [x, y] = spot(cell); const color = seat === won ? 'var(--ac)' : 'var(--t)'; return seat === 0 ? <path key={cell} d={`M${x - 22} ${y - 22}l44 44M${x + 22} ${y - 22}l-44 44`} style={{ stroke: color, strokeWidth: 12 }} /> : <circle key={cell} cx={x} cy={y} r={24} style={{ stroke: color, strokeWidth: 11 }} />; })}
    {ends && <path className="res-draw" pathLength={100} strokeDasharray={100} d={`M${out(ends[0][0], ends[1][0])} ${out(ends[0][1], ends[1][1])}L${out(ends[1][0], ends[0][0])} ${out(ends[1][1], ends[0][1])}`} style={{ stroke: '#5EE6A0', strokeWidth: 10 }} />}</>;
}
/** The corner of the board with the king that has nowhere to go; the whole board when the last move came from too far. */
function Mate({ board }: { board: Of<'chess'> }) {
  const squares = squaresOf(board.fen); const white = board.fen.split(' ')[1] === 'w'; const at = (square: string) => ['abcdefgh'.indexOf(square[0]!), 8 - Number(square[1])] as const;
  const king = squares.find(entry => entry.piece === (white ? 'K' : 'k')); const last = board.lastMove; const [kx, ky] = king ? at(king.square) : [4, 4]; const to = last ? at(last.to) : null;
  const near = Boolean(to && Math.abs(to[0] - kx) < 4 && Math.abs(to[1] - ky) < 4); const span = near ? 4 : 8; const size = 240 / span;
  // The window holds the king and the piece that did it, as much in the middle as the board allows.
  const start = (a: number, b: number) => { const low = Math.max(0, Math.max(a, b) - 3); const high = Math.min(4, Math.min(a, b)); return Math.max(low, Math.min(high, Math.round((a + b) / 2 - 1.5))); };
  const left = near && to ? start(kx, to[0]) : 0; const top = near && to ? start(ky, to[1]) : 0; const place = (x: number, y: number) => [80 + (x - left) * size, 30 + (y - top) * size] as const; const inside = (x: number, y: number) => x >= left && x < left + span && y >= top && y < top + span;
  const shown = squares.flatMap(({ square, piece }) => { const [x, y] = at(square); return inside(x, y) ? [{ square, piece, x, y }] : []; }); const from = last ? at(last.from) : null;
  return <>{shown.map(({ square, x, y }) => { const [px, py] = place(x, y); return <rect key={square} x={px} y={py} width={size} height={size} style={{ fill: king?.square === square && board.check ? '#FF6B6B' : (x + y) % 2 ? '#6d6478' : '#fff' }} />; })}
    {from && to && inside(...from) && <path d={`M${place(...from).map(value => value + size / 2).join(' ')}L${place(...to).map(value => value + size / 2).join(' ')}`} style={{ stroke: 'var(--ac)', strokeWidth: span === 4 ? 8 : 5, strokeDasharray: '3 15' }} />}
    {shown.map(({ square, piece, x, y }) => { if (!piece) return null; const [px, py] = place(x, y); const light = piece === piece.toUpperCase(); return <text key={square} x={px + size / 2} y={py + size * .83} textAnchor="middle" style={{ fill: light ? '#fff' : '#1c1626', stroke: light ? '#1c1626' : '#fff', strokeWidth: size / 38, paintOrder: 'stroke', font: `400 ${size * .97}px 'DejaVu Sans','Segoe UI Symbol','Apple Symbols','Noto Sans Symbols 2',sans-serif` }}>{PIECES[piece]}{'︎'}</text>; })}</>;
}
const CREATURES = { emberwing: '#FF9F7A', reedrunner: '#B8F04A', stormshell: '#7CC7FF', moonmoth: '#C9A7FF', stonehorn: '#D8C3A0', brambletail: '#5EE6A0' } as const;
function Creatures({ board, won }: { board: Of<'creature-duel'>; won: Seat }) {
  return <>{([won, won === 0 ? 1 : 0] as const).map((seat, side) => { const creature = board.teams[seat][board.active[seat]]!; const color = CREATURES[creature.kind]; const share = Math.max(0, creature.hp / CREATURE_MAX_HP); const x = side ? 249 : 41;
    return <g key={seat}><g transform={`translate(${side ? 304 : 96} 176) scale(${side ? -1 : 1} 1)`}>
      <path d="M-34 -34L-44 -62L-16 -48M34 -34L44 -62L16 -48" style={{ stroke: color, strokeWidth: 7, fill: color }} /><path d="M-46 40C-58 -20 -40 -52 0 -52S58 -20 46 40Q34 52 22 40Q11 52 0 40Q-11 52 -22 40Q-34 52 -46 40z" style={{ stroke: 'var(--r-bg1)', strokeWidth: 3, fill: color }} />
      <circle cx={-16} cy={-14} r={11} style={{ fill: '#fff' }} /><circle cx={18} cy={-14} r={11} style={{ fill: '#fff' }} /><circle cx={-12} cy={-13} r={5} style={{ fill: '#1c1626' }} /><circle cx={22} cy={-13} r={5} style={{ fill: '#1c1626' }} />
      <path d={side ? 'M-14 20Q4 8 20 20' : 'M-14 14Q4 28 20 12'} style={{ stroke: '#1c1626', strokeWidth: 5 }} /></g>
      <rect x={x} y={72} width={110} height={16} rx={8} style={{ fill: 'var(--t)', fillOpacity: .25 }} />{share > 0 && <rect x={x} y={72} width={Math.max(12, 110 * share)} height={16} rx={8} style={{ fill: side ? '#FF6B6B' : '#5EE6A0' }} />}</g>; })}
    <path d={ICONS.zap} transform="translate(166 128) scale(3)" style={{ stroke: 'var(--ac)', strokeWidth: 1.8, fill: 'var(--ac)' }} /></>;
}
const BALLS = ['#fff', '#f6c942', '#477bdd', '#df463d', '#9161cf', '#ff9d45', '#37b879', '#af424c', '#1c1626'];
/** The table as it was left; the 8 falls into its pocket when it was potted as it should be. */
function Table({ board }: { board: Of<'eight-ball'> }) {
  const at = (x: number, y: number) => [52 + x / POOL_WIDTH * 296, 74 + y / POOL_HEIGHT * 160] as const; const clean = board.ending === 'clean'; const pocket = board.eightPocket === null ? null : POOL_POCKETS[board.eightPocket]; const eight = clean ? at(...(pocket ?? [POOL_WIDTH, 0])) : null;
  const ball = (id: number, x: number, y: number, r: number) => <g key={id}><circle cx={x} cy={y} r={r} style={{ fill: id > 8 ? '#fff' : BALLS[id] }} />{id > 8 && <path d={`M${x - r + 2.5} ${y}H${x + r - 2.5}`} style={{ stroke: BALLS[id - 8], strokeWidth: r * .95, strokeLinecap: 'butt' }} />}{id === 8 && <><circle cx={x} cy={y} r={r * .55} style={{ fill: '#fff' }} /><text x={x} y={y + r * .33} textAnchor="middle" style={{ fill: '#1c1626', font: `800 ${r * .94}px sans-serif` }}>8</text></>}</g>;
  return <><rect x={34} y={56} width={332} height={196} rx={26} style={{ fill: '#7A4A24' }} /><rect x={52} y={74} width={296} height={160} rx={12} style={{ fill: '#1C9A5B' }} />
    {POOL_POCKETS.map(([x, y]) => { const [px, py] = at(x, y); return <circle key={`${x}:${y}`} cx={px + (x === 0 ? 4 : x === POOL_WIDTH ? -4 : 0)} cy={py + (y ? -4 : 4)} r={15} style={{ fill: '#0b1a12' }} />; })}
    {board.balls.map(([id, x, y]) => { const [px, py] = at(x, y); return ball(id, Math.max(62, Math.min(338, px)), Math.max(84, Math.min(224, py)), board.balls.length > 6 ? 9 : 12); })}
    {eight && ball(8, eight[0] + (eight[0] < 200 ? 12 : eight[0] > 200 ? -12 : 0), eight[1] + (eight[1] < 150 ? 12 : -12), 15)}
    {clean && <g transform="translate(200 44) scale(1.3)"><circle r={26} style={{ fill: '#5EE6A0' }} /><path d="M-10.92 0.52L-2.6 8.84L11.96 -8.32" style={{ stroke: '#0b2a1a', strokeWidth: 6.24 }} /></g>}</>;
}
type Ring = readonly (readonly number[])[];
/** The country they played for, from the maps' own shapes, and the score with the winner first. */
function Country({ board, won }: { board: Of<'country-duel'>; won: Seat }) {
  const [rings, setRings] = useState<readonly Ring[] | null>(null);
  useEffect(() => { let on = true; void loadMapShapes().then(({ hi }) => { const outline = hi.shapes.find(shape => shape.code === board.country)?.outline; if (on && outline) setRings(outline.type === 'Polygon' ? [outline.coordinates[0]!] : outline.coordinates.map(polygon => polygon[0]!)); }).catch(() => undefined); return () => { on = false; }; }, [board.country]);
  const path = useMemo(() => rings && outlinePath(rings), [rings]);
  return <>{path && <path d={path} style={{ fill: 'var(--ac)' }} />}<text x={200} y={path ? 278 : 170} textAnchor="middle" style={{ fill: 'var(--t)', font: `800 ${path ? 40 : 90}px var(--r-heading-font, inherit)` }}>{board.wins[won]} – {board.wins[won === 0 ? 1 : 0]}</text></>;
}
/** The main land and what lies near it, in a box of 300 × 200; islands far away would make it tiny. */
export function outlinePath(rings: readonly Ring[]): string {
  const box = (ring: Ring) => { const xs = ring.map(point => point[0]!); const ys = ring.map(point => point[1]!); return { west: Math.min(...xs), east: Math.max(...xs), south: Math.min(...ys), north: Math.max(...ys) }; };
  const all = rings.map(ring => ({ ring, box: box(ring) })); const size = (entry: typeof all[number]) => (entry.box.east - entry.box.west) * (entry.box.north - entry.box.south); const main = all.reduce((a, b) => size(b) > size(a) ? b : a); const area = { ...main.box }; const kept = [main];
  // Land joins when it lies next to what is already drawn: Java next to Sumatra, not Svalbard next to Norway.
  for (let grew = true; grew;) { grew = false; for (const entry of all) { if (kept.includes(entry) || size(entry) < size(main) * .004) continue; const { box: one } = entry; const wide = (area.east - area.west) * .12; const high = (area.north - area.south) * .16;
    if (one.west > area.east + wide || one.east < area.west - wide || one.south > area.north + high || one.north < area.south - high) continue; kept.push(entry); area.west = Math.min(area.west, one.west); area.east = Math.max(area.east, one.east); area.south = Math.min(area.south, one.south); area.north = Math.max(area.north, one.north); grew = true; } }
  const west = Math.min(...kept.map(entry => entry.box.west)); const east = Math.max(...kept.map(entry => entry.box.east)); const south = Math.min(...kept.map(entry => entry.box.south)); const north = Math.max(...kept.map(entry => entry.box.north));
  const squeeze = Math.cos((south + north) / 2 * Math.PI / 180); const scale = Math.min(300 / Math.max(.01, (east - west) * squeeze), 200 / Math.max(.01, north - south)); const x0 = 200 - (east - west) * squeeze * scale / 2; const y0 = 124 - (north - south) * scale / 2;
  return kept.map(({ ring }) => { let before = ''; const points = ring.flatMap(point => { const text = `${(x0 + (point[0]! - west) * squeeze * scale).toFixed(1)} ${(y0 + (north - point[1]!) * scale).toFixed(1)}`; if (text === before) return []; before = text; return [text]; }); return `M${points.join('L')}z`; }).join('');
}
