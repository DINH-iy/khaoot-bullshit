/**
 * Snapping while an object is dragged on the scene canvas (board SceneCanvas): its centre snaps to the slide's centre
 * lines and its sides to the slide's edges, and a pink dashed guide shows the line it snapped to. Alt drags freely.
 * Values are percentages of the slide; x and y are the object's centre.
 */
export interface SnapGuides { x?: number | undefined; y?: number | undefined }
export interface Snapped { x: number; y: number; guides: SnapGuides }

export const SNAP_DISTANCE = 1.5;

function snapAxis(centre: number, size: number): { value: number; guide?: number } {
  const half = size / 2;
  const candidates = [
    { value: 50, guide: 50, distance: Math.abs(centre - 50) },
    { value: half, guide: 0, distance: Math.abs(centre - half) },
    { value: 100 - half, guide: 100, distance: Math.abs(centre + half - 100) },
  ].filter(candidate => candidate.distance <= SNAP_DISTANCE).sort((a, b) => a.distance - b.distance);
  const best = candidates[0];
  return best ? { value: best.value, guide: best.guide } : { value: centre };
}

export function snapToSlide(x: number, y: number, width: number, height: number, free = false): Snapped {
  if (free) return { x, y, guides: {} };
  const horizontal = snapAxis(x, width);
  const vertical = snapAxis(y, height);
  return { x: horizontal.value, y: vertical.value, guides: { x: horizontal.guide, y: vertical.guide } };
}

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
