import { useEffect, useState } from 'react';
import type { GeoOutline, GeoPoint, PlayerLook } from '@party/contracts';
import type { MapApi } from '../../maps/types.js';
import { Avatar } from '../../players/avatar.js';

/** The real area as a line over a painting, and the painter's face at its edge: a painting lies over everything the map itself draws (Paint it, page 74). */
export function PaintTop({ api, outline, colour, width, face, pin = 0 }: { api: MapApi; outline: GeoOutline; colour: string; width: number; face?: { key: string; at: GeoPoint; look: PlayerLook } | null; /** The face's pin, in pixels. */ pin?: number }) {
  const [, moved] = useState(0); useEffect(() => { moved(count => count + 1); return api.onMove(() => moved(count => count + 1)); }, [api]);
  const size = api.size(); const rings = outline.type === 'Polygon' ? outline.coordinates : outline.coordinates.flat(); const at = face && api.project(face.at);
  const path = rings.map(ring => { let last: { x: number } | null = null; return ring.map(([lon, lat]) => { const spot = api.project({ lat: lat!, lon: lon! }); if (!spot.visible) { last = null; return ''; } const on = last && Math.abs(last.x - spot.x) < size.width * .75; last = spot; return `${on ? 'L' : 'M'}${spot.x.toFixed(1)} ${spot.y.toFixed(1)}`; }).join(''); }).join('');
  return <div className="mr-paint" aria-hidden="true"><svg width={size.width} height={size.height}><path d={path} fill="none" stroke={colour} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" /></svg>
    {face && at?.visible && <span key={face.key} className="geo-pin has-face" style={{ left: at.x - pin / 2, top: at.y - pin * 1.207, width: pin, '--size': `${pin}px` } as React.CSSProperties}><span className="geo-pin-body"><span className="geo-pin-label"><Avatar look={face.look} size={64} /></span></span></span>}</div>;
}
