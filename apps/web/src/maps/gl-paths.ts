import { useEffect, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { flightPath } from '@party/contracts';
import type { MapLine, MapPath } from './types.js';

const rad = (degrees: number) => degrees * Math.PI / 180;

/** Where a spot is on the detailed map, and whether it is on this side of the globe (more than a quarter turn from the middle is not). */
export function projectOn(map: MapLibreMap, lon: number, lat: number): { x: number; y: number; visible: boolean } {
  const point = map.project([lon, lat]); const center = map.getCenter();
  const turn = Math.acos(Math.max(-1, Math.min(1, Math.sin(rad(lat)) * Math.sin(rad(center.lat)) + Math.cos(rad(lat)) * Math.cos(rad(center.lat)) * Math.cos(rad(lon - center.lng)))));
  return { x: point.x, y: point.y, visible: Number.isFinite(point.x) && (map.getProjection()?.type !== 'globe' || map.getZoom() > 6 || turn < Math.PI / 2 * 0.98) };
}

/** The part of a line that is drawn so far, by its number of points. */
export const lineSoFar = (line: MapLine) => line.progress === undefined || line.progress >= 1 ? line.points : line.points.slice(0, Math.max(0, Math.ceil(line.points.length * line.progress)));

/**
 * The drawn lines, flight paths and arrows, on a canvas of their own between the map and its pins. Not a layer of the map: while the
 * camera flies in, the map stretches its far-out tiles until the close ones come, and a curve in those is a few straight pieces.
 */
export function usePaths(map: MapLibreMap | null, paths: readonly MapPath[], lines: readonly MapLine[], key: string) {
  const latest = useRef({ paths, lines }); latest.current = { paths, lines };
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!map) return;
    const canvas = document.createElement('canvas'); canvas.className = 'geo-paths'; canvas.setAttribute('aria-hidden', 'true');
    map.getCanvas().after(canvas);
    let empty = true;
    const draw = () => {
      const shown = latest.current.paths.filter(path => path.progress > 0 && path.opacity > 0);
      const drawn = latest.current.lines.filter(line => line.points.length > 1);
      if (!shown.length && !drawn.length && empty) return;
      const { clientWidth: width, clientHeight: height } = map.getContainer(); const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
      }
      const context = canvas.getContext('2d'); if (!context) return;
      context.setTransform(ratio, 0, 0, ratio, 0, 0); context.clearRect(0, 0, width, height); empty = !shown.length && !drawn.length;
      context.lineCap = 'round'; context.lineJoin = 'round';
      for (const line of drawn) {
        const stroke = new Path2D(); let pen = false; const width = line.width ?? 3;
        for (const [lon, lat] of lineSoFar(line)) { const point = projectOn(map, lon, lat); if (!point.visible) { pen = false; continue; } if (pen) stroke.lineTo(point.x, point.y); else stroke.moveTo(point.x, point.y); pen = true; }
        context.globalAlpha = line.opacity ?? 1;
        if (line.edge) { context.strokeStyle = line.edge; context.lineWidth = width + 4; context.stroke(stroke); }
        context.strokeStyle = line.color; context.lineWidth = width; context.setLineDash(line.dashed ? [width * 2, width * 2] : []); context.stroke(stroke); context.setLineDash([]);
      }
      for (const path of shown) {
        const points = flightPath(path.from, path.to, path.progress, 64, !path.arrow).map(([lon, lat]) => projectOn(map, lon, lat));
        const line = new Path2D(); let pen = false;
        for (const point of points) { if (!point.visible) { pen = false; continue; } if (pen) line.lineTo(point.x, point.y); else line.moveTo(point.x, point.y); pen = true; }
        context.strokeStyle = context.fillStyle = path.color;
        context.globalAlpha = 0.22 * path.opacity; context.lineWidth = 9; context.stroke(line);
        context.globalAlpha = path.opacity; context.lineWidth = path.width ?? 3; context.stroke(line);
        // The growing tip until it lands; an arrow keeps its head.
        const tip = points.at(-1)!;
        if (tip.visible && (path.progress < 1 || path.arrow)) { context.beginPath(); context.arc(tip.x, tip.y, path.arrow ? 6 : 4.5, 0, Math.PI * 2); context.fill(); }
      }
      context.globalAlpha = 1;
    };
    // With every frame the map draws, so the paths move with it (also when it changes between globe and flat).
    map.on('render', draw); redraw.current = draw; draw();
    return () => { map.off('render', draw); redraw.current = null; canvas.remove(); };
  }, [map]);
  useEffect(() => { redraw.current?.(); }, [map, key]);
}
