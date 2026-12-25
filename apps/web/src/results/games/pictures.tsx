import { BRICK_BALL_RADIUS, BRICK_HEIGHT, BRICK_PADDLE_WIDTH, BRICK_PADDLE_Y, BRICK_WIDTH, brickIsLeft, brickMap, brickRect, HANGMAN_PARTS, startBrickRun, type BrickField, type BrickSettings, type PlayingCard } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { u } from '../parts.js';

/** Perfect circle: the line somebody drew, with the circle it was close to behind it. */
export function CirclePicture({ stroke, ideal }: { stroke: readonly number[]; ideal: boolean }) {
  const points = Array.from({ length: Math.floor(stroke.length / 2) }, (_, index) => [stroke[index * 2]!, stroke[index * 2 + 1]!] as const); if (!points.length) return null;
  const xs = points.map(point => point[0]); const ys = points.map(point => point[1]); const x = points.reduce((sum, point) => sum + point[0], 0) / points.length; const y = points.reduce((sum, point) => sum + point[1], 0) / points.length;
  const radius = points.reduce((sum, point) => sum + Math.hypot(point[0] - x, point[1] - y), 0) / points.length || 1; const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const half = Math.max(radius, (Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2) * 1.27; const unit = half / 100;
  return <svg viewBox={`${cx - half} ${cy - half} ${half * 2} ${half * 2}`} width="100%" height="100%" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
    {ideal && <circle cx={x} cy={y} r={radius} stroke="#1c1626" strokeOpacity=".25" strokeWidth={unit * 2.4} strokeDasharray={`${unit * 3} ${unit * 6}`} />}
    <path className="res-draw" pathLength={100} strokeDasharray={100} d={points.map((point, index) => `${index ? 'L' : 'M'}${point[0]} ${point[1]}`).join('')} stroke="#1c1626" strokeWidth={unit * 6.4} /></svg>;
}

const ROW_COLORS = ['var(--ac)', 'var(--t)', '#FF9F7A', '#5AA9FF'];
/** Brick Rally: the field as somebody left it, or a tick when it is empty. */
export function BrickPicture({ field, settings }: { field: BrickField | undefined; settings: BrickSettings }) {
  if (!field) return <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round"><path className="res-draw" pathLength={100} strokeDasharray={100} d="M64 62L88 84L128 36" stroke="var(--ok)" strokeWidth="13" />
    <circle cx="100" cy="148" r="7" fill="var(--t)" /><rect x="71" y="168" width="58" height="10" rx="5" fill="var(--ac)" /></svg>;
  const run = startBrickRun(brickMap(settings));
  // The bricks of a big field are small: with few left they are drawn bigger, so they can be seen across a room.
  const grow = run.columns < 16 ? 1 : field.left <= 40 ? 2.2 : field.left <= 150 ? 1.5 : 1.1;
  return <svg viewBox={`-14 -14 ${BRICK_WIDTH + 28} ${BRICK_WIDTH + 28}`} width="100%" height="100%" aria-hidden="true"><g transform={`scale(${BRICK_WIDTH / BRICK_HEIGHT}) translate(${(BRICK_HEIGHT - BRICK_WIDTH) / 2} 0)`}>
    {run.tiles.map((_, index) => { if (!brickIsLeft(field.tiles, index)) return null; const { x, y, width, height } = brickRect(run, index); const rect = { x: x - width * (grow - 1) / 2, y: y - height * (grow - 1) / 2, width: width * grow, height: height * grow }; return <rect key={index} {...rect} rx={Math.min(4, rect.height / 3)} fill={ROW_COLORS[Math.floor(index / run.columns) % 4]} />; })}
    {field.balls.map(([x, y], index) => <circle key={index} cx={x} cy={y} r={BRICK_BALL_RADIUS * 1.8} fill="var(--t)" />)}
    <rect x={field.paddle - BRICK_PADDLE_WIDTH / 2} y={BRICK_PADDLE_Y} width={BRICK_PADDLE_WIDTH} height="12" rx="6" fill="var(--ac)" /></g></svg>;
}

const BODY = ['M120 30V52', 'head', 'M120 92V136', 'M120 104L98 122', 'M120 104L142 122', 'M120 136L102 164', 'M120 136L138 164'];
/** Hangman: the gallows with as much of the figure as there were wrong guesses; hanged is all of it, in red. */
export function GallowsPicture({ parts, hanged }: { /** Of HANGMAN_PARTS. */ parts: number; hanged: boolean }) {
  const drawn = hanged ? BODY.length : Math.min(BODY.length - 1, Math.max(0, parts - (HANGMAN_PARTS - BODY.length))); const color = hanged ? 'var(--bad)' : 'var(--ac)';
  return <svg viewBox="0 0 180 200" width="80%" height="88%" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M20 180H100M44 180V30H120" stroke="var(--t)" strokeOpacity=".8" strokeWidth="9" />
    {BODY.slice(0, drawn).map((part, index) => part === 'head' ? <circle key={index} cx="120" cy="72" r="19" stroke={color} strokeWidth="8" /> : <path key={index} d={part} stroke={index ? color : 'var(--t)'} strokeOpacity={index ? 1 : .8} strokeWidth="8" />)}</svg>;
}

const SUIT = { hearts: '♥\uFE0E', diamonds: '♦\uFE0E', clubs: '♣\uFE0E', spades: '♠\uFE0E' } as const; const RANK: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
/** Drive the bus: a card somebody guessed, right or wrong. */
export function PlayCard({ card, right, scale }: { card: PlayingCard; right: boolean; scale: number }) {
  return <span className={`res-play-card${card.suit === 'hearts' || card.suit === 'diamonds' ? ' is-red' : ''}${right ? '' : ' is-wrong'}`} style={{ width: u(74 * scale), height: u(96 * scale), fontSize: u(31 * scale) }}>
    <span>{RANK[card.rank] ?? card.rank}<span>{SUIT[card.suit]}</span></span><i style={{ right: u(-9), top: u(-9), width: u(30 * scale), height: u(30 * scale) }}><Icon name={right ? 'check' : 'x'} size={18} /></i></span>;
}
