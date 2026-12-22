// Builds the app's country data from our own map (page 48: borders as the Dutch government sees them).
//
//   npm run geo:countries
//
// Reads docs/design/redesign/assets/geo/geo-data.json (our shapes, see its README) and packages/contracts/data/
// country-rules.json, joins each shape to Natural Earth's codes and names (ne_10m_admin_0_countries_nld, public
// domain) and fetches Romanian names from Wikidata (CC0). Writes, both committed:
//   packages/contracts/data/countries.topo.json   the shapes, with a code per country (no names: those are below)
//   packages/contracts/src/geo/countries-data.ts  the list: codes, names in en/nl/de/ro, kind, neighbours, label point
// Nothing here runs while playing. It prints what it left out and why.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { countryAtPoint, countryNeighbours, decodeCountries, type CountryTopology } from '../../packages/contracts/src/geo/topology.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const NE_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries_nld.geojson';
const AGENT = 'party-game-builder-geo-build/1.0';
type Topo = CountryTopology & { objects: { countries: { geometries: ({ properties: { name?: string; code?: string } } & Record<string, unknown>)[] } } };
interface Rules {
  checked: string; neverAnAnswer: Record<string, { name: string; label?: Record<string, string>; dashed?: boolean }>;
  partOf: Record<string, { country: string; check: { lat: number; lon: number } }>; country: string[]; notACountry: string[];
  names: Record<string, Partial<Record<'en' | 'nl' | 'de' | 'ro', string>> | string>;
}
type NeProps = Record<string, string | number | null>;

// Our shapes use Natural Earth's short names where the Dutch view file has longer ones.
const SAME_AS: Record<string, string> = {
  'South Korea': 'Republic of Korea', 'North Korea': 'Dem. Rep. Korea', Congo: 'Republic of the Congo', 'Dem. Rep. Congo': 'Democratic Republic of the Congo',
  'St-Martin': 'Saint-Martin', 'United States of America': 'United States', 'Fr. S. Antarctic Lands': 'Fr. S. and Antarctic Lands', 'St. Kitts and Nevis': 'Saint Kitts and Nevis',
  'São Tomé and Principe': 'Sao Tome and Principe', 'Faeroe Is.': 'Faeroe Islands', 'Wallis and Futuna Is.': 'Wallis and Futuna Islands',
};
// Western Sahara is cut out of Morocco by us (geo-data README, step 2): Natural Earth's Dutch view has no row for it.
const WESTERN_SAHARA = { ADM0_A3: 'ESH', ISO_A2_EH: 'EH', TYPE: 'Indeterminate', SOVEREIGNT: '', ADMIN: 'Western Sahara', CONTINENT: 'Africa', WIKIDATAID: 'Q6250',
  NAME_EN: 'Western Sahara', NAME_NL: 'Westelijke Sahara', NAME_DE: 'Westsahara', LABEL_X: -12.6, LABEL_Y: 24.4 } satisfies NeProps;

async function naturalEarth(): Promise<NeProps[]> {
  const cache = join(tmpdir(), 'party-geo', 'ne_10m_admin_0_countries_nld.geojson');
  if (!existsSync(cache)) {
    console.log(`Downloading ${NE_URL}`);
    const response = await fetch(NE_URL, { headers: { 'user-agent': AGENT } });
    if (!response.ok) throw new Error(`Natural Earth: ${response.status}`);
    await mkdir(join(tmpdir(), 'party-geo'), { recursive: true }); await writeFile(cache, Buffer.from(await response.arrayBuffer()));
  }
  return (JSON.parse(await readFile(cache, 'utf8')) as { features: { properties: NeProps }[] }).features.map(feature => feature.properties);
}

/** Labels from Wikidata, 50 entities a request. */
async function wikidataLabels(ids: string[]): Promise<Map<string, Record<string, string>>> {
  const labels = new Map<string, Record<string, string>>();
  for (let start = 0; start < ids.length; start += 50) {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=en|nl|de|ro&ids=${ids.slice(start, start + 50).join('|')}`;
    const response = await fetch(url, { headers: { 'user-agent': AGENT } });
    if (!response.ok) throw new Error(`Wikidata: ${response.status}`);
    const body = await response.json() as { entities: Record<string, { labels?: Record<string, { value: string }> }> };
    for (const [id, entity] of Object.entries(body.entities)) labels.set(id, Object.fromEntries(Object.entries(entity.labels ?? {}).map(([language, label]) => [language, label.value])));
  }
  return labels;
}

const round = (value: number) => Math.round(value * 100) / 100;

async function main() {
  const source = JSON.parse(await readFile(join(ROOT, 'docs/design/redesign/assets/geo/geo-data.json'), 'utf8')) as { hi: Topo; lo: Topo };
  const rules = JSON.parse(await readFile(join(ROOT, 'packages/contracts/data/country-rules.json'), 'utf8')) as Rules;
  const rows = await naturalEarth();
  const byName = new Map(rows.map(row => [String(row['NAME']), row]));
  const left: string[] = [];

  // One code per shape (the same shapes in both sets).
  const codeOf = new Map<string, NeProps>();
  for (const geometry of source.hi.objects.countries.geometries) {
    const name = geometry.properties.name!;
    const row = name === 'W. Sahara' ? WESTERN_SAHARA : byName.get(SAME_AS[name] ?? name);
    if (!row) throw new Error(`No Natural Earth row for our shape “${name}”`);
    codeOf.set(name, row);
  }
  for (const row of rows) if (![...codeOf.values()].includes(row)) left.push(`${row['NAME']}: not a shape of ours (merged into its country or left out, see geo-data README)`);

  const topologies = Object.fromEntries((['hi', 'lo'] as const).map(set => {
    const topology = structuredClone(source[set]);
    for (const geometry of topology.objects.countries.geometries) geometry.properties = { code: String(codeOf.get(geometry.properties.name!)!['ADM0_A3']) };
    return [set, topology];
  })) as { hi: CountryTopology; lo: CountryTopology };

  const labels = await wikidataLabels([...new Set([...codeOf.values()].map(row => String(row['WIKIDATAID'])).filter(id => /^Q\d+$/.test(id)))]);
  const neighbours = countryNeighbours(topologies.hi);
  const codes = new Set([...codeOf.values()].map(row => String(row['ADM0_A3'])));
  const sovereignCode = new Map(rows.filter(row => row['SOVEREIGNT'] === row['ADMIN']).map(row => [String(row['SOVEREIGNT']), String(row['ADM0_A3'])]));
  for (const code of [...Object.keys(rules.neverAnAnswer), ...rules.country, ...rules.notACountry, ...Object.keys(rules.names).filter(key => key !== 'about')]) if (!codes.has(code)) throw new Error(`country-rules.json names ${code}, which is not on our map`);

  const list = [...codeOf.values()].map(row => {
    const code = String(row['ADM0_A3']); const never = rules.neverAnAnswer[code]; const wikidata = labels.get(String(row['WIKIDATAID'])) ?? {};
    const own = rules.names[code]; const ownName = (language: 'en' | 'nl' | 'de' | 'ro') => typeof own === 'object' ? own[language] : undefined;
    const pick = (language: 'en' | 'nl' | 'de' | 'ro', natural: unknown) => never?.label?.[language] ?? ownName(language) ?? wikidata[language] ?? (typeof natural === 'string' && natural ? natural : undefined);
    const en = pick('en', row['NAME_EN']) ?? String(row['NAME']);
    const names = { en, nl: pick('nl', row['NAME_NL']) ?? en, de: pick('de', row['NAME_DE']) ?? en, ro: pick('ro', undefined) ?? en };
    if (!wikidata['ro'] && !never?.label && !ownName('ro')) left.push(`${en}: no Romanian name on Wikidata, English used`);
    const type = String(row['TYPE']); const sovereign = row['SOVEREIGNT'] === row['ADMIN'];
    // What it is: a country, a territory of another country (`of`), disputed (no `of`: our rules decide), or no country.
    const kind = rules.notACountry.includes(code) ? 'none' : never?.dashed ? 'disputed' : rules.country.includes(code) || sovereign || type === 'Sovereign country' ? 'country' : 'territory';
    const of = kind === 'territory' ? sovereignCode.get(String(row['SOVEREIGNT'])) : undefined;
    return { code, iso2: String(row['ISO_A2_EH']) === '-99' ? null : String(row['ISO_A2_EH']), names, kind, ...(of ? { of } : {}),
      answer: !never && kind !== 'none', ...(never?.dashed ? { dashed: true } : {}), continent: String(row['CONTINENT']),
      label: { lat: round(Number(row['LABEL_Y'])), lon: round(Number(row['LABEL_X'])) }, neighbours: neighbours.get(code) ?? [] };
  }).sort((a, b) => a.code.localeCompare(b.code));

  // The rules' places must land in the right country on our own shapes.
  const shapes = decodeCountries(topologies.hi);
  for (const [place, { country, check }] of Object.entries(rules.partOf)) {
    const found = countryAtPoint(shapes, check);
    if (found !== country) throw new Error(`${place} should be ${country} on our map, but the test point is in ${found ?? 'the sea'}`);
  }

  await writeFile(join(ROOT, 'packages/contracts/data/countries.topo.json'), JSON.stringify({ checked: rules.checked, hi: topologies.hi, lo: topologies.lo }));
  const header = `// Made by scripts/geo/build-countries.ts from our own map and packages/contracts/data/country-rules.json. Do not edit by hand.\n` +
    `// Names: Wikidata (CC0), else Natural Earth (public domain). Shapes: Natural Earth's Dutch view, corrected (see the rules).\n`;
  await writeFile(join(ROOT, 'packages/contracts/src/geo/countries-data.ts'), `${header}import type { CountryInfo } from './countries.js';\n\n` +
    `export const COUNTRIES_CHECKED = ${JSON.stringify(rules.checked)};\n` +
    `export const COUNTRY_DATA: readonly CountryInfo[] = [\n${list.map(entry => `  ${JSON.stringify(entry)},`).join('\n')}\n];\n`);
  console.log(`${list.length} countries and areas, ${list.filter(entry => entry.answer).length} can be an answer.`);
  if (left.length) console.log(`Left out or filled in (${left.length}):\n${left.map(line => `  - ${line}`).join('\n')}`);
}

await main();
