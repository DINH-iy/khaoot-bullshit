// Builds the data Where & how many can ask about, besides the packs' own facts (page 44, “What real data can be asked”).
//
//   npm run geo:counts            (OpenStreetMap counts and bike share feeds)
//   npm run geo:counts -- --bikes (only the bike share feeds, quick)
//
// OpenStreetMap counts (credit “OpenStreetMap”): for the best-known cities of World cities (a million people or more,
// and the capitals), how many bridges, cafés, playgrounds, traffic lights, bike parkings and drinking water taps are
// mapped within 10 km of the centre (5 km for smaller capitals). Asked once from the Overpass API, slowly, so the
// shared service is not strained; questions say “on the map”: it counts what volunteers mapped, not the world exactly.
// Written to apps/server/data/place-packs/osm-counts.json.
//
// Bike share feeds: MobilityData's public list of GBFS systems (github.com/MobilityData/gbfs, systems.csv), matched to
// World cities by country and city name, without a key or a login. Only these feeds are ever asked while playing
// (apps/server/src/minigames/where-in-the-world/live.ts). Written to apps/server/data/place-packs/bike-feeds.json.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { COUNTRY_DATA } from '../../packages/contracts/src/geo/countries-data.js';
import type { PlacePackFile } from '../../packages/contracts/src/geo/packs.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const PACKS = join(ROOT, 'apps/server/data/place-packs');
const AGENT = 'party-game-builder-geo-counts/1.0 (self-hosted party game)';
const cities = (JSON.parse(await readFile(join(PACKS, 'world-cities.json'), 'utf8')) as PlacePackFile).places;
const capitals = new Set((JSON.parse(await readFile(join(PACKS, 'capitals.json'), 'utf8')) as PlacePackFile).places.map(place => place.id));
const iso2Of = new Map(COUNTRY_DATA.map(country => [country.code, country.iso2]));

// ---- Bike share feeds ----
const csv = await (await fetch('https://raw.githubusercontent.com/MobilityData/gbfs/master/systems.csv', { headers: { 'user-agent': AGENT } })).text();
const parseLine = (line: string) => { const cells: string[] = []; let cell = ''; let quoted = false;
  for (const char of line) { if (char === '"') quoted = !quoted; else if (char === ',' && !quoted) { cells.push(cell); cell = ''; } else cell += char; }
  cells.push(cell); return cells.map(value => value.trim()); };
const [head, ...lines] = csv.split(/\r?\n/).filter(Boolean);
const columns = parseLine(head!);
const at = (cells: string[], name: string) => cells[columns.indexOf(name)] ?? '';
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const feeds: Record<string, { url: string; name: string }> = {};
for (const line of lines) {
  const cells = parseLine(line);
  const url = at(cells, 'Auto-Discovery URL'); const auth = at(cells, 'Authentication Type');
  if (!url.startsWith('https://') || auth) continue;
  const country = at(cells, 'Country Code'); const city = fold(at(cells, 'Location').split(',')[0] ?? '');
  if (!city) continue;
  const match = cities.filter(place => iso2Of.get(place.country) === country && (fold(place.names.en) === city || Object.values(place.names).some(name => fold(name) === city)))
    .sort((a, b) => (b.people ?? 0) - (a.people ?? 0))[0];
  // One feed a city: the first listed (usually the city's own scheme).
  if (match && !feeds[match.id]) feeds[match.id] = { url, name: at(cells, 'Name').slice(0, 80) };
}
await writeFile(join(PACKS, 'bike-feeds.json'), `{\n${Object.entries(feeds).map(([id, feed]) => `${JSON.stringify(id)}:${JSON.stringify(feed)}`).join(',\n')}\n}\n`);
console.log(`bike feeds: ${Object.keys(feeds).length} cities`);

if (!process.argv.includes('--bikes')) {
  // ---- OpenStreetMap counts ----
  const TAGS: [string, string][] = [
    ['bridges', 'way["bridge"="yes"]["highway"]'], ['cafes', 'nwr["amenity"="cafe"]'], ['playgrounds', 'nwr["leisure"="playground"]'],
    ['traffic-signals', 'node["highway"="traffic_signals"]'], ['bike-parking', 'nwr["amenity"="bicycle_parking"]'], ['drinking-water', 'node["amenity"="drinking_water"]'],
  ];
  const file = join(PACKS, 'osm-counts.json');
  const counts: Record<string, Record<string, number>> = existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) as Record<string, Record<string, number>> : {};
  const picked = cities.filter(place => (place.people ?? 0) >= 1_000_000 || capitals.has(place.id));
  const save = () => writeFile(file, `{\n${Object.entries(counts).map(([id, values]) => `${JSON.stringify(id)}:${JSON.stringify(values)}`).join(',\n')}\n}\n`);
  let done = 0;
  for (const place of picked) {
    done++; if (counts[place.id]) continue;
    const radius = (place.people ?? 0) >= 1_000_000 ? 10_000 : 5000;
    const query = `[out:json][timeout:90];${TAGS.map(([, tag]) => `${tag}(around:${radius},${place.at[0]},${place.at[1]});out count;`).join('')}`;
    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'user-agent': AGENT, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ data: query }) });
      if (response.ok) {
        const body = await response.json() as { elements: { tags: { total: string } }[] };
        if (body.elements.length === TAGS.length) counts[place.id] = Object.fromEntries(TAGS.map(([key], index) => [key, Number(body.elements[index]!.tags.total)]));
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 20_000 * (attempt + 1)));
    }
    process.stdout.write(`\r  osm counts ${done} / ${picked.length}`);
    if (done % 10 === 0) await save();
    await new Promise(resolve => setTimeout(resolve, 2500));
  }
  await save();
  console.log(`\nosm counts: ${Object.keys(counts).length} cities`);
}
