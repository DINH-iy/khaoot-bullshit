import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import {
  AREA_CONTINENTS, PLACE_PACKS, countryInfo, countryName, decodeCountries, levelFits, PACK_SOURCES, packSourceCredit, type CountryTopology, type GameLanguage, type GeoAnswer, type GeoOutline,
  type PackArea, type PackLevel, type PackPlace, type PlacePackFile, type PlacePackKey, type PlaceSummary, MAX_OUTLINE_POINTS,
} from '@party/contracts';
import topology from '@party/contracts/data/countries.topo.json' with { type: 'json' };

/**
 * The place packs (page 43, “From a pack”), read from apps/server/data/place-packs/ (scripts/geo/build-packs.ts) once,
 * when first asked. A draw takes places of a pack in an area at a level, at random, never one in `exclude` (the places
 * a room already had, or the editor's kept ones).
 */
const FOLDER = fileURLToPath(new URL('../../data/place-packs/', import.meta.url));
const loaded = new Map<PlacePackKey, PlacePackFile>();

export function packFile(key: PlacePackKey): PlacePackFile {
  let file = loaded.get(key);
  if (!file) { file = JSON.parse(readFileSync(`${FOLDER}${key}.json`, 'utf8')) as PlacePackFile; loaded.set(key, file); }
  return file;
}

const inArea = (place: PackPlace, area: PackArea | undefined) => {
  if (!area || area === 'world') return true;
  if (typeof area === 'object') return place.country === area.country;
  const continent = countryInfo(place.country)?.continent;
  return continent !== undefined && AREA_CONTINENTS[area].includes(continent);
};

/** The places a draw may take from. */
export function packCandidates(key: PlacePackKey, area: PackArea | undefined, level: PackLevel = 'medium'): PackPlace[] {
  return packFile(key).places.filter(place => inArea(place, area) && levelFits(level, place.level));
}

/** `count` places at random from the candidates, none in `exclude`; fewer when the pack runs out. */
export function drawPlaces(key: PlacePackKey, area: PackArea | undefined, level: PackLevel | undefined, count: number, exclude: ReadonlySet<string> = new Set()): PackPlace[] {
  const pool = packCandidates(key, area, level).filter(place => !exclude.has(place.id));
  const picked: PackPlace[] = [];
  for (let index = 0; index < count && pool.length; index++) picked.push(pool.splice(randomInt(pool.length), 1)[0]!);
  return picked;
}

export const packPlace = (key: PlacePackKey, id: string): PackPlace | undefined => packFile(key).places.find(place => place.id === id);
let everyPlace: Map<string, PackPlace> | null = null;
/** A place of any pack by its id (a place's facts, the number of Where & how many). */
export function findPackPlace(id: string): PackPlace | undefined {
  everyPlace ??= new Map(PLACE_PACKS.flatMap(key => packFile(key).places.map(place => [place.id, place] as const)));
  return everyPlace.get(id);
}

/** How a place is listed (the editor, the host): its name and country in the screen's language. */
export function placeSummary(place: PackPlace, language: GameLanguage = 'en'): PlaceSummary {
  return { id: place.id, name: place.names[language] ?? place.names.en, country: place.kind === 'country' ? '' : countryName(place.country, language), countryCode: place.country,
    kind: place.kind, lat: place.at[0], lon: place.at[1], level: place.level,
    ...(place.people ? { people: place.people } : {}), ...(place.metres ? { metres: place.metres } : {}), ...(place.seats ? { seats: place.seats } : {}), ...(place.km2 ? { km2: place.km2 } : {}) };
}

let areasByName: Map<string, PackPlace> | null = null;
/** How Paint it asks for an area of the Areas pack (“the Sahara”), by the area's own name; an area of the maker's own as it is. */
export function askedAreaName(answer: Pick<GeoAnswer, 'name' | 'names'>): { name: string; names?: GeoAnswer['names'] } {
  areasByName ??= new Map(packFile('areas').places.map(place => [place.names.en, place])); const place = areasByName.get(answer.name ?? '');
  if (!place?.asked) return { name: answer.name ?? '', ...(answer.names ? { names: answer.names } : {}) };
  const own = (language: GameLanguage) => place.asked![language] ?? answer.names?.[language] ?? place.names[language] ?? place.names.en;
  return { name: own('en'), names: Object.fromEntries(LANGUAGES.map(language => [language, own(language)])) };
}

const LANGUAGES: GameLanguage[] = ['en', 'nl', 'de', 'ro'];
/**
 * A pack place as a round's answer: a spot (a city, a landmark… with “Kyoto, Japan” as its name in every language), or
 * a country with its outline from our own shapes (the lighter set when the detailed one is too big for a game).
 */
export function placeAnswer(place: PackPlace): GeoAnswer {
  const at = { lat: place.at[0], lon: place.at[1] };
  const named = (language: GameLanguage) => {
    const own = place.names[language] ?? place.names.en;
    return place.kind === 'country' ? own : `${own}, ${countryName(place.country, language)}`;
  };
  const names = Object.fromEntries(LANGUAGES.map(language => [language, named(language)]));
  if (place.kind === 'country') {
    const outline = countryOutline(place.country);
    if (outline) return { kind: 'country', at, name: named('en'), names, outline };
  }
  // An area of the Areas pack (Paint it): its own outline, its own name (no country after it).
  if (place.kind === 'area') {
    const outline = areaOutline(place.id); const own = (language: GameLanguage) => place.names[language] ?? place.names.en;
    if (outline) return { kind: 'region', at, name: own('en'), names: Object.fromEntries(LANGUAGES.map(language => [language, own(language)])), outline };
  }
  return { kind: 'spot', at, name: named('en'), names };
}

let areaOutlines: Record<string, GeoOutline> | null = null;
/** An area's outline (apps/server/data/place-packs/areas-outlines.json, scripts/geo/build-areas.ts), read when first asked. */
export function areaOutline(id: string): GeoOutline | null {
  areaOutlines ??= JSON.parse(readFileSync(`${FOLDER}areas-outlines.json`, 'utf8')) as Record<string, GeoOutline>;
  return areaOutlines[id] ?? null;
}

const shapes = { hi: decodeCountries((topology as unknown as { hi: CountryTopology }).hi), lo: decodeCountries((topology as unknown as { lo: CountryTopology }).lo) };
const points = (outline: GeoOutline) => (outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates).reduce((sum, polygon) => sum + polygon.reduce((inner, ring) => inner + ring.length, 0), 0);
function countryOutline(code: string): GeoOutline | null {
  for (const set of [shapes.hi, shapes.lo]) {
    const outline = set.find(shape => shape.code === code)?.outline;
    if (outline && points(outline) <= MAX_OUTLINE_POINTS) return outline;
  }
  return null;
}

/** A pack's name for its credit line. */
export const packCredit = (key: PlacePackKey) => packSourceCredit(PACK_SOURCES[key]);
