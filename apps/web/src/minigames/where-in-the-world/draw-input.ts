import { useRef, type PointerEvent, type RefObject } from 'react';
import type { MapApi } from '../../maps/game-map.js';

type Xy = { x: number; y: number };

/**
 * One finger draws, two move the map (Paint it, Draw the border): the handlers of a layer over the map. With a mouse the
 * right button or Shift moves it and the wheel zooms. A second finger ends the stroke the first one had begun.
 */
export function useDrawInput(api: RefObject<MapApi | null>, { enabled, onStart, onPoint, onEnd }: { enabled: boolean; onStart: (x: number, y: number) => void; onPoint: (x: number, y: number) => void; onEnd: () => void }) {
  const pointers = useRef(new Map<number, Xy>());
  const gesture = useRef<{ mid: Xy; distance: number } | null>(null);
  const drawing = useRef(false);
  const local = (event: PointerEvent<HTMLDivElement>): Xy => { const box = event.currentTarget.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  const twoFingers = () => { const [a, b] = [...pointers.current.values()]; return a && b ? { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(a.x - b.x, a.y - b.y) } : null; };
  const end = () => { if (!drawing.current) return; drawing.current = false; onEnd(); };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (gesture.current) { gesture.current = pointers.current.size >= 2 ? twoFingers() : null; return; }
    end();
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      pointers.current.set(event.pointerId, local(event));
      const pan = event.pointerType === 'mouse' && (event.button !== 0 || event.shiftKey);
      if (pointers.current.size >= 2 || pan) { end(); gesture.current = pan ? { mid: local(event), distance: 0 } : twoFingers(); return; }
      drawing.current = true; const { x, y } = local(event); onStart(x, y);
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (!pointers.current.has(event.pointerId)) return;
      pointers.current.set(event.pointerId, local(event));
      const map = api.current; if (!map) return;
      if (gesture.current) {
        const now = gesture.current.distance ? twoFingers() : { mid: local(event), distance: 0 }; if (!now) return;
        const size = map.size(); const camera = map.camera();
        const center = map.unproject(size.width / 2 - (now.mid.x - gesture.current.mid.x), size.height / 2 - (now.mid.y - gesture.current.mid.y)) ?? camera.center;
        const zoom = gesture.current.distance && now.distance ? camera.zoom + Math.log2(now.distance / gesture.current.distance) : camera.zoom;
        map.jumpTo({ center, zoom: Math.max(0.5, Math.min(8, zoom)) });
        gesture.current = now; return;
      }
      if (drawing.current) { const { x, y } = local(event); onPoint(x, y); }
    },
    onPointerUp: up, onPointerCancel: up,
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    onWheel: (event: { deltaY: number }) => api.current?.zoomBy(event.deltaY < 0 ? 0.5 : -0.5),
  };
}
