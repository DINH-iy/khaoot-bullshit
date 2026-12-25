import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { z } from 'zod';
import type { MapApi, MapCamera } from '../../maps/game-map.js';

/**
 * Where the host turned the results' map to, for the shared screens; never stored. `since`: the reveal's step it belongs
 * to (the next step moves the map itself again). `zoom` is against a screen 1 px high, so every screen size shows the same.
 */
export const MapTurnSchema = z.object({ stageRunId: z.string().uuid(), since: z.string().max(40), lat: z.number(), lon: z.number(), zoom: z.number() }).strict();
export type MapTurn = z.infer<typeof MapTurnSchema>;
export interface TurnLink { turn: MapTurn | null; send: (turn: MapTurn) => void }

const SEND_MS = 100;
/** How much of the way to the host's view a shared screen goes per frame: smooth, a moment behind the host's hand. */
const FOLLOW = 0.22;

/**
 * The host turns the globe (or moves the flat map) on the results with the mouse, in their picture of the shared screen;
 * the shared screens follow. `held()`: the reveal leaves the camera alone until its next step.
 */
export function useHostTurn({ host, stageRunId, since, link, api, ready, height }: {
  host: boolean; stageRunId: string; since: string; link: TurnLink | undefined; api: { current: MapApi | null }; ready: boolean; height: number;
}) {
  const heldFor = useRef<string | null>(null); const down = useRef<{ x: number; y: number } | null>(null); const [, redraw] = useState(0);
  const now = useRef({ since, link, height }); now.current = { since, link, height };
  const size = height > 0 ? Math.log2(height) : null;
  const held = useCallback(() => heldFor.current === now.current.since, []);

  // The host: every move of the map after they took hold of it goes to the shared screens, the last one always.
  useEffect(() => {
    if (!host || !ready || !api.current) return;
    let last = 0; let later: ReturnType<typeof setTimeout> | undefined;
    const send = () => {
      later = undefined; const { since: step, link: to, height: high } = now.current; if (heldFor.current !== step || !to || !high || !api.current) return;
      last = Date.now(); const { center, zoom } = api.current.camera(); to.send({ stageRunId, since: step, lat: center.lat, lon: center.lon, zoom: zoom - Math.log2(high) });
    };
    const stop = api.current.onMove(() => { if (heldFor.current === now.current.since) later ??= setTimeout(send, Math.max(0, SEND_MS - (Date.now() - last))); });
    return () => { stop(); clearTimeout(later); };
  }, [host, ready, stageRunId, api]);

  // A shared screen: goes after the host's view.
  const turn = !host && link?.turn?.stageRunId === stageRunId && link.turn.since === since ? link.turn : null;
  useEffect(() => {
    if (!turn || !ready || size === null) return;
    heldFor.current = since; let frame = 0; const goal = { ...turn, zoom: turn.zoom + size };
    const step = () => {
      const map = api.current; if (!map) return; const at = map.camera(); const east = ((goal.lon - at.center.lon + 540) % 360) - 180;
      const near = Math.abs(east) < 0.02 && Math.abs(goal.lat - at.center.lat) < 0.02 && Math.abs(goal.zoom - at.zoom) < 0.002; const k = near ? 1 : FOLLOW;
      const camera: MapCamera = { center: { lat: at.center.lat + (goal.lat - at.center.lat) * k, lon: ((at.center.lon + east * k + 540) % 360) - 180 }, zoom: at.zoom + (goal.zoom - at.zoom) * k };
      map.jumpTo(camera); if (!near) frame = requestAnimationFrame(step);
    };
    step(); return () => cancelAnimationFrame(frame);
  }, [turn, ready, size, since, api]);

  const take = {
    onPointerDownCapture: (event: PointerEvent) => { down.current = event.isPrimary && (event.target as Element).closest('.geo-map') ? { x: event.clientX, y: event.clientY } : null; },
    onPointerMoveCapture: (event: PointerEvent) => {
      if (!down.current || held() || Math.hypot(event.clientX - down.current.x, event.clientY - down.current.y) < 3) return;
      heldFor.current = now.current.since; redraw(value => value + 1);
    },
    onPointerUpCapture: () => { down.current = null; },
  };
  return { held, take: host ? take : {}, interactive: host ? 'drag' as const : false as const };
}
