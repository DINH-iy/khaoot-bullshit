import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { createDatabase } from '../../database/client.js';
import { collectNames, placeRow, type DivisionFeature, type Names, type PlaceRow } from './divisions.js';

/**
 * npm run geo:import -- <divisions.geojsonseq>
 * Loads Overture Maps divisions (one GeoJSON feature per line; docs/guides/where-in-the-world-places.md says how to
 * export them) into the places table Where in the world? searches. Run it again with a newer export to update:
 * each place is replaced by its id; places no longer in the export stay until removed by hand.
 */
const file = process.argv[2];
const url = process.env['DATABASE_URL'];
if (!file || !url) { console.error('Usage: npm run geo:import -- <divisions.geojsonseq>   (DATABASE_URL must be set)'); process.exit(1); }

async function* features(path: string): AsyncGenerator<DivisionFeature> {
  const lines = createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity });
  for await (const line of lines) {
    const json = line.replace(/^\u001e/, '').trim(); // GeoJSONSeq may start each line with a record separator
    if (!json) continue;
    try { yield JSON.parse(json) as DivisionFeature; } catch { /* a broken line is skipped */ }
  }
}

const database = createDatabase(url, 2);
const names: Names = { countries: new Map(), regions: new Map() };
for await (const feature of features(file)) collectNames(feature, names);
console.log(`${names.countries.size} countries and ${names.regions.size} regions named.`);

let batch: PlaceRow[] = []; let saved = 0; let skipped = 0;
const flush = async () => {
  if (!batch.length) return;
  const rows = batch; batch = [];
  await database.client.$transaction([
    database.client.geoPlace.deleteMany({ where: { id: { in: rows.map(row => row.id) } } }),
    database.client.geoPlace.createMany({ data: rows.map(row => ({ ...row, outline: row.outline as object })) }),
  ]);
  saved += rows.length;
  if (saved % 5000 < rows.length) console.log(`${saved} places saved…`);
};
const seen = new Set<string>();
for await (const feature of features(file)) {
  const row = placeRow(feature, names);
  // One row per place: an export can hold a division's land and its maritime area; the first (land) wins.
  if (!row || seen.has(row.id)) { skipped++; continue; }
  seen.add(row.id); batch.push(row);
  if (batch.length >= 50) await flush();
}
await flush();
console.log(`Done: ${saved} places saved, ${skipped} features left out.`);
await database.close();
