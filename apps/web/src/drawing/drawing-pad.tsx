import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { DRAWING_COLORS, DRAWING_SIZE, DRAWING_WIDTHS, MAX_DRAWING_POINTS, type Drawing, type Stroke } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { useText } from '../presentation/look.js';
import { Strokes } from './drawing-view.js';
import { Icon } from '../presentation/icons.js';

const COLOR_NAMES = ["black","white","grey","red","orange","yellow","green","teal","blue","indigo","purple","pink","brown","skin","darkGreen","wine"] as const;
const WIDTH_NAMES = ["fine","medium","thick","huge"] as const;
/** The paper is white (palette index 1): what the eraser paints with. */
const PAPER = DRAWING_COLORS.indexOf('#ffffff');
/** Points closer than this (on the 1000 grid) are skipped: smaller drawings, same look. */
const MIN_STEP = 4;
export const countPoints = (drawing: Drawing) => drawing.strokes.reduce((sum, stroke) => sum + stroke.p.length / 2, 0);

/**
 * A square to draw on with a finger, mouse or pen. Strokes are recorded on a
 * 1000 × 1000 grid, whatever the screen size. `under` is shown beneath and
 * cannot be changed (a doodle to finish, the team's drawing so far). `blind`
 * hides the player's own strokes until they are sent. `oneStroke` ends after
 * a single stroke (Perfect circle). The eraser paints in the paper's white, so it also
 * rubs out what is `under` (every drawing is shown on white).
 */
export function DrawingPad({ value, onChange, under = [], blind = false, maxStrokes = 400, tools = true, oneStroke = false, disabled = false, label, onStrokeEnd, onStrokeProgress, bringIntoView = false, slider = false, tiles = false, compactColors = false, fill = false }: {
  value: Drawing; onChange: (drawing: Drawing) => void; under?: readonly Drawing[]; blind?: boolean; maxStrokes?: number; tools?: boolean; oneStroke?: boolean; disabled?: boolean; label: string;
  onStrokeEnd?: (stroke: Stroke, drawing: Drawing) => void;
  /** The stroke being drawn, as it grows (number `strokeId` in the drawing): for showing it live elsewhere. */
  onStrokeProgress?: (stroke: Stroke, strokeId: number) => void;
  /** Scrolls the pad onto the screen when it appears: for timed drawing, where every second counts. */
  bringIntoView?: boolean;
  /** The thickness as a slider between a small and a big dot, the eraser beside it and start over as a red bin (the look builder, board 52/35). */
  slider?: boolean;
  /** Pass the pencil (board Mg_relay): the sizes, eraser, undo and start over as one row of named tiles above the colours. */
  tiles?: boolean;
  /** The colours behind one swatch in the tool row (owner, 15 Dec 2026: the drawing takes priority over the tools). */
  compactColors?: boolean;
  /** The paper is the largest square in the room its place on the phone leaves (page 68), without measuring; the colours lie open where there is room. */
  fill?: boolean;
}) {
  const t = useText(); const d = useTexts('drawing'); const surface = useRef<SVGSVGElement>(null); const hintId = useId();
  const pad = useRef<HTMLDivElement>(null); const toolbox = useRef<HTMLDivElement>(null);
  const fitted = useFitToScreen(pad, surface, toolbox);
  const [color, setColor] = useState(0); const [width, setWidth] = useState(1); const [current, setCurrent] = useState<Stroke | null>(null);
  // The eraser: the paper's colour (white, palette index 1) at the chosen size.
  const [erasing, setErasing] = useState(false); const ink = erasing ? PAPER : color;
  const [palette, setPalette] = useState(false);
  const pointer = useRef<number | null>(null);
  // Keyboard drawing: a pen moved with the arrow keys; Space puts it down or lifts it.
  const [pen, setPen] = useState<{ x: number; y: number; active: boolean }>({ x: DRAWING_SIZE / 2, y: DRAWING_SIZE / 2, active: false });
  const grow = (stroke: Stroke) => { setCurrent(stroke); onStrokeProgress?.(stroke, value.strokes.length); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (bringIntoView) surface.current?.scrollIntoView({ block: 'center' }); }, []);
  const full = value.strokes.length >= maxStrokes || countPoints(value) >= MAX_DRAWING_POINTS - 200 || (oneStroke && value.strokes.length > 0);
  const at = (event: React.PointerEvent) => {
    const box = surface.current!.getBoundingClientRect();
    const clamp = (number: number) => Math.max(0, Math.min(DRAWING_SIZE, Math.round(number)));
    return [clamp((event.clientX - box.left) / box.width * DRAWING_SIZE), clamp((event.clientY - box.top) / box.height * DRAWING_SIZE)] as const;
  };
  const start = (event: React.PointerEvent) => {
    if (disabled || full || pointer.current !== null) return;
    event.preventDefault(); surface.current!.setPointerCapture(event.pointerId); pointer.current = event.pointerId;
    const [x, y] = at(event); grow({ c: oneStroke ? 0 : ink, w: oneStroke ? 10 : DRAWING_WIDTHS[width]!, p: [x, y] });
  };
  const move = (event: React.PointerEvent) => {
    if (pointer.current !== event.pointerId || !current) return;
    // Coalesced events keep fast strokes smooth on phones.
    const events = 'getCoalescedEvents' in event.nativeEvent ? (event.nativeEvent as PointerEvent).getCoalescedEvents() : [];
    let points = current.p;
    for (const sample of events.length ? events : [event.nativeEvent]) {
      const [x, y] = at(sample as unknown as React.PointerEvent);
      const lastX = points[points.length - 2]!; const lastY = points[points.length - 1]!;
      if (Math.hypot(x - lastX, y - lastY) >= MIN_STEP && points.length < 1998) points = [...points, x, y];
    }
    if (points !== current.p) grow({ ...current, p: points });
  };
  const finish = () => { if (current) { const next = { ...value, strokes: [...value.strokes, current] }; onChange(next); onStrokeEnd?.(current, next); } setCurrent(null); };
  const end = (event: React.PointerEvent) => { if (pointer.current !== event.pointerId) return; pointer.current = null; finish(); };
  // Locked mid-line (time is up): the line drawn so far is kept instead of lost.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (disabled && current) { pointer.current = null; finish(); } }, [disabled]);
  const key = (event: React.KeyboardEvent) => {
    if (disabled) return;
    const step = event.shiftKey ? 50 : 10; const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (move) {
      event.preventDefault(); const x = Math.max(0, Math.min(DRAWING_SIZE, pen.x + move[0])); const y = Math.max(0, Math.min(DRAWING_SIZE, pen.y + move[1]));
      setPen({ ...pen, x, y, active: true });
      if (current && pointer.current === null) grow({ ...current, p: [...current.p, x, y].slice(0, 2000) });
    } else if (event.key === ' ') {
      event.preventDefault(); setPen({ ...pen, active: true });
      if (current && pointer.current === null) finish();
      else if (!full && pointer.current === null) grow({ c: oneStroke ? 0 : ink, w: oneStroke ? 10 : DRAWING_WIDTHS[width]!, p: [pen.x, pen.y] });
    } else if ((event.key === 'Enter' || event.key === 'Escape') && current && pointer.current === null) { event.preventDefault(); finish(); }
  };
  const cannotEdit = disabled || !value.strokes.length;
  const undo = () => onChange({ ...value, strokes: value.strokes.slice(0, -1) });
  const clear = () => onChange({ ...value, strokes: [] });
  const paper = <svg ref={surface} className="drawing-surface" style={fitted && !fill ? { width: fitted } : undefined} viewBox={`0 0 ${DRAWING_SIZE} ${DRAWING_SIZE}`} role="application" aria-roledescription={d('area')} aria-label={label}
      aria-describedby={hintId} tabIndex={disabled ? -1 : 0} onKeyDown={key} onBlur={() => setPen(previous => ({ ...previous, active: false }))}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <rect width={DRAWING_SIZE} height={DRAWING_SIZE} fill="#ffffff" />
      {under.map((drawing, index) => <Strokes key={index} strokes={drawing.strokes} />)}
      {!blind && <Strokes strokes={value.strokes} />}
      {!blind && current && <Strokes strokes={[current]} />}
      {pen.active && <g className="drawing-pen" aria-hidden="true"><circle cx={pen.x} cy={pen.y} r={current ? 14 : 18} fill={current ? DRAWING_COLORS[ink] : 'none'} stroke="#6d3fd6" strokeWidth={4} /></g>}
    </svg>;
  return <div ref={pad} className={`drawing-pad${fill ? ' fills' : ''}${tiles ? ' tile-tools' : ''}${slider ? ' slider-tools' : ''}${blind ? ' blind' : ''}${disabled ? ' disabled' : ''}${erasing ? ' erasing' : ''}`}>
    {/* Impossible to miss: in a blind round your own lines stay hidden until you send the drawing. */}
    {blind && <p className="blind-banner"><span aria-hidden="true"><Icon name="eye-off" size={22} /></span><strong>{t('drawing.blindTitle')}</strong><small>{t('drawing.blindHint')}</small></p>}
    {fill ? <div className="drawing-sheet">{paper}</div> : paper}
    <p id={hintId} className="drawing-keys">{d('keyboard')}</p>
    {blind && <p className="drawing-note">{t('drawing.blind')} · {value.strokes.length + (current ? 1 : 0)}</p>}
    {tools && <div ref={toolbox} className={`drawing-tools${compactColors ? ' compact-colors' : ''}`}>
      {(!compactColors || palette || fill) && <div className={`drawing-colors${palette ? ' is-open' : ''}`} role="radiogroup" aria-label={t('drawing.colour')}>{DRAWING_COLORS.map((swatch, index) => <button key={swatch} type="button" role="radio" aria-checked={!erasing && color === index} aria-label={d(COLOR_NAMES[index]!)}
        style={{ background: swatch }} onClick={() => { setColor(index); setErasing(false); setPalette(false); }} />)}</div>}
      {/* Sizes, the eraser (it rubs out at the chosen size), undo and start over. On a short screen they share one row
          as icons (names stay as tooltips and for screen readers), so the drawing keeps its room. */}
      <div className="drawing-row">
        {compactColors && <button type="button" className="drawing-swatch" aria-expanded={palette} aria-label={`${t('drawing.colour')}: ${d(COLOR_NAMES[color]!)}`} title={t('drawing.colour')}
          onClick={() => setPalette(!palette)}><span style={{ background: DRAWING_COLORS[color] }} /></button>}
        {slider ? <div className="drawing-thickness">
          <span className="thickness-dot is-small" aria-hidden="true" />
          <input type="range" min={0} max={DRAWING_WIDTHS.length - 1} step={1} value={width} disabled={disabled} aria-label={d('thickness')}
            aria-valuetext={d(WIDTH_NAMES[width]!)} onChange={event => setWidth(Number(event.target.value))} />
          <span className="thickness-dot is-big" aria-hidden="true" />
          <button type="button" className="drawing-eraser" aria-pressed={erasing} disabled={disabled} aria-label={d('eraser')} title={d('eraser')} onClick={() => setErasing(!erasing)}><Icon name="eraser" size={18} /></button>
        </div> : <div className="drawing-widths" role="radiogroup" aria-label={t('drawing.size')}>{DRAWING_WIDTHS.map((size, index) => <button key={size} type="button" role="radio" aria-checked={width === index} aria-label={d(WIDTH_NAMES[index]!)} onClick={() => setWidth(index)}>
          <span style={{ width: Math.max(4, size / 2), height: Math.max(4, size / 2), ...(tiles ? {} : { background: DRAWING_COLORS[ink] }) }} />{tiles && <b className="size-name">{d(WIDTH_NAMES[index]!)}</b>}</button>)}
          <button type="button" className="drawing-eraser" aria-pressed={erasing} disabled={disabled} title={d('eraser')} onClick={() => setErasing(!erasing)}><Icon name="eraser" size={18} /><span className="tool-label">{d('eraser')}</span></button></div>}
        <div className="drawing-actions"><button type="button" className="ghost small-button" disabled={cannotEdit} title={t('drawing.undo')} onClick={undo}><Icon name="undo-2" size={18} /><span className="tool-label">{t('drawing.undo')}</span></button>
          {slider ? <button type="button" className="ghost small-button drawing-clear-bin" disabled={cannotEdit} aria-label={t('drawing.clear')} title={t('drawing.clear')} onClick={clear}><Icon name="trash-2" size={18} /></button>
            : <button type="button" className="ghost small-button" disabled={cannotEdit} title={t('drawing.clear')} onClick={clear}><Icon name="rotate-ccw" size={18} /><span className="tool-label">{tiles ? d('clearShort') : t('drawing.clear')}</span></button>}</div>
      </div>
    </div>}
  </div>;
}

/** Space kept free under the pad on a phone: the card's own padding and a little air. */
const PHONE_MARGIN = 28;
/** The paper never gets smaller than this, however little room there is: then the page scrolls. */
const MIN_PAPER = 260;
/**
 * On a phone (in a room or the test bench), the square takes all the height that is left: from its top to
 * the bottom of the screen (above the floating menu bar), minus the tools under it, and never wider than the
 * pad. Measured, not guessed, so it follows every layout, text size and screen. Elsewhere it is left to CSS.
 */
function useFitToScreen(pad: React.RefObject<HTMLDivElement | null>, surface: React.RefObject<SVGSVGElement | null>, toolbox: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = pad.current; if (!box?.closest('.room-player')) return;
    const measure = () => {
      const square = surface.current; if (!square) return;
      // A phone drawn smaller (the editor's phone preview, the test bench) is scaled: screen distances are divided back
      // by that scale, and the phone's own dock and bottom count, not the window's, so the square is the same as in a room.
      const scale = box.getBoundingClientRect().width / (box.offsetWidth || 1) || 1;
      const frame = box.closest('.phone-screen');
      const dock = (frame ?? document).querySelector('.phone-dock-bar')?.getBoundingClientRect();
      // A send button pinned under the pad (the question phone) keeps its own room too.
      const sendButton = box.closest('.drawing-answer.pinned')?.querySelector<HTMLElement>('.drawing-send'); const send = sendButton?.getBoundingClientRect();
      const bottom = dock && dock.height ? dock.top : frame ? frame.getBoundingClientRect().bottom : innerHeight;
      const gap = parseFloat(getComputedStyle(box).rowGap) || 0;
      const below = (toolbox.current?.getBoundingClientRect().height ?? 0) / scale + (toolbox.current ? gap : 0);
      // Both ends in the window's coordinates, so a scrolled page does not change the size.
      const top = square.getBoundingClientRect().top;
      let room = Math.floor((bottom - top) / scale - PHONE_MARGIN - (send?.height ? send.height / scale + 12 : 0) - below);
      // A pinned send button rests at its sticky distance from the bottom of what scrolls: the square and tools stay above it.
      if (sendButton && send?.height && getComputedStyle(sendButton).position === 'sticky') {
        let scroller = sendButton.parentElement;
        while (scroller && !/(auto|scroll|hidden)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
        // Sticky measures from the inside of the scrolling box's padding.
        const port = scroller && scroller !== document.documentElement && scroller !== document.body
          ? scroller.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(scroller).paddingBottom) || 0) * scale : innerHeight;
        const rest = port - (parseFloat(getComputedStyle(sendButton).bottom) || 0) * scale - send.height;
        room = Math.min(room, Math.floor((rest - top) / scale - 12 - below));
      }
      // Better still, from what is drawn now: the room left under the last part (the send button or the tools), and any
      // gap a pinned send button leaves above itself, goes to the square (owner, 14 Dec 2026: empty space under it).
      const drawn = square.getBoundingClientRect();
      if (drawn.height > 0) {
        const toolsBottom = toolbox.current?.getBoundingClientRect().bottom ?? drawn.bottom;
        const pinned = Boolean(sendButton && send?.height && getComputedStyle(sendButton).position === 'sticky');
        // A pinned send button stays where it is while the square grows: the tools end 12 px above it. Otherwise the
        // send button (or the tools) moves down with the square, to the bottom.
        const spare = pinned ? (send!.top - toolsBottom) / scale - 12
          : (bottom - Math.max(send?.bottom ?? 0, toolsBottom)) / scale - PHONE_MARGIN;
        room = Math.min(room, Math.floor(drawn.height / scale + spare));
      }
      const next = Math.min(box.clientWidth, Math.max(MIN_PAPER, room));
      setSize(current => current === next ? current : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box); if (toolbox.current) observer.observe(toolbox.current); observer.observe(document.body);
    addEventListener('resize', measure);
    // Measured during an entrance animation (a slide or zoom moves the square, the size of nothing changes), it would
    // stay too small (owner, 14 Dec 2026): it is measured again once an animation or transition ends.
    const settle = () => measure();
    document.addEventListener('animationend', settle, true); document.addEventListener('transitionend', settle, true);
    return () => { observer.disconnect(); removeEventListener('resize', measure); document.removeEventListener('animationend', settle, true); document.removeEventListener('transitionend', settle, true); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return size;
}
