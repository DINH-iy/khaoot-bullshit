import { useEffect, useRef } from 'react';
import type { MapApi, MapPaint } from './types.js';

/**
 * Paint it (page 44, boards 12 and 13): the painting over the map, as one layer in its colour. Each brush dot is a
 * circle of its radius in real distance, so a painting keeps its size on the ground as the map zooms; the dots are
 * drawn solid and the layer is shown see-through as a whole, so overlapping strokes do not get darker. The same on
 * the detailed map and the simple one (it only asks the map where points are).
 */
export function PaintLayer({ api, paint }: { api: MapApi | null; paint: MapPaint }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(paint); latest.current = paint;
  const frame = useRef(0);
  useEffect(() => {
    if (!api) return;
    const draw = () => { frame.current = 0; drawPaint(canvas.current, api, latest.current); };
    const later = () => { frame.current ||= requestAnimationFrame(draw); };
    draw();
    const stop = api.onMove(later);
    const resize = new ResizeObserver(later); if (canvas.current) resize.observe(canvas.current);
    return () => { stop(); resize.disconnect(); cancelAnimationFrame(frame.current); frame.current = 0; };
  }, [api]);
  const key = `${paint.color}|${paint.dots.length}|${paint.dots.at(-1)?.join(',') ?? ''}`;
  useEffect(() => { if (api) frame.current ||= requestAnimationFrame(() => { frame.current = 0; drawPaint(canvas.current, api, latest.current); }); }, [api, key]);
  return <canvas ref={canvas} className="geo-paint" style={{ opacity: paint.opacity ?? 0.72 }} aria-hidden="true" />;
}

function drawPaint(element: HTMLCanvasElement | null, api: MapApi, paint: MapPaint) {
  if (!element) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const { clientWidth: width, clientHeight: height } = element;
  if (element.width !== Math.round(width * ratio) || element.height !== Math.round(height * ratio)) { element.width = Math.round(width * ratio); element.height = Math.round(height * ratio); }
  const context = element.getContext('2d'); if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = paint.color;
  for (const [lat, lon, km] of paint.dots) {
    const middle = api.project({ lat, lon }); if (!middle.visible) continue;
    const step = Math.min(km, 300);
    const north = api.project({ lat: lat + (lat > 80 ? -1 : 1) * step / 111.32, lon });
    const r = Math.hypot(north.x - middle.x, north.y - middle.y) * km / step;
    if (!Number.isFinite(r) || r <= 0) continue;
    context.beginPath(); context.arc(middle.x, middle.y, r, 0, Math.PI * 2); context.fill();
  }
}

/** The screen radius of `km` at a point (for the phone's brush, which paints in screen pixels but keeps km). */
export function kmPerPixel(api: MapApi, at: { lat: number; lon: number }): number {
  const middle = api.project(at); const north = api.project({ lat: at.lat + (at.lat > 80 ? -1 : 1), lon: at.lon });
  const pixels = Math.hypot(north.x - middle.x, north.y - middle.y);
  return pixels > 0 ? 111.32 / pixels : 1;
}
