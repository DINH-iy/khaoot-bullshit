import { useRef, type PointerEvent, type RefObject } from 'react';
import type { MapApi } from '../../maps/game-map.js';

type Xy = { x: number; y: number };

/**
 * Drawing on the map (Paint it, Draw the border): the handlers of a layer over the map. The map is moved with the Move
 * button (owner, 25 Dec 2026), which takes this layer away; a second finger does nothing. With a mouse the right button or
 * Shift moves it too, and the wheel zooms.
 */
export function useDrawInput(api: RefObject<MapApi | null>, { enabled, onStart, onPoint, onEnd }: { enabled: boolean; onStart: (x: number, y: number) => void; onPoint: (x: number, y: number) => void; onEnd: () => void }) {
  const pointers = useRef(new Map<number, Xy>());
  const gesture = useRef<Xy | null>(null);
  const drawing = useRef(false);
  const local = (event: PointerEvent<HTMLDivElement>): Xy => { const box = event.currentTarget.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  const end = () => { if (!drawing.current) return; drawing.current = false; onEnd(); };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (gesture.current) { gesture.current = null; return; }
    end();
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (!enabled || pointers.current.size) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      pointers.current.set(event.pointerId, local(event));
      const pan = event.pointerType === 'mouse' && (event.button !== 0 || event.shiftKey);
      if (pan) { gesture.current = local(event); return; }
      drawing.current = true; const { x, y } = local(event); onStart(x, y);
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (!pointers.current.has(event.pointerId)) return;
      pointers.current.set(event.pointerId, local(event));
      const map = api.current; if (!map) return;
      if (gesture.current) {
        const now = local(event);
        const size = map.size(); const camera = map.camera();
        const center = map.unproject(size.width / 2 - (now.x - gesture.current.x), size.height / 2 - (now.y - gesture.current.y)) ?? camera.center;
        map.jumpTo({ center, zoom: camera.zoom });
        gesture.current = now; return;
      }
      if (drawing.current) { const { x, y } = local(event); onPoint(x, y); }
    },
    onPointerUp: up, onPointerCancel: up,
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    onWheel: (event: { deltaY: number }) => api.current?.zoomBy(event.deltaY < 0 ? 0.5 : -0.5),
  };
}
