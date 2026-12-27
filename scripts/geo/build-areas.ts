// Builds the Areas pack for Paint it (page 44): what can be painted.
//
//   npm run geo:areas
//
// Two kinds (owner, 23 Dec 2026: “both”):
//   Natural Earth regions (public domain): deserts, mountain ranges, plateaus, plains, basins, peninsulas, island
//     groups (ne_50m_geography_regions_polys) and seas, gulfs and bays (ne_50m_geography_marine_polys). Names from
//     Wikidata (CC0) by the region's own Wikidata id, else Natural Earth's.
//   Groups of countries (Benelux, the Baltic states…), made from our own country shapes, so their borders are ours.
// Written to apps/server/data/place-packs/areas.json (the places) and areas-outlines.json (each one's outline, at most
// 1,500 points). Antarctica and the oceans are left out (too big to paint).
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { countryAtPoint, decodeCountries, type CountryTopology } from '../../packages/contracts/src/geo/topology.js';
import { COUNTRY_DATA } from '../../packages/contracts/src/geo/countries-data.js';
import { outlineContains, type GeoOutline } from '../../packages/contracts/src/minigames/where-in-the-world/geo.js';
import type { PackPlace, PlaceNames } from '../../packages/contracts/src/geo/packs.js';
import { askedNames } from './area-asked.js';
import { simplifyOutline, outlineArea } from '../../apps/server/src/geo/import/simplify.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = join(ROOT, 'apps/server/data/place-packs');
const CACHE = join(tmpdir(), 'party-geo');
const AGENT = 'party-game-builder-geo-areas/1.0';
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const today = new Date().toISOString().slice(0, 10);
const POINTS = 1500;

const topology = JSON.parse(await readFile(join(ROOT, 'packages/contracts/data/countries.topo.json'), 'utf8')) as { lo: CountryTopology; hi: CountryTopology };
const shapes = decodeCountries(topology.lo);
const shapesHi = decodeCountries(topology.hi);

async function cached(name: string): Promise<unknown> {
  const file = join(CACHE, name);
  if (!existsSync(file)) {
    console.log(`Downloading ${name}`);
    const response = await fetch(NE + name, { headers: { 'user-agent': AGENT } });
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    await mkdir(CACHE, { recursive: true }); await writeFile(file, Buffer.from(await response.arrayBuffer()));
  }
  return JSON.parse(await readFile(file, 'utf8'));
}
type Feature = { properties: Record<string, string | number | null>; geometry: GeoOutline };

/** Wikidata labels in our four languages, by item id. */
async function labels(ids: string[]): Promise<Map<string, PlaceNames>> {
  const found = new Map<string, PlaceNames>();
  for (let start = 0; start < ids.length; start += 200) {
    const values = ids.slice(start, start + 200).map(id => `wd:${id}`).join(' ');
    const response = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'user-agent': AGENT, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ query: `SELECT ?item ?lang ?label WHERE { VALUES ?item { ${values} } ?item rdfs:label ?label. BIND(LANG(?label) AS ?lang) FILTER(?lang IN ("en","nl","de","ro")) }` }) });
    if (!response.ok) throw new Error(`Wikidata ${response.status}`);
    const rows = ((await response.json()) as { results: { bindings: Record<string, { value: string }>[] } }).results.bindings;
    for (const row of rows) {
      const id = row['item']!.value.split('/').pop()!; const names = found.get(id) ?? { en: '' };
      (names as Record<string, string>)[row['lang']!.value] = row['label']!.value; found.set(id, names);
    }
  }
  return found;
}

/** A point inside the outline near the middle of its biggest part (for the name on the map and the place's country). */
function labelPoint(outline: GeoOutline): { lat: number; lon: number } {
  const polygons = outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates;
  const biggest = polygons.map(polygon => ({ polygon, area: Math.abs(outlineArea({ type: 'Polygon', coordinates: [polygon[0]!] })) })).sort((a, b) => b.area - a.area)[0]!.polygon;
  const ring = biggest[0]!; let west = 180, east = -180, south = 90, north = -90;
  for (const [lon, lat] of ring) { west = Math.min(west, lon!); east = Math.max(east, lon!); south = Math.min(south, lat!); north = Math.max(north, lat!); }
  const middle = { lat: (south + north) / 2, lon: (west + east) / 2 };
  if (outlineContains(outline, middle)) return middle;
  // Not inside (a crescent, a ring of islands): the inside point of a grid nearest the middle.
  let best = { lat: ring[0]![1]!, lon: ring[0]![0]! }; let bestOff = Infinity;
  for (let row = 1; row < 20; row++) for (let column = 1; column < 20; column++) {
    const at = { lat: south + (north - south) * row / 20, lon: west + (east - west) * column / 20 };
    const off = Math.hypot(at.lat - middle.lat, at.lon - middle.lon);
    if (off < bestOff && outlineContains(outline, at)) { best = at; bestOff = off; }
  }
  return best;
}
const round = (value: number) => Math.round(value * 100) / 100;
/** The country a place is listed under (for the area filter): under its middle, else the country whose name is nearest. */
function countryNear(at: { lat: number; lon: number }): string {
  const under = countryAtPoint(shapesHi, at);
  if (under) return under;
  let best = 'XXX', off = Infinity;
  for (const country of COUNTRY_DATA) if (country.kind === 'country') { const d = Math.hypot(country.label.lat - at.lat, (country.label.lon - at.lon) * Math.cos(at.lat * Math.PI / 180)); if (d < off) { off = d; best = country.code; } }
  return best;
}

const places: PackPlace[] = []; const outlines: Record<string, GeoOutline> = {};
const add = (id: string, names: PlaceNames, outline: GeoOutline, level: 1 | 2 | 3) => {
  const simple = simplifyOutline(outline, POINTS); if (!simple) return;
  const at = labelPoint(simple);
  const asked = askedNames(id, names);
  places.push({ id, names, at: [round(at.lat), round(at.lon)], country: countryNear(at), level, kind: 'area', ...(asked ? { asked } : {}) });
  outlines[id] = simple;
};

// ---- Natural Earth regions and seas ----
const KEEP = new Set(['Desert', 'Range/mtn', 'Plateau', 'Plain', 'Basin', 'Pen/cape', 'Peninsula', 'Isthmus', 'Island group', 'Tundra', 'Geoarea', 'Lowland', 'Delta']);
const regions = ((await cached('ne_50m_geography_regions_polys.geojson')) as { features: Feature[] }).features
  .filter(feature => KEEP.has(String(feature.properties['FEATURECLA'])) && Number(feature.properties['SCALERANK']) <= (feature.properties['FEATURECLA'] === 'Desert' ? 3 : 2)
    && !/antarc/i.test(String(feature.properties['NAME_EN'] ?? feature.properties['NAME'])) && String(feature.properties['REGION']) !== 'Antarctica');
const seas = ((await cached('ne_50m_geography_marine_polys.geojson')) as { features: Feature[] }).features
  .filter(feature => ['sea', 'gulf', 'bay'].includes(String(feature.properties['featurecla'])) && Number(feature.properties['scalerank']) <= 2 && !/antarc|weddell|ross sea|amundsen|bellingshausen/i.test(String(feature.properties['name_en'])));
const all = [...regions.map(feature => ({ feature, upper: true })), ...seas.map(feature => ({ feature, upper: false }))];
const read = (feature: Feature, upper: boolean, key: string) => feature.properties[upper ? key.toUpperCase() : key] as string | number | null;
const named = await labels([...new Set(all.map(({ feature, upper }) => String(read(feature, upper, 'wikidataid') ?? '')).filter(id => /^Q\d+$/.test(id)))]);
const seen = new Set<string>();
for (const { feature, upper } of all) {
  const wikidata = String(read(feature, upper, 'wikidataid') ?? '');
  const en = String(read(feature, upper, 'name_en') ?? read(feature, upper, 'name') ?? '').trim();
  if (!en) continue;
  const id = `ne${/^Q\d+$/.test(wikidata) ? wikidata : en.replace(/[^A-Za-z]/g, '').slice(0, 20)}`;
  if (seen.has(id)) continue; seen.add(id);
  const own = named.get(wikidata);
  const names: PlaceNames = { en: own?.en || en };
  for (const lang of ['nl', 'de', 'ro'] as const) { const value = own?.[lang] || (lang === 'ro' ? null : read(feature, upper, `name_${lang}`)); if (value && value !== names.en) names[lang] = String(value); }
  const rank = Number(read(feature, upper, 'scalerank'));
  add(id, names, feature.geometry, rank <= 1 ? 1 : rank === 2 ? 2 : 3);
}

// ---- Groups of countries, from our own shapes ----
const GROUPS: { key: string; names: PlaceNames; codes: string[] }[] = [
  { key: 'benelux', names: { en: 'Benelux', nl: 'de Benelux', de: 'die Benelux-Staaten', ro: 'Benelux' }, codes: ['BEL', 'NLD', 'LUX'] },
  { key: 'nordics', names: { en: 'the Nordic countries', nl: 'de Noordse landen', de: 'die nordischen Länder', ro: 'țările nordice' }, codes: ['DNK', 'NOR', 'SWE', 'FIN', 'ISL'] },
  { key: 'baltics', names: { en: 'the Baltic states', nl: 'de Baltische staten', de: 'das Baltikum', ro: 'statele baltice' }, codes: ['EST', 'LVA', 'LTU'] },
  { key: 'dach', names: { en: 'the German-speaking countries', nl: 'de Duitstalige landen', de: 'die DACH-Länder', ro: 'țările germanofone' }, codes: ['DEU', 'AUT', 'CHE', 'LIE'] },
  { key: 'visegrad', names: { en: 'the Visegrád countries', nl: 'de Visegrádlanden', de: 'die Visegrád-Staaten', ro: 'țările Grupului de la Vișegrad' }, codes: ['POL', 'CZE', 'SVK', 'HUN'] },
  { key: 'maghreb', names: { en: 'the Maghreb', nl: 'de Maghreb', de: 'der Maghreb', ro: 'Maghrebul' }, codes: ['MAR', 'DZA', 'TUN', 'LBY', 'MRT'] },
  { key: 'caucasus', names: { en: 'the South Caucasus', nl: 'de Zuidelijke Kaukasus', de: 'der Südkaukasus', ro: 'Caucazul de Sud' }, codes: ['GEO', 'ARM', 'AZE'] },
  { key: 'central-asia', names: { en: 'Central Asia', nl: 'Centraal-Azië', de: 'Zentralasien', ro: 'Asia Centrală' }, codes: ['KAZ', 'UZB', 'TKM', 'KGZ', 'TJK'] },
  { key: 'gulf', names: { en: 'the Gulf states', nl: 'de Golfstaten', de: 'die Golfstaaten', ro: 'statele din Golf' }, codes: ['SAU', 'ARE', 'QAT', 'BHR', 'KWT', 'OMN'] },
  { key: 'southern-cone', names: { en: 'the Southern Cone', nl: 'de Southern Cone', de: 'der Südkegel', ro: 'Conul Sudic' }, codes: ['ARG', 'CHL', 'URY'] },
  { key: 'andes', names: { en: 'the Andean countries', nl: 'de Andeslanden', de: 'die Andenstaaten', ro: 'țările andine' }, codes: ['COL', 'ECU', 'PER', 'BOL'] },
  { key: 'indochina', names: { en: 'Indochina', nl: 'Indochina', de: 'Indochina', ro: 'Indochina' }, codes: ['VNM', 'LAO', 'KHM'] },
  { key: 'east-africa', names: { en: 'the East African Community', nl: 'de Oost-Afrikaanse Gemeenschap', de: 'die Ostafrikanische Gemeinschaft', ro: 'Comunitatea Est-Africană' }, codes: ['KEN', 'TZA', 'UGA', 'RWA', 'BDI'] },
  { key: 'west-balkans', names: { en: 'the former Yugoslavia', nl: 'het voormalige Joegoslavië', de: 'das ehemalige Jugoslawien', ro: 'fosta Iugoslavie' }, codes: ['SVN', 'HRV', 'BIH', 'SRB', 'MNE', 'MKD', 'KOS'] },
  { key: 'iberia', names: { en: 'Spain and Portugal', nl: 'Spanje en Portugal', de: 'Spanien und Portugal', ro: 'Spania și Portugalia' }, codes: ['ESP', 'PRT'] },
  { key: 'british-irish', names: { en: 'the United Kingdom and Ireland', nl: 'het Verenigd Koninkrijk en Ierland', de: 'das Vereinigte Königreich und Irland', ro: 'Regatul Unit și Irlanda' }, codes: ['GBR', 'IRL'] },
];
for (const group of GROUPS) {
  const parts = group.codes.flatMap(code => { const outline = shapes.find(shape => shape.code === code)?.outline; return outline ? (outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates) : []; });
  if (parts.length) add(`grp${group.key}`, group.names, { type: 'MultiPolygon', coordinates: parts } as GeoOutline, 2);
}

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, 'areas.json'), `{"key":"areas","checked":${JSON.stringify(today)},"source":"naturalearth","places":[\n${places.map(place => JSON.stringify(place)).join(',\n')}\n]}\n`);
await writeFile(join(OUT, 'areas-outlines.json'), `{\n${Object.entries(outlines).map(([id, outline]) => `${JSON.stringify(id)}:${JSON.stringify(outline, (_key, value: unknown) => typeof value === 'number' ? Math.round(value * 1000) / 1000 : value)}`).join(',\n')}\n}\n`);
console.log(`areas: ${places.length} places (${regions.length} regions, ${seas.length} seas, ${GROUPS.length} groups)`);
