import { createHash } from 'node:crypto';
import { COMPASS_ARROW_AWAY, decodeCountries, type GeoOutline, geoBearing, geoScaleOf, shapePath, shapeTurn, isMapGameName, type CountryTopology, type GeoSettings } from '@party/contracts';
import topology from '@party/contracts/data/countries.topo.json' with { type: 'json' };
import { askedAreaName } from '../../geo/packs.js';
import { flagExists } from './flags.js';

/**
 * What a screen gets of the other map games while a place is played (page 44), never the answer: the flag by the run's
 * own address (so it does not name the country), the country's outline as a picture without latitudes and longitudes
 * (turned when the round says so), the country whose neighbours are tapped (that is the question), and how the number
 * of Where & how many is asked (never the number).
 */
const lo = decodeCountries((topology as unknown as { lo: CountryTopology }).lo);
const hi = decodeCountries((topology as unknown as { hi: CountryTopology }).hi);

type Ring = [number, number][];
const polygonsOf = (outline: GeoOutline) => (outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates) as Ring[][];
/** A box around an outline, its longitudes kept next to its first point (a country across the date line stays one box). */
function boxOf(polygons: Ring[][]) {
  const first = polygons[0]?.[0]?.[0]?.[0] ?? 0; let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const polygon of polygons) for (const [lon, lat] of polygon[0] ?? []) { const x = lon - 360 * Math.round((lon - first) / 360); west = Math.min(west, x); east = Math.max(east, x); south = Math.min(south, lat); north = Math.max(north, lat); }
  return { first, west, east, south, north };
}
/**
 * Whose shape?'s outline (owner, 1 Jan 2027: sharp enough to recognise): the detailed one, but only its parts where the
 * simple one is. The detailed outlines also hold far-off islands and overseas parts (France's, the Netherlands' Caribbean
 * islands, Alaska's Aleutians across the date line) that would shrink the country itself to a speck; the simple one as it is otherwise.
 */
export function shapeOutline(code: string): GeoOutline | null {
  const simple = lo.find(country => country.code === code)?.outline; const detailed = hi.find(country => country.code === code)?.outline;
  if (!detailed) return simple ?? null; if (!simple) return detailed;
  const box = boxOf(polygonsOf(simple)); const marginX = (box.east - box.west) * .15 + .5; const marginY = (box.north - box.south) * .15 + .5;
  const kept = polygonsOf(detailed).filter(polygon => {
    const own = boxOf([polygon]); const middle = (own.west + own.east) / 2; const lon = middle - 360 * Math.round((middle - box.first) / 360); const lat = (own.south + own.north) / 2;
    return lon >= box.west - marginX && lon <= box.east + marginX && lat >= box.south - marginY && lat <= box.north + marginY;
  });
  return mainPart(kept.length ? kept : polygonsOf(simple));
}

/**
 * Only the country's main part (owner, 1 Jan 2027): its biggest piece and whatever lies close to what is kept, piece by
 * piece, so island chains (Indonesia, the Philippines, Japan) stay whole and Corsica stays with France, but far-off
 * parts (French Guiana, Svalbard, Hawaii, Alaska) that make the country itself small are left out.
 */
export function mainPart(polygons: Ring[][]): GeoOutline {
  if (polygons.length < 2) return { type: 'MultiPolygon', coordinates: polygons } as GeoOutline;
  const size = (polygon: Ring[]) => { const box = boxOf([polygon]); return (box.east - box.west) * Math.cos(((box.south + box.north) / 2) * Math.PI / 180) * (box.north - box.south); };
  const biggest = polygons.reduce((best, polygon) => size(polygon) > size(best) ? polygon : best);
  const home = boxOf([biggest]); const reach = Math.max(1.5, Math.max(home.east - home.west, home.north - home.south) * .06);
  const near = (polygon: Ring[]) => boxOf([polygon]);
  const kept = [biggest]; let west = home.west, east = home.east, south = home.south, north = home.north;
  let left = polygons.filter(polygon => polygon !== biggest); let added = true;
  while (added) {
    added = false;
    for (const polygon of [...left]) {
      const box = near(polygon); const shift = 360 * Math.round(((box.west + box.east) / 2 - (west + east) / 2) / 360);
      const gapX = Math.max(0, box.west - shift - east, west - (box.east - shift)); const gapY = Math.max(0, box.south - north, south - box.north);
      if (Math.max(gapX, gapY) > reach) continue;
      kept.push(polygon); left = left.filter(other => other !== polygon); added = true;
      west = Math.min(west, box.west - shift); east = Math.max(east, box.east - shift); south = Math.min(south, box.south); north = Math.max(north, box.north);
    }
  }
  return { type: 'MultiPolygon', coordinates: kept } as GeoOutline;
}
const shapes = new Map<string, string>();

/**
 * Which way?'s arrow before a player moves it: a direction by chance, the same on every phone of the run, and never close
 * to the right one (owner, 26 Dec 2026). The place goes into the draw too, so the run's id alone does not give the draws.
 */
export function startArrow(settings: GeoSettings, stageRunId: string): number {
  const right = geoBearing(settings.start!.at, settings.answer.at);
  for (let turn = 0; ; turn++) {
    const drawn = createHash('sha256').update(`${stageRunId}:${settings.answer.at.lat}:${settings.answer.at.lon}:${turn}`).digest().readUInt32BE(0) % 360;
    if (Math.abs(((drawn - right + 540) % 360) - 180) >= COMPASS_ARROW_AWAY) return drawn;
  }
}

export function playView(settings: GeoSettings, stageRunId: string) {
  const play = settings.play; const code = settings.secret?.code;
  const flag = code && (play === 'flag' || play === 'neighbours' || play === 'border') && flagExists(code) ? { geoFlag: `/api/geo/flags/${stageRunId}` } : {};
  let shape = {};
  if (play === 'shape' && code) {
    const key = `${stageRunId}:${code}`;
    let path = shapes.get(key);
    if (path === undefined) {
      const outline = shapeOutline(code) ?? (settings.answer.kind !== 'spot' ? settings.answer.outline : null);
      const turn = settings.rules?.turn ? shapeTurn(stageRunId) : 0; const simple = lo.find(country => country.code === code)?.outline;
      path = (outline ? shapePath(outline, turn) : '') || (simple ? shapePath(simple, turn) : '');
      shapes.set(key, path); if (shapes.size > 256) shapes.delete(shapes.keys().next().value!);
    }
    if (path) shape = { geoShape: path };
  }
  const border = play === 'border' && code && settings.secret?.with ? { geoBorder: [code, settings.secret.with] as [string, string] } : {};
  const country = play === 'neighbours' && code ? { geoCountry: code } : {};
  const arrow = play === 'compass' && settings.start ? { geoArrow: startArrow(settings, stageRunId) } : {};
  const count = settings.count ? { geoCount: { question: settings.secret?.question ?? '', scale: geoScaleOf(settings.count.ask), step: settings.count.step ?? 10,
    ...(settings.secret?.numberSource ? { source: settings.secret.numberSource } : {}),
    ...(settings.secret?.number === undefined ? { missing: true as const } : {}) } } : {};
  return { ...flag, ...shape, ...border, ...country, ...arrow, ...count };
}

/**
 * The name of the place asked for, when that is the question (never where it is the answer: a flag, a shape, hot and cold, a
 * border). A pin round with nothing to go on (no picture, no street, no text of the maker's) asks for its place by name too:
 * the game's name is no question. A maker's own text stays, and the name is not sent with it: it may be what it asks for.
 */
export function clueName(settings: GeoSettings, { prompt, several, picture, photo }: { prompt: string; /** One of several places. */ several: boolean; picture: boolean; /** A player's own photo, which is always the clue. */ photo: boolean }): { name: string; names?: GeoSettings['answer']['names'] } | null {
  const { play = 'pin', answer, clue, shown } = settings; const plain = { name: answer.name ?? '', ...(answer.names ? { names: answer.names } : {}) };
  if (play === 'paint') return askedAreaName(answer);
  if (play === 'neighbours' || play === 'compass') return plain;
  if (play !== 'pin') return null;
  if (clue === 'name' && several) return plain;
  return !photo && !picture && !shown?.street && answer.name && isMapGameName(prompt) ? plain : null;
}
