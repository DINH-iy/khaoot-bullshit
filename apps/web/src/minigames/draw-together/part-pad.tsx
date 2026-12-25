import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { DRAW_FRAMES_MAX, DRAWING_COLORS, DRAWING_SIZE, DRAWING_WIDTHS, MAX_DRAWING_POINTS, type PaperPart, type PlayerLook, type Stroke } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useText } from '../../presentation/look.js';
import { Icon } from '../../presentation/icons.js';
import { Avatar } from '../../players/avatar.js';
import { Strokes } from '../../drawing/drawing-view.js';
import { lineOf, strokesOf, type Line } from './live-lines.js';
import { PartBox, PartStrokes, PICTURE_MS } from './paper.js';

const COLOR_NAMES = ['black', 'white', 'grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'indigo', 'purple', 'pink', 'brown', 'skin', 'darkGreen', 'wine'] as const;
const WIDTH_NAMES = ['fine', 'medium', 'thick', 'huge'] as const; const DOTS = [6, 9, 14, 22];
const PAPER = DRAWING_COLORS.indexOf('#ffffff'); /** The eraser is as wide as a line can be: it only ever reaches your own part. */
const ERASER = 60; const MIN_STEP = 4;
const points = (lines: readonly Line[]) => lines.reduce((sum, line) => sum + line.reduce((all, stroke) => all + stroke.p.length / 2, 0), 0);

/** The other parts as this phone may see them: who draws there, and its pictures so far. */
export interface PadMate extends PaperPart { key: string; look: PlayerLook; pictures: readonly (readonly Stroke[])[]; /** Another part of your own: a tap goes there. */ own?: boolean }
type Tool = { color: number; width: number; erasing: boolean };

/** What the square shows: the whole paper, or your part big with a strip of the neighbours around it. */
const STRIP = 48 / 358;
export interface PadView { x: number; y: number; size: number; box: PaperPart }
/** Your part as big as it fits, with a strip where it has neighbours; a tall part in two halves. */
export function zoomViews(part: PaperPart): PadView[] {
  if (part.w >= DRAWING_SIZE && part.h >= DRAWING_SIZE) return [];
  const view = (box: PaperPart): PadView => {
    const left = box.x > 0 ? STRIP : 0; const right = box.x + box.w < DRAWING_SIZE ? STRIP : 0; const top = box.y > 0 ? STRIP : 0; const bottom = box.y + box.h < DRAWING_SIZE ? STRIP : 0;
    const size = Math.max(box.w / (1 - left - right), box.h / (1 - top - bottom));
    // The strip that is left over goes to the sides that have a neighbour; the paper's own edge stays at the square's edge.
    const place = (from: number, length: number, before: number, after: number) => { const spare = size - length; return before && after ? from - spare / 2 : before ? from - spare : after ? from : from - spare / 2; };
    return { x: place(box.x, box.w, left, right), y: place(box.y, box.h, top, bottom), size, box };
  };
  const one = view(part);
  if (one.size <= DRAWING_SIZE / 1.25 || part.h < part.w * 1.5) return [one];
  const half = Math.round(part.h / 2); return [view({ ...part, h: half }), view({ ...part, y: part.y + half, h: part.h - half })];
}

/**
 * Drawing your part (boards 04, 05, 29, 30, 33): the paper with everyone's lines, or your part made big, then your
 * pictures, the pencils and the colours. A line stops at the edge of your part.
 */
export function PartPad({ part, mates, pictures, onPictures, onStroke, moving, sees, drawing, count, disabled = false, onMate, action }: {
  part: PaperPart; mates: readonly PadMate[]; pictures: readonly (readonly Line[])[]; onPictures: (pictures: Line[][]) => void;
  /** A line as it grows, and `null` after an undo; `count` lines are in the picture. */
  onStroke: (frame: number, strokeId: number, stroke: Stroke | null, count: number, finished: boolean) => void;
  moving: boolean; sees: 'everything' | 'edge' | 'nothing'; /** Everyone who draws now. */ drawing: number; count?: number; disabled?: boolean; onMate?: ((key: string) => void) | undefined;
  /** The button that hands the part in: at the end of the tools' own row, so the paper keeps the room. */ action: ReactNode;
}) {
  const d = useTexts('draw-together'); const words = useTexts('drawing'); const t = useText();
  const [at, setAt] = useState(0); const [playing, setPlaying] = useState(false); const [tick, setTick] = useState(0); const [tool, setTool] = useState<Tool>({ color: 0, width: 1, erasing: false });
  // The colours and sizes wait behind the pencil (owner, 25 Dec 2026): the paper comes first.
  const [menu, setMenu] = useState(false); const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return; const away = (event: globalThis.PointerEvent) => { if (!bar.current?.contains(event.target as Node)) setMenu(false); };
    addEventListener('pointerdown', away); return () => removeEventListener('pointerdown', away);
  }, [menu]);
  const views = useMemo(() => zoomViews(part), [part.x, part.y, part.w, part.h]); // eslint-disable-line react-hooks/exhaustive-deps
  // Only the edge, or nothing: your part is always big (there is no paper to see).
  const always = sees !== 'everything' && views.length > 0; const [zoom, setZoom] = useState(always ? 1 : 0);
  const view = zoom ? views[Math.min(zoom, views.length) - 1] ?? null : null;
  const list = pictures.length ? pictures : [[]]; const frame = Math.min(at, list.length - 1); const lines = list[frame]!; const total = list.length;
  const [current, setCurrent] = useState<Stroke | null>(null); const surface = useRef<SVGSVGElement>(null); const pointer = useRef<number | null>(null); const [flash, setFlash] = useState(0);
  const [pen, setPen] = useState<{ x: number; y: number } | null>(null); const ink = (): Pick<Stroke, 'c' | 'w'> => tool.erasing ? { c: PAPER, w: ERASER } : { c: tool.color, w: DRAWING_WIDTHS[tool.width]! };
  useEffect(() => { if (!playing || total < 2) return; const timer = setInterval(() => setTick(value => value + 1), PICTURE_MS); return () => clearInterval(timer); }, [playing, total]);
  const shown = playing ? tick % total : frame;
  const seen = view ?? { x: 0, y: 0, size: DRAWING_SIZE };
  // The handlers of a line that is being drawn read these: a new picture or a closed round must not lose it.
  const live = useRef({ current, lines, frame, list, onPictures, onStroke }); live.current = { current, lines, frame, list, onPictures, onStroke };
  const full = lines.length >= 400 || points(lines) >= MAX_DRAWING_POINTS - 1100; // room for one more line
  const grow = (stroke: Stroke) => { live.current.current = stroke; setCurrent(stroke); live.current.onStroke(live.current.frame, live.current.lines.length, stroke, live.current.lines.length + 1, false); };
  const finish = () => {
    const now = live.current; const stroke = now.current; pointer.current = null; if (!stroke) return; now.current = null; setCurrent(null);
    const line = lineOf(stroke, part); if (!line.length) { now.onStroke(now.frame, now.lines.length, null, now.lines.length, true); return; }
    now.onStroke(now.frame, now.lines.length, stroke, now.lines.length + 1, true); now.onPictures(now.list.map((entry, index) => index === now.frame ? [...entry, line] : [...entry]));
  };
  // Leaving this screen (time is up, a pause) keeps the line drawn so far.
  const end = useRef(finish); end.current = finish; useEffect(() => () => end.current(), []);
  useEffect(() => { if (disabled) end.current(); }, [disabled]);
  const place = (event: { clientX: number; clientY: number }) => { const box = surface.current!.getBoundingClientRect(); const on = (value: number) => Math.max(0, Math.min(DRAWING_SIZE, Math.round(value)));
    return [on(seen.x + (event.clientX - box.left) / box.width * seen.size), on(seen.y + (event.clientY - box.top) / box.height * seen.size)] as const; };
  const inside = (box: PaperPart, x: number, y: number) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  const down = (event: PointerEvent) => {
    if (disabled || pointer.current !== null) return; event.preventDefault(); const [x, y] = place(event);
    if (!inside(part, x, y)) { const mate = mates.find(entry => entry.own && inside(entry, x, y)); if (mate && onMate) onMate(mate.key); else setFlash(value => value + 1); return; }
    if (full) return; setPlaying(false); surface.current!.setPointerCapture(event.pointerId); pointer.current = event.pointerId; grow({ ...ink(), p: [x, y] });
  };
  const move = (event: PointerEvent) => {
    const now = live.current.current; if (pointer.current !== event.pointerId || !now) return;
    const native = event.nativeEvent as globalThis.PointerEvent; const events = native.getCoalescedEvents?.() ?? []; let p = now.p;
    for (const sample of events.length ? events : [native]) { const [x, y] = place(sample); if (Math.hypot(x - p.at(-2)!, y - p.at(-1)!) >= MIN_STEP && p.length < 1998) p = [...p, x, y]; }
    if (p !== now.p) grow({ ...now, p });
  };
  const up = (event: PointerEvent) => { if (pointer.current === event.pointerId) finish(); };
  // Without a finger: the arrows move a pen, Space puts it down or lifts it.
  const key = (event: KeyboardEvent) => {
    if (disabled) return; const step = event.shiftKey ? 50 : 10; const way = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[event.key];
    const from = pen ?? { x: part.x + part.w / 2, y: part.y + part.h / 2 };
    if (way) { event.preventDefault(); const x = Math.round(Math.max(part.x, Math.min(part.x + part.w, from.x + way[0]))); const y = Math.round(Math.max(part.y, Math.min(part.y + part.h, from.y + way[1]))); setPen({ x, y });
      if (current && pointer.current === null) grow({ ...current, p: [...current.p, x, y].slice(0, 2000) }); }
    else if (event.key === ' ') { event.preventDefault(); setPen(from); if (current && pointer.current === null) finish(); else if (!full && pointer.current === null) grow({ ...ink(), p: [Math.round(from.x), Math.round(from.y)] }); }
  };
  const undo = () => { if (!lines.length) return; onStroke(frame, lines.length - 1, null, lines.length - 1, true); onPictures(list.map((entry, index) => index === frame ? entry.slice(0, -1) : [...entry])); };
  const go = (next: number) => { setAt(next); setPlaying(false); };
  const zoomed = view !== null; const size = seen.size; const px = size / 358; // one pixel of the board's 358 square, in paper units
  const cuts = zoomed ? [] : between(mates);
  return <div className="dt-pad">
    <div className="dt-square"><div className="dt-square-in">
      <svg ref={surface} className="dt-surface" viewBox={`${seen.x} ${seen.y} ${size} ${size}`} role="application" aria-label={d('paper')} tabIndex={disabled ? -1 : 0} onKeyDown={key} onBlur={() => setPen(null)}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <rect width={DRAWING_SIZE} height={DRAWING_SIZE} fill="#ffffff" />
        <g opacity={sees === 'edge' ? .38 : undefined}>{mates.map(mate => <PartBox key={mate.key} part={mate}><PartStrokes strokes={mate.pictures[shown % Math.max(1, mate.pictures.length)] ?? NOTHING} /></PartBox>)}</g>
        {!zoomed && mates.filter(mate => !mate.own).map(mate => <rect key={mate.key} x={mate.x} y={mate.y} width={mate.w} height={mate.h} fill="rgb(24 20 50 / .09)" />)}
        {cuts.map((cut, index) => <line key={index} {...cut} className="dt-cut" vectorEffect="non-scaling-stroke" />)}
        <PartBox part={part}><rect key={flash} className={flash ? 'dt-flash' : undefined} x={part.x} y={part.y} width={part.w} height={part.h} fill="#ffffff" />
          {shown > 0 && !playing && <g opacity={.16}><PartStrokes strokes={flat(list[shown - 1]!)} /></g>}
          <PartStrokes strokes={flat(list[shown]!)} />{current && <Strokes strokes={[current]} />}</PartBox>
        {!zoomed && mates.length > 0 && <rect className="dt-mine" x={part.x + 2 * px} y={part.y + 2 * px} width={part.w - 4 * px} height={part.h - 4 * px} rx={0} vectorEffect="non-scaling-stroke" />}
        {zoomed && edges(part).map((cut, index) => <line key={index} {...cut} className="dt-cut is-zoomed" vectorEffect="non-scaling-stroke" />)}
        {pen && <circle cx={pen.x} cy={pen.y} r={current ? 14 : 18} fill={current ? DRAWING_COLORS[current.c] : 'none'} stroke="#6d3fd6" strokeWidth={4} aria-hidden="true" />}
      </svg>
      {mates.map(mate => { const spot = zoomed ? stripSpot(mate, view) : cornerSpot(mate); return spot && <span key={mate.key} className={`dt-face${zoomed ? '' : ' has-ring'}`} style={spot} aria-hidden="true"><Avatar look={mate.look} size={zoomed ? 30 : 28} /></span>; })}
    </div></div>
    {(moving || views.length > 0) && <div className="dt-frames">
      {moving ? <>{list.map((entry, index) => <button key={index} type="button" className="dt-frame" aria-label={d('picture', { n: index + 1 })} aria-pressed={index === shown} onClick={() => go(index)}>
          <svg viewBox={`${part.x + part.w / 2 - Math.max(part.w, part.h) / 2} ${part.y + part.h / 2 - Math.max(part.w, part.h) / 2} ${Math.max(part.w, part.h)} ${Math.max(part.w, part.h)}`} aria-hidden="true"><PartBox part={part}><PartStrokes strokes={flat(entry)} /></PartBox></svg><b>{index + 1}</b></button>)}
        {list.length < DRAW_FRAMES_MAX && <button type="button" className="dt-frame-add" aria-label={d('addPicture')} disabled={disabled} onClick={() => { onPictures([...list.map(entry => [...entry]), []]); go(list.length); }}><Icon name="plus" size={22} /></button>}</>
        : <span className="dt-busy"><Icon name="users" size={18} />{d('areDrawing', { count: count ?? drawing })}</span>}
      <span className="dt-gap" />
      {views.length > (always ? 1 : 0) && <button type="button" className="dt-round" aria-label={d(zoom === 0 ? 'zoomIn' : zoom < views.length || always ? 'zoomRest' : 'zoomOut')} onClick={() => setZoom(value => value < views.length ? value + 1 : always ? 1 : 0)}>
        <Icon name={zoom === 0 ? 'zoom-in' : zoom < views.length || always ? 'chevron-down' : 'zoom-out'} size={23} turn={always && zoom === views.length ? 180 : 0} /></button>}
      {moving && list.length > 1 && <button type="button" className="dt-round is-play" aria-label={d(playing ? 'stop' : 'play')} onClick={() => { setTick(0); setPlaying(value => !value); }}><Icon name={playing ? 'pause' : 'play'} size={22} /></button>}
    </div>}
    <div ref={bar} className="dt-bar" onKeyDown={event => { if (event.key === 'Escape' && menu) { setMenu(false); bar.current?.querySelector('button')?.focus(); } }}>
      <button type="button" className="dt-pencil" aria-pressed={!tool.erasing} aria-expanded={menu} aria-label={`${t('drawing.colour')}: ${words(COLOR_NAMES[tool.color]!)} · ${tool.width === 3 ? d('huge') : words(WIDTH_NAMES[tool.width]!)}`}
        onClick={() => { if (tool.erasing) setTool({ ...tool, erasing: false }); else setMenu(!menu); }}>
        <i><em style={{ width: DOTS[tool.width], height: DOTS[tool.width], background: DRAWING_COLORS[tool.color] }} /></i><span>{t('drawing.colour')}</span></button>
      <button type="button" aria-pressed={tool.erasing} onClick={() => { setTool({ ...tool, erasing: true }); setMenu(false); }}><Icon name="eraser" size={22} /><span>{d('eraser')}</span></button>
      <button type="button" disabled={disabled || !lines.length} onClick={undo}><Icon name="undo-2" size={22} /><span>{d('undo')}</span></button>
      {action}
      {menu && <div className="dt-menu">
        <div className="dt-tools" role="radiogroup" aria-label={t('drawing.size')}>{DOTS.map((dot, index) => <button key={dot} type="button" role="radio" aria-checked={tool.width === index} onClick={() => setTool({ ...tool, width: index, erasing: false })}>
          <i style={{ width: dot, height: dot }} /><span>{index === 3 ? d('huge') : words(WIDTH_NAMES[index]!)}</span></button>)}</div>
        <div className="dt-colors" role="radiogroup" aria-label={t('drawing.colour')}>{DRAWING_COLORS.map((color, index) => <button key={color} type="button" role="radio" aria-checked={tool.color === index} aria-label={words(COLOR_NAMES[index]!)} style={{ background: color }}
          onClick={() => { setTool({ ...tool, color: index, erasing: false }); setMenu(false); }} />)}</div>
      </div>}
    </div>
  </div>;
}
const NOTHING: Stroke[] = [];
// The lines of one picture as strokes, the same list for the same lines, so what did not change is not drawn again.
const flats = new WeakMap<object, Stroke[]>();
export const flat = (lines: readonly Line[]) => { let known = flats.get(lines); if (!known) { known = strokesOf(lines); flats.set(lines, known); } return known; };

/** The cuts between the others' parts (your own part has its bright edge instead). */
function between(parts: readonly PaperPart[]) {
  const cuts: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (const a of parts) for (const b of parts) {
    if (a.x + a.w === b.x) { const y1 = Math.max(a.y, b.y); const y2 = Math.min(a.y + a.h, b.y + b.h); if (y2 > y1) cuts.push({ x1: b.x, x2: b.x, y1, y2 }); }
    if (a.y + a.h === b.y) { const x1 = Math.max(a.x, b.x); const x2 = Math.min(a.x + a.w, b.x + b.w); if (x2 > x1) cuts.push({ y1: b.y, y2: b.y, x1, x2 }); }
  }
  return cuts;
}
const edges = (part: PaperPart) => [
  ...(part.x > 0 ? [{ x1: part.x, x2: part.x, y1: part.y, y2: part.y + part.h }] : []), ...(part.x + part.w < DRAWING_SIZE ? [{ x1: part.x + part.w, x2: part.x + part.w, y1: part.y, y2: part.y + part.h }] : []),
  ...(part.y > 0 ? [{ y1: part.y, y2: part.y, x1: part.x, x2: part.x + part.w }] : []), ...(part.y + part.h < DRAWING_SIZE ? [{ y1: part.y + part.h, y2: part.y + part.h, x1: part.x, x2: part.x + part.w }] : [])];
const share = (value: number) => `${value * 100}%`;
/** On the whole paper a face sits in the corner of its part that is nearest the paper's own corner. */
function cornerSpot(part: PaperPart) {
  const { x, y, w, h } = part; const left = x === 0; const right = x + w === DRAWING_SIZE; const top = y === 0;
  return { left: left ? `calc(${share(x / DRAWING_SIZE)} + 8px)` : right ? `calc(${share((x + w) / DRAWING_SIZE)} - 36px)` : `calc(${share((x + w / 2) / DRAWING_SIZE)} - 14px)`,
    top: top ? `calc(${share(y / DRAWING_SIZE)} + 8px)` : `calc(${share((y + h) / DRAWING_SIZE)} - 36px)` };
}
/** With your part big, a neighbour's face sits in the middle of the strip it shares with you (null: not a neighbour). */
export function stripSpot(mate: PaperPart, view: PadView) {
  const { box, x, y, size } = view; const at = (value: number, from: number) => (value - from) / size;
  const spot = (cx: number, cy: number) => ({ left: `calc(${share(cx)} - 15px)`, top: `calc(${share(cy)} - 15px)` });
  const y1 = Math.max(mate.y, box.y); const y2 = Math.min(mate.y + mate.h, box.y + box.h); const x1 = Math.max(mate.x, box.x); const x2 = Math.min(mate.x + mate.w, box.x + box.w);
  if (y2 > y1 && mate.x + mate.w === box.x) return spot(at(box.x, x) / 2, at((y1 + y2) / 2, y));
  if (y2 > y1 && mate.x === box.x + box.w) return spot((1 + at(mate.x, x)) / 2, at((y1 + y2) / 2, y));
  if (x2 > x1 && mate.y + mate.h === box.y) return spot(at((x1 + x2) / 2, x), at(box.y, y) / 2);
  if (x2 > x1 && mate.y === box.y + box.h) return spot(at((x1 + x2) / 2, x), (1 + at(mate.y, y)) / 2);
  return null;
}
