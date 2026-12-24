import { useEffect, useState } from 'react';
import { AREA_CONTINENTS, COUNTRIES, PACK_AREAS, type GeoOutline } from '@party/contracts';
import { loadMapShapes } from '../../maps/load-shapes.js';
import { toWorld } from './places-world.js';

/**
 * The six small maps of the Area list (page 55): the world and its parts, drawn from our own country shapes (the
 * lighter set the editor's map already loads). Each map is the whole world with its part lit; World lights all.
 * Simplified to a 200 × 96 box, so each map is a small picture.
 */
type Area = typeof PACK_AREAS[number];
const W = 200, H = 96;
// The band of the world that is drawn: from the north of Greenland to the south of Patagonia.
const TOP = toWorld({ lat: 80, lon: 0 }).y, BOTTOM = toWorld({ lat: -57, lon: 0 }).y;
const CONTINENT = new Map(COUNTRIES.map(country => [country.code, country.continent]));
const LIT = '#A894FF', LIT_SOFT = '#7C6BD6', REST = '#8A8A96';

/** One shape as a path in the box, without points closer than about a pixel to the one before. */
function path(shape: GeoOutline) {
  const polygons = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
  let out = '';
  for (const polygon of polygons) for (const points of polygon as number[][][]) {
    let last: [number, number] | null = null; let ring = ''; let kept = 0;
    for (const [lon, lat] of points) {
      const p = toWorld({ lat: lat!, lon: lon! }); const x = Math.round(p.x * W * 2) / 2, y = Math.round((p.y - TOP) / (BOTTOM - TOP) * H * 2) / 2;
      if (last && Math.abs(last[0] - x) < 1 && Math.abs(last[1] - y) < 1) continue;
      ring += `${kept ? 'L' : 'M'}${x} ${y}`; last = [x, y]; kept++;
    }
    if (kept > 2) out += ring + 'Z';
  }
  return out;
}

let made: Promise<Record<Area, { lit: string; soft: string }>> | null = null;
/** For each part of the world: its map as a picture, lit in the chosen colour (`lit`) and in the quieter one (`soft`). */
function makeMaps() {
  made ??= loadMapShapes().then(({ lo }) => {
    const parts = new Map<string, string>();
    for (const feature of lo.land.features) {
      const continent = CONTINENT.get(feature.properties.code) ?? '';
      parts.set(continent, (parts.get(continent) ?? '') + path(feature.geometry as GeoOutline));
    }
    const picture = (area: Area, colour: string) => {
      const lit = (continent: string) => area === 'world' || AREA_CONTINENTS[area].includes(continent);
      const paths = [...parts].map(([continent, d]) => `<path d="${d}" fill="${lit(continent) ? colour : REST}" fill-opacity="${lit(continent) ? 1 : .3}"/>`).join('');
      return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${paths}</svg>`)}")`;
    };
    return Object.fromEntries(PACK_AREAS.map(area => [area, { lit: picture(area, LIT), soft: picture(area, LIT_SOFT) }])) as Record<Area, { lit: string; soft: string }>;
  }).catch(error => { made = null; throw error; });
  return made;
}

/** The six maps once the shapes are in (null until then: the tiles show their names and numbers without a map). */
export function useAreaMaps() {
  const [maps, setMaps] = useState<Record<Area, { lit: string; soft: string }> | null>(null);
  useEffect(() => { let live = true; void makeMaps().then(value => { if (live) setMaps(value); }).catch(() => undefined); return () => { live = false; }; }, []);
  return maps;
}
