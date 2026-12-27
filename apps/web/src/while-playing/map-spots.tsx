import type { GeoPoint } from '@party/contracts';
import { useEffect, useState, type ReactNode } from 'react';
import type { MapApi } from '../maps/types.js';
import type { Size } from './map-camera.js';

/** How far from the map's edges they stay, and how close two may come (px). */
export interface SpotRoom { left: number; right: number; top: number; bottom: number; apart: { x: number; y: number } }
const inside = (value: number, from: number, to: number) => Math.max(from, Math.min(to, value));
/** Things that lie on a spot of the map (the names of two neighbours), kept inside the free part of the screen and off each other. One alone stays on its spot. */
export function Spots({ api, size, at, room, children }: { api: MapApi; size: Size; at: GeoPoint[]; room: SpotRoom; children: (index: number, place: { x: number; y: number }) => ReactNode }) {
  const [, moved] = useState(0); useEffect(() => { moved(count => count + 1); return api.onMove(() => moved(count => count + 1)); }, [api]);
  const { apart } = room; const half = apart.y / 2;
  const places = at.map(point => { const { x, y } = api.project(point); return at.length > 1 ? { x: inside(x, room.left, size.width - room.right), y: inside(y, room.top, size.height - room.bottom) } : { x, y }; });
  if (places.length === 2) { const [a, b] = places as [typeof places[0] & {}, typeof places[0] & {}]; if (Math.abs(a.y - b.y) < apart.y && Math.abs(a.x - b.x) < apart.x) { const middle = inside((a.y + b.y) / 2, room.top + half, size.height - room.bottom - half); const up = a.y <= b.y ? -1 : 1; a.y = middle + up * half; b.y = middle - up * half; } }
  return <>{places.map((place, index) => <span key={index}>{children(index, place)}</span>)}</>;
}
