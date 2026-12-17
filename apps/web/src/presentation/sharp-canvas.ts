/**
 * A canvas drawn in its own fixed units (a pool table of 960 × 560, say) but with as many real pixels as the screen
 * shows it at, so it stays sharp on a 4K TV or a phone with a dense screen (owner, 17 Dec 2026). The drawing code keeps
 * its own units: the context is scaled for it.
 */
const MAX_FACTOR = 3;

/** How many real pixels per unit: the canvas's shown width times the screen's density, over its own width (1 to 3). */
export function canvasFactor(canvas: HTMLCanvasElement, width: number): number {
  const shown = canvas.getBoundingClientRect().width || canvas.clientWidth || width;
  const density = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  return Math.max(1, Math.min(MAX_FACTOR, Math.round(shown * density / width * 4) / 4));
}

/** The canvas's context, sized to the screen and scaled so the drawing code can keep drawing in `width` × `height` units. */
export function sharpContext(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null {
  const context = canvas.getContext('2d'); if (!context) return null;
  const factor = canvasFactor(canvas, width);
  const pixels = Math.round(width * factor), rows = Math.round(height * factor);
  if (canvas.width !== pixels || canvas.height !== rows) { canvas.width = pixels; canvas.height = rows; }
  context.setTransform(factor, 0, 0, factor, 0, 0);
  return context;
}

/** The scale a context draws at now (1 for a plain canvas), for pictures it copies in: they are made at the same scale. */
export const contextFactor = (context: CanvasRenderingContext2D) => (typeof context.getTransform === 'function' ? Math.abs(context.getTransform().a) : 1) || 1;
