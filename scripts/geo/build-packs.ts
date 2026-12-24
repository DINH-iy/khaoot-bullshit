// Builds the place packs of Where in the world? (page 43: “From a pack”).
//
//   npm run geo:packs
//
// Eight packs, one file each in apps/server/data/place-packs/ (committed; the server draws from them, browsers never
// load them whole). Nothing here runs while playing. It prints what it left out and why.
//   World cities, Capitals, Netherlands   GeoNames cities5000 (CC BY 4.0: credit “GeoNames”), names in nl/de/ro from
//                                         Wikidata (CC0) for the bigger places; smaller towns keep GeoNames' name
//   Countries                             our own country data (countries-data.ts): every country that can be an answer
//   Famous landmarks, Islands,            Wikidata (CC0): well-known items of each kind with a location, ranked by how
//   Mountains & volcanoes, Stadiums       many Wikipedias write about them (stadiums: from 30,000 seats)
// Every place's country comes from our own shapes (countryAtPoint), so our borders decide (Crimea is Ukraine); a point
// in the sea falls back to Wikidata's country. Places in an area that can never be an answer are left out.
// How hard: 1 easy, 2 medium, 3 hard. Cities by people (capitals and 1 million+ easy, 250,000+ medium, the rest hard);
// the other packs by fame (thirds of the Wikipedia count).
//
// Then how many places each pack has per country and level (pack-counts.json in the editor's folder), so the Places
// window shows the numbers without loading a pack or asking the server (page 55). A test compares it with the packs.
//   npm run geo:packs -- --counts   (only the numbers, from the packs already here)
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { countryAtPoint, decodeCountries, type CountryTopology } from '../../packages/contracts/src/geo/topology.js';
import { COUNTRY_DATA } from '../../packages/contracts/src/geo/countries-data.js';
import type { PlacePackFile, PackPlace, PlaceNames } from '../../packages/contracts/src/geo/packs.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = join(ROOT, 'apps/server/data/place-packs');
const CACHE = join(tmpdir(), 'party-geo');
const AGENT = 'party-game-builder-geo-packs/1.0';
const GEONAMES = 'https://download.geonames.org/export/dump/cities5000.zip';
const SPARQL = 'https://query.wikidata.org/sparql';
const LANGS = ['nl', 'de', 'ro'] as const;
const today = new Date().toISOString().slice(0, 10);

const topology = JSON.parse(await readFile(join(ROOT, 'packages/contracts/data/countries.topo.json'), 'utf8')) as { hi: CountryTopology };
const shapes = decodeCountries(topology.hi);
const byCode = new Map(COUNTRY_DATA.map(country => [country.code, country]));
const byIso2 = new Map(COUNTRY_DATA.filter(country => country.iso2 && country.iso2 !== '-99').map(country => [country.iso2, country]));
const left: Record<string, Record<string, number>> = {};
const leave = (pack: string, why: string) => { (left[pack] ??= {})[why] = (left[pack]![why] ?? 0) + 1; };

/** The packs the Places window offers (Paint it's `areas` is not one) and, per country, how many places of level 1, 2 and 3. */
export const COUNTED_PACKS = ['world-cities', 'capitals', 'landmarks', 'islands', 'netherlands', 'mountains', 'countries', 'stadiums'] as const;
async function writeCounts() {
  const counts: Record<string, Record<string, [number, number, number]>> = {};
  for (const key of COUNTED_PACKS) {
    const file = JSON.parse(await readFile(join(OUT, `${key}.json`), 'utf8')) as PlacePackFile; const byCountry: Record<string, [number, number, number]> = {};
    for (const place of file.places) (byCountry[place.country] ??= [0, 0, 0])[place.level - 1]++;
    counts[key] = Object.fromEntries(Object.entries(byCountry).sort(([a], [b]) => a.localeCompare(b)));
  }
  const target = join(ROOT, 'apps/web/src/minigames/where-in-the-world/pack-counts.json');
  // One pack a line: small diffs when the packs are built again.
  await writeFile(target, `{\n${COUNTED_PACKS.map(key => `${JSON.stringify(key)}:${JSON.stringify(counts[key])}`).join(',\n')}\n}\n`);
  console.log(`Counts: ${target}`);
}
if (process.argv.includes('--counts')) { await writeCounts(); process.exit(0); }

/** Our country under a point; in the sea (an island off the coast, a point on a beach) the source's own country. */
function countryOf(lat: number, lon: number, iso2: string | undefined): string | null {
  const code = countryAtPoint(shapes, { lat, lon }) ?? (iso2 ? byIso2.get(iso2)?.code ?? null : null);
  return code;
}

async function cached(name: string, url: string): Promise<string> {
  const file = join(CACHE, name);
  if (!existsSync(file)) {
    console.log(`Downloading ${url}`);
    const response = await fetch(url, { headers: { 'user-agent': AGENT } });
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    await mkdir(CACHE, { recursive: true }); await writeFile(file, Buffer.from(await response.arrayBuffer()));
  }
  return file;
}

async function sparql(query: string): Promise<Record<string, { value: string }>[]> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(SPARQL, { method: 'POST', headers: { 'user-agent': AGENT, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query }) });
    if (response.ok) return ((await response.json()) as { results: { bindings: Record<string, { value: string }>[] } }).results.bindings;
    if (attempt >= 3 || ![429, 500, 502, 503, 504].includes(response.status)) throw new Error(`Wikidata: ${response.status} ${(await response.text()).slice(0, 300)}`);
    await new Promise(done => setTimeout(done, 5000 * (attempt + 1)));
  }
}
const labelsOf = (row: Record<string, { value: string }>, en: string): PlaceNames => {
  const names: PlaceNames = { en };
  for (const lang of LANGS) { const value = row[lang]?.value; if (value && value !== en && !/^Q\d+$/.test(value)) names[lang] = value; }
  return names;
};
const labelSelect = `OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") } ${LANGS.map(lang => `OPTIONAL { ?item rdfs:label ?${lang} FILTER(LANG(?${lang}) = "${lang}") }`).join(' ')}`;
const point = (wkt: string): [number, number] | null => { const match = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(wkt); return match ? [Number(match[2]), Number(match[1])] : null; };
const round = (value: number) => Math.round(value * 10000) / 10000;

// ---- Cities (GeoNames) ----
interface City { id: string; name: string; lat: number; lon: number; capital: boolean; iso2: string; population: number }
async function geonamesCities(): Promise<City[]> {
  const zip = await cached('cities5000.zip', GEONAMES);
  const text = execFileSync('unzip', ['-p', zip, 'cities5000.txt'], { maxBuffer: 1 << 30 }).toString('utf8');
  // PPLX is a part of a city (a district such as Bucharest's Sector 3, a neighbourhood such as Eindhoven's Tongelre): never a city of its own.
  return text.split('\n').filter(line => line && line.split('\t')[7] !== 'PPLX').map(line => {
    const f = line.split('\t');
    return { id: f[0]!, name: f[1]!, lat: Number(f[4]), lon: Number(f[5]), capital: f[7] === 'PPLC', iso2: f[8]!, population: Number(f[14]) };
  }).filter(city => city.name && Number.isFinite(city.lat) && Number.isFinite(city.lon));
}
/** nl/de/ro names by GeoNames id (Wikidata P1566), 400 a request. */
async function cityNames(ids: string[]): Promise<Map<string, Record<string, { value: string }>>> {
  const found = new Map<string, Record<string, { value: string }>>();
  for (let start = 0; start < ids.length; start += 400) {
    const values = ids.slice(start, start + 400).map(id => `"${id}"`).join(' ');
    const rows = await sparql(`SELECT ?gid ?en ${LANGS.map(lang => `?${lang}`).join(' ')} WHERE { VALUES ?gid { ${values} } ?item wdt:P1566 ?gid. ${labelSelect} }`);
    for (const row of rows) if (!found.has(row['gid']!.value)) found.set(row['gid']!.value, row);
    process.stdout.write(`\r  city names ${Math.min(ids.length, start + 400)} / ${ids.length}`);
  }
  process.stdout.write('\n');
  return found;
}
function cityPlace(pack: string, city: City, names: Map<string, Record<string, { value: string }>>, level: 1 | 2 | 3): PackPlace | null {
  const country = countryOf(city.lat, city.lon, city.iso2);
  if (!country) { leave(pack, 'no country under it'); return null; }
  if (byCode.get(country)?.answer === false) { leave(pack, 'in an area that is never an answer'); return null; }
  const row = names.get(city.id);
  const en = row?.['en']?.value && !/^Q\d+$/.test(row['en'].value) ? row['en'].value : city.name;
  return { id: `gn${city.id}`, names: row ? labelsOf(row, en) : { en }, at: [round(city.lat), round(city.lon)], country, level, kind: 'city', people: city.population };
}

// ---- Wikidata packs ----
interface WikidataPack { key: string; types: string[]; extra?: string; minLinks: number; kind: PackPlace['kind']; fact?: { property: string; as: 'metres' | 'seats' | 'km2' } }
const WIKIDATA_PACKS: WikidataPack[] = [
  // Landmarks: towers, monuments, statues, castles, palaces, bridges, temples, skyscrapers, churches, ruins… and World Heritage sites.
  { key: 'landmarks', kind: 'spot', minLinks: 45, types: ['Q12518', 'Q4989906', 'Q2319498', 'Q570116', 'Q179700', 'Q23413', 'Q16560', 'Q12280', 'Q44539', 'Q11303', 'Q16970', 'Q2977', 'Q839954', 'Q109607', 'Q32815', 'Q1081138', 'Q33506', 'Q57821', 'Q11707', 'Q2065736'] },
  { key: 'islands', kind: 'spot', minLinks: 30, types: ['Q23442', 'Q33837'], fact: { property: 'P2046', as: 'km2' } },
  { key: 'mountains', kind: 'spot', minLinks: 25, types: ['Q8502', 'Q8072', 'Q169358', 'Q190869', 'Q212057', 'Q1197120'], fact: { property: 'P2044', as: 'metres' } },
  { key: 'stadiums', kind: 'spot', minLinks: 8, types: ['Q483110', 'Q1154710', 'Q1076486'], extra: '?item wdt:P1083 ?seats. FILTER(?seats >= 30000)', fact: { property: 'P1083', as: 'seats' } },
];
async function wikidataPack(spec: WikidataPack): Promise<PackPlace[]> {
  const rows: Record<string, { value: string }>[] = [];
  for (const type of spec.types) {
    rows.push(...await sparql(`SELECT ?item ?coord ?links ?iso ${spec.fact ? '?fact' : ''} ?en ${LANGS.map(lang => `?${lang}`).join(' ')} WHERE {
      ?item wdt:P31 wd:${type}; wdt:P625 ?coord; wikibase:sitelinks ?links. FILTER(?links >= ${spec.minLinks})
      ${spec.extra ?? ''} ${spec.fact ? `OPTIONAL { ?item wdt:${spec.fact.property} ?fact }` : ''}
      OPTIONAL { ?item wdt:P17 ?land. ?land wdt:P297 ?iso }
      ${labelSelect} }`));
    process.stdout.write(`\r  ${spec.key}: ${rows.length} rows`);
  }
  process.stdout.write('\n');
  const seen = new Map<string, PackPlace & { links: number }>();
  for (const row of rows) {
    const id = row['item']!.value.split('/').pop()!;
    if (seen.has(id)) continue;
    const at = point(row['coord']!.value); const en = row['en']?.value;
    if (!at) { leave(spec.key, 'no usable location'); continue; }
    if (!en) { leave(spec.key, 'no English name'); continue; }
    const country = countryOf(at[0], at[1], row['iso']?.value);
    if (!country) { leave(spec.key, 'no country (open sea, Antarctica)'); continue; }
    if (byCode.get(country)?.answer === false) { leave(spec.key, 'in an area that is never an answer'); continue; }
    const fact = row['fact'] ? Math.round(Number(row['fact'].value)) : undefined;
    seen.set(id, { id: `wd${id}`, names: labelsOf(row, en), at: [round(at[0]), round(at[1])], country, level: 3, kind: spec.kind, links: Number(row['links']!.value),
      ...(fact !== undefined && Number.isFinite(fact) && fact > 0 ? (spec.fact!.as === 'metres' ? { metres: fact } : spec.fact!.as === 'seats' ? { seats: fact } : { km2: fact }) : {}) });
  }
  // How hard: the best-known third easy, the next third medium.
  const places = [...seen.values()].sort((a, b) => b.links - a.links || a.names.en.localeCompare(b.names.en));
  return places.map((place, index) => { const { links: _links, ...rest } = place; return { ...rest, level: index < places.length / 3 ? 1 : index < places.length * 2 / 3 ? 2 : 3 } as PackPlace; });
}

async function write(file: PlacePackFile) {
  await mkdir(OUT, { recursive: true });
  // One place a line: small diffs when a pack is built again.
  const body = `{"key":${JSON.stringify(file.key)},"checked":${JSON.stringify(file.checked)},"source":${JSON.stringify(file.source)},"places":[\n${file.places.map(place => JSON.stringify(place)).join(',\n')}\n]}\n`;
  await writeFile(join(OUT, `${file.key}.json`), body);
  const levels = [1, 2, 3].map(level => file.places.filter(place => place.level === level).length);
  console.log(`  ${file.key}: ${file.places.length} places (easy ${levels[0]}, medium ${levels[1]}, hard ${levels[2]}), ${(body.length / 1024).toFixed(0)} KB`);
}

console.log('Cities (GeoNames)…');
const cities = await geonamesCities();
const cityLevel = (city: City): 1 | 2 | 3 => city.capital || city.population >= 1_000_000 ? 1 : city.population >= 250_000 ? 2 : 3;
const world = cities.filter(city => city.population >= 15_000 || city.capital);
const dutch = cities.filter(city => city.iso2 === 'NL' && city.population >= 5_000);
const named = new Set([...world.filter(city => cityLevel(city) < 3), ...dutch].map(city => city.id));
const names = await cityNames([...named]);
const worldPlaces = world.map(city => cityPlace('world-cities', city, names, cityLevel(city))).filter((place): place is PackPlace => place !== null);
await write({ key: 'world-cities', checked: today, source: 'geonames', places: worldPlaces });
await write({ key: 'capitals', checked: today, source: 'geonames', places: worldPlaces.filter(place => cities.find(city => `gn${city.id}` === place.id)?.capital)
  .map(place => ({ ...place, level: (place.people ?? 0) >= 1_000_000 ? 1 : (place.people ?? 0) >= 250_000 ? 2 : 3 })) });
// Netherlands: by people within the country (100,000+ easy, 30,000+ medium).
await write({ key: 'netherlands', checked: today, source: 'geonames', places: dutch.map(city => cityPlace('netherlands', city, names, city.population >= 100_000 ? 1 : city.population >= 30_000 ? 2 : 3))
  .filter((place): place is PackPlace => place !== null && place.country === 'NLD') });

console.log('Countries (our own data)…');
const countryPlaces = COUNTRY_DATA.filter(country => country.answer && country.kind === 'country').map(country => {
  const neighbours = country.neighbours?.length ?? 0;
  return { id: `cc${country.code}`, names: country.names as PlaceNames, at: [country.label.lat, country.label.lon] as [number, number], country: country.code, level: 3 as 1 | 2 | 3, kind: 'country' as const, neighbours };
});
// How hard: the big and well-known first. Our data has no fame count, so by area of the shape (a stand-in that puts
// Russia, Brazil and Australia first and small islands last).
const area = (code: string) => { const box = shapes.find(shape => shape.code === code)?.box; return box ? (box[2] - box[0]) * (box[3] - box[1]) : 0; };
const ordered = countryPlaces.sort((a, b) => area(b.country) - area(a.country));
await write({ key: 'countries', checked: today, source: 'ours', places: ordered.map((place, index) => { const { neighbours: _n, ...rest } = place; return { ...rest, level: index < ordered.length / 3 ? 1 : index < ordered.length * 2 / 3 ? 2 : 3 } as PackPlace; }) });

for (const spec of WIKIDATA_PACKS) { console.log(`${spec.key} (Wikidata)…`); await write({ key: spec.key, checked: today, source: 'wikidata', places: await wikidataPack(spec) }); }

await writeCounts();

console.log('\nLeft out:');
for (const [pack, reasons] of Object.entries(left)) for (const [why, count] of Object.entries(reasons)) console.log(`  ${pack}: ${count} ${why}`);
