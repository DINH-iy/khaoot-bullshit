import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { GeoOutline, GeoPoint } from '@party/contracts';
import { loadMapShapes } from '../../maps/load-shapes.js';
import type { MapShapes } from '../../maps/countries.js';
import './places-world.css';

/**
 * The editor's own small world map (page 46, board 05 and its place rows): our country shapes in Mercator as one SVG,
 * drawn by the browser, so choosing places never waits for an outside map. `width` is the whole world's width in px;
 * `center` (or `offset`) places it in the box. Pins are the caller's children, placed with `at`.
 */
const MAX_LAT = 85.0511;
export const toWorld = ({ lat, lon }: GeoPoint) => {
  const phi = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI / 180;
  return { x: (lon + 180) / 360, y: (1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2 };
};
export const fromWorld = (x: number, y: number): GeoPoint => ({
  lon: Math.max(-180, Math.min(180, x * 360 - 180)), lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * Math.max(0, Math.min(1, y))))) * 180 / Math.PI,
});
const ring = (points: number[][]) => points.map(([lon, lat], index) => { const p = toWorld({ lat: lat!, lon: lon! }); return `${index ? 'L' : 'M'}${(p.x * 1000).toFixed(1)} ${(p.y * 1000).toFixed(1)}`; }).join('') + 'Z';
const outline = (shape: GeoOutline) => (shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates).flatMap(polygon => polygon.map(points => ring(points as number[][]))).join('');

let land: Promise<{ land: string; borders: string }> | null = null;
const line = (points: number[][]) => points.map(([lon, lat], index) => { const p = toWorld({ lat: lat!, lon: lon! }); return `${index ? 'L' : 'M'}${(p.x * 1000).toFixed(1)} ${(p.y * 1000).toFixed(1)}`; }).join('');
/** The land (and the borders) of the lighter shape set as paths in a 1000 × 1000 world (made once). */
function landPath(): Promise<{ land: string; borders: string }> {
  land ??= loadMapShapes().then(({ lo }: { lo: MapShapes }) => ({ land: lo.land.features.map(feature => outline(feature.geometry as GeoOutline)).join(''),
    borders: lo.borders.features.flatMap(feature => feature.geometry.coordinates.map(points => line(points as number[][]))).join('') }));
  return land;
}
function useLand() {
  const [path, setPath] = useState<{ land: string; borders: string } | null>(null);
  useEffect(() => { let live = true; void landPath().then(value => { if (live) setPath(value); }).catch(() => undefined); return () => { live = false; }; }, []);
  return path;
}

export function PlacesWorld({ width, offset, center, box, className, onTap, borders = false, children }: {
  width: number; box: [number, number]; offset?: [number, number]; center?: GeoPoint; className?: string; /** Draw the country borders too. */ borders?: boolean;
  onTap?: ((at: GeoPoint) => void) | undefined; children?: (place: (at: GeoPoint) => { left: number; top: number }) => ReactNode;
}) {
  const path = useLand();
  const shift = useMemo<[number, number]>(() => {
    if (!center) return offset ?? [0, 0];
    const p = toWorld(center); return [box[0] / 2 - p.x * width, box[1] / 2 - p.y * width];
  }, [box, center, offset, width]);
  const place = (at: GeoPoint) => { const p = toWorld(at); return { left: shift[0] + p.x * width, top: shift[1] + p.y * width }; };
  const tap = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (!onTap || event.target !== event.currentTarget && !(event.target instanceof SVGElement)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = rect.width / box[0];
    onTap(fromWorld(((event.clientX - rect.left) / scale - shift[0]) / width, ((event.clientY - rect.top) / scale - shift[1]) / width));
  };
  return <span className={`places-world ${className ?? ''}`} style={{ width: box[0], height: box[1] }} onClick={onTap ? tap as never : undefined}>
    {path && <svg aria-hidden="true" viewBox="0 0 1000 1000" style={{ left: shift[0], top: shift[1], width, height: width }}><path d={path.land} />{borders && <path className="places-world-borders" d={path.borders} />}</svg>}
    {children?.(place)}
  </span>;
}

/** Drag support for a pin over a PlacesWorld: moves while held, hands back the place when let go. */
export function useDragPin(onMove: (index: number, at: GeoPoint) => void, width: number, box: [number, number], offset: [number, number]) {
  const drag = useRef<{ index: number; moved: boolean } | null>(null);
  return (index: number) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => { drag.current = { index, moved: false }; event.currentTarget.setPointerCapture(event.pointerId); event.stopPropagation(); },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag.current?.index !== index) return;
      const world = event.currentTarget.parentElement!.getBoundingClientRect(); const scale = world.width / box[0];
      drag.current.moved = true;
      onMove(index, fromWorld(((event.clientX - world.left) / scale - offset[0]) / width, ((event.clientY - world.top) / scale - offset[1]) / width));
    },
    onPointerUp: () => { drag.current = null; },
    onClick: (event: ReactMouseEvent) => event.stopPropagation(),
  });
}
