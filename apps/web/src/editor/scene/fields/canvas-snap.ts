import { useSyncExternalStore } from 'react';

/**
 * Snapping while an object is dragged on the scene canvas (board SceneCanvas): its centre snaps to the slide's centre
 * lines and its sides to the slide's edges; its sides and centre also line up with the other objects on the slide.
 * A pink dashed guide shows the line it snapped to. With the grid on (Snap to grid), an object that snapped to nothing
 * else puts its left and top side on the grid. Alt drags freely. Values are percentages of the slide; x and y are the
 * object's centre.
 */
export interface SnapGuides { x?: number | undefined; y?: number | undefined }
export interface Snapped { x: number; y: number; guides: SnapGuides }
/** Another object on the slide, in percentages of the slide. */
export interface SnapRect { left: number; right: number; top: number; bottom: number }
/** The other objects to line up with, and the slide's width over its height (for square grid cells). */
export interface SnapContext { others: readonly SnapRect[]; aspect: number }

export const SNAP_DISTANCE = 1.5;

/** One axis: the object's sides and centre against the slide's lines and the other objects' sides and centres. */
function snapAxis(centre: number, size: number, others: readonly [number, number][], step: number | null): { value: number; guide?: number } {
  const half = size / 2;
  // [the object's point (as an offset from its centre), the line it may go to]
  const pairs: [number, number][] = [[0, 50], [-half, 0], [half, 100]];
  for (const [start, end] of others) for (const line of [start, (start + end) / 2, end]) for (const offset of [-half, 0, half]) pairs.push([offset, line]);
  const best = pairs.map(([offset, line]) => ({ value: line - offset, guide: line, distance: Math.abs(centre + offset - line) }))
    .filter(candidate => candidate.distance <= SNAP_DISTANCE).sort((a, b) => a.distance - b.distance)[0];
  if (best) return { value: best.value, guide: best.guide };
  // On the grid: the object's start side goes to the nearest grid line.
  if (step) return { value: Math.round((centre - half) / step) * step + half };
  return { value: centre };
}

export function snapToSlide(x: number, y: number, width: number, height: number, free = false, context?: SnapContext): Snapped {
  if (free) return { x, y, guides: {} };
  const others = context?.others ?? []; const columns = canvasGrid();
  const step = columns ? 100 / columns : null;
  const horizontal = snapAxis(x, width, others.map(rect => [rect.left, rect.right]), step);
  // Square cells: a row is as high as a column is wide.
  const vertical = snapAxis(y, height, others.map(rect => [rect.top, rect.bottom]), step && step * (context?.aspect ?? 16 / 9));
  return { x: horizontal.value, y: vertical.value, guides: { x: horizontal.guide, y: vertical.guide } };
}

/**
 * The other objects on the slide of `dragged` (every canvas object but itself), measured against `reference` (the
 * layer whose size is 100 %), and the slide's shape.
 */
export function snapContext(dragged: Element, reference: Element): SnapContext {
  const board = reference.getBoundingClientRect();
  const own = dragged.closest('.canvas-box-frame') ?? dragged;
  const screen = dragged.closest('.tv-screen') ?? reference;
  const others = board.width && board.height ? [...screen.querySelectorAll('.canvas-box-frame')]
    .filter(frame => frame !== own && !own.contains(frame) && !frame.contains(own))
    .map(frame => frame.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0)
    .map(rect => ({ left: (rect.left - board.left) * 100 / board.width, right: (rect.right - board.left) * 100 / board.width,
      top: (rect.top - board.top) * 100 / board.height, bottom: (rect.bottom - board.top) * 100 / board.height })) : [];
  return { others, aspect: board.width && board.height ? board.width / board.height : 16 / 9 };
}

// ---------- Snap to grid (remembered in this browser) ----------
/** Off, or columns across the slide: coarse, medium, fine. */
export const CANVAS_GRIDS = [0, 12, 24, 48] as const;
export type CanvasGrid = typeof CANVAS_GRIDS[number];
const GRID_KEY = 'party.editor.canvasGrid';
const listeners = new Set<() => void>();
function readGrid(): CanvasGrid {
  try { const value = Number(localStorage.getItem(GRID_KEY)); return (CANVAS_GRIDS as readonly number[]).includes(value) ? value as CanvasGrid : 0; } catch { return 0; }
}
let grid: CanvasGrid | undefined;
export function canvasGrid(): CanvasGrid { if (grid === undefined) grid = typeof localStorage === 'undefined' ? 0 : readGrid(); return grid; }
export function setCanvasGrid(next: CanvasGrid) {
  grid = next; try { localStorage.setItem(GRID_KEY, String(next)); } catch { /* private mode: for this page only */ }
  for (const listener of listeners) listener();
}
export const useCanvasGrid = () => useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener); }, canvasGrid, () => 0 as CanvasGrid);

let layer: HTMLDivElement | undefined;

/** Draws the guides over the slide (fixed on the page, like the drag preview); no guides removes them. */
export function showSnapGuides(slide: Element | null | undefined, guides?: SnapGuides) {
  const bounds = slide?.getBoundingClientRect();
  if (!slide || !bounds || !guides || (guides.x === undefined && guides.y === undefined)) { layer?.remove(); layer = undefined; return; }
  const host = slide.closest('.editor') ?? document.body;
  if (!layer) { layer = document.createElement('div'); layer.className = 'canvas-snap-guides'; layer.setAttribute('aria-hidden', 'true'); }
  if (layer.parentElement !== host) host.append(layer);
  const lines: HTMLElement[] = [];
  const line = (style: Partial<CSSStyleDeclaration>, direction: 'vertical' | 'horizontal') => {
    const element = document.createElement('div');
    element.className = `canvas-snap-guide ${direction}`;
    Object.assign(element.style, style);
    lines.push(element);
  };
  if (guides.x !== undefined) line({ left: `${bounds.left + guides.x * bounds.width / 100}px`, top: `${bounds.top}px`, height: `${bounds.height}px` }, 'vertical');
  if (guides.y !== undefined) line({ top: `${bounds.top + guides.y * bounds.height / 100}px`, left: `${bounds.left}px`, width: `${bounds.width}px` }, 'horizontal');
  layer.replaceChildren(...lines);
}
