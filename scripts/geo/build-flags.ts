// Downloads the flags for Whose flag? (page 44) once; the result is committed.
//
//   npm run geo:flags
//
// For every country and territory of our map with an ISO code, Wikidata (CC0) says which file on Wikimedia Commons is
// its flag (P41); that SVG is downloaded and cleaned: its title, description, metadata, comments, scripts, event
// handlers, editor data and outside links are taken out, so a flag says nothing but itself (no “Flag of France” in the
// file). Most national flags on Commons are public domain; the script keeps only files Commons marks as such (or
// CC0), and prints the others it left out. Written to apps/server/data/flags/<code>.svg.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { COUNTRY_DATA } from '../../packages/contracts/src/geo/countries-data.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = join(ROOT, 'apps/server/data/flags');
const AGENT = 'party-game-builder-flags/1.0 (self-hosted party game)';
const SPARQL = 'https://query.wikidata.org/sparql';

async function sparql(query: string): Promise<Record<string, { value: string }>[]> {
  const response = await fetch(SPARQL, { method: 'POST', headers: { 'user-agent': AGENT, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query }) });
  if (!response.ok) throw new Error(`Wikidata: ${response.status}`);
  return ((await response.json()) as { results: { bindings: Record<string, { value: string }>[] } }).results.bindings;
}

/** The file's licence on Commons (its short name, e.g. “Public domain”, “CC0”, “CC BY-SA 4.0”). */
async function licences(files: string[]): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  for (let start = 0; start < files.length; start += 40) {
    const titles = files.slice(start, start + 40).map(file => `File:${file}`).join('|');
    const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=LicenseShortName&titles=${encodeURIComponent(titles)}`;
    const response = await fetch(url, { headers: { 'user-agent': AGENT } });
    if (!response.ok) throw new Error(`Commons: ${response.status}`);
    const body = await response.json() as { query: { normalized?: { from: string; to: string }[]; pages: Record<string, { title: string; imageinfo?: { extmetadata?: { LicenseShortName?: { value: string } } }[] }> } };
    for (const page of Object.values(body.query.pages)) found.set(page.title.replace(/^File:/, '').replace(/ /g, '_'), page.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value ?? '');
  }
  return found;
}

/** A flag cleaned of everything but its drawing. */
export function cleanSvg(svg: string): string {
  let out = svg
    .replace(/<\?xml[^>]*\?>/g, '').replace(/<!DOCTYPE[^>]*>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(title|desc|metadata|script|sodipodi:namedview|inkscape:[a-z-]+)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(title|desc|metadata|script|sodipodi:namedview)\b[^>]*\/>/gi, '')
    // Event handlers, editor attributes and outside links.
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/\s+(sodipodi|inkscape|rdf|dc|cc):[a-z-]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/\s+xmlns:(sodipodi|inkscape|rdf|dc|cc)\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/\s+(xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '')
    // Ids and classes may name the country (id="flag-of-france"): kept only where something points at them.
    .replace(/\s+(aria-label|data-name)\s*=\s*("[^"]*"|'[^']*')/gi, '');
  const used = new Set([...out.matchAll(/(?:url\(#|href=["']#)([^)"']+)/g)].map(match => match[1]!));
  out = out.replace(/\s+id\s*=\s*("([^"]*)"|'([^']*)')/g, (whole, _quoted, a: string | undefined, b: string | undefined) => used.has(a ?? b ?? '') ? whole : '');
  // The ids that stay get short neutral names (i0, i1…), and every reference with them.
  const names = new Map([...new Set([...out.matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map(match => match[1]!))].map((id, index) => [id, `i${index}`]));
  const escape = (id: string) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [id, short] of names) out = out.replace(new RegExp(`(\\sid\\s*=\\s*["'])${escape(id)}(["'])|(url\\(#)${escape(id)}(\\))|(href\\s*=\\s*["']#)${escape(id)}(["'])`, 'g'),
    (_whole, a?: string, b?: string, c?: string, d?: string, e?: string, f?: string) => a ? `${a}${short}${b}` : c ? `${c}${short}${d}` : `${e}${short}${f}`);
  return out.replace(/>\s+</g, '><').replace(/\n\s*/g, ' ').trim();
}

const countries = COUNTRY_DATA.filter(country => country.iso2 && country.iso2 !== '-99' && country.kind !== 'none');
const rows = await sparql(`SELECT ?iso ?flag WHERE { VALUES ?iso { ${countries.map(country => `"${country.iso2}"`).join(' ')} } ?item wdt:P297 ?iso; wdt:P41 ?flag. }`);
const flagOf = new Map<string, string>();
for (const row of rows) if (!flagOf.has(row['iso']!.value)) flagOf.set(row['iso']!.value, decodeURIComponent(row['flag']!.value.split('/').pop()!).replace(/ /g, '_'));
const licence = await licences([...new Set(flagOf.values())]);

await mkdir(OUT, { recursive: true });
const left: string[] = []; let bytes = 0; let written = 0;
for (const country of countries) {
  const file = flagOf.get(country.iso2!);
  if (!file) { left.push(`${country.code}: no flag on Wikidata`); continue; }
  const terms = licence.get(file) ?? '';
  if (!/public domain|^pd|cc0/i.test(terms)) { left.push(`${country.code}: ${file} is ${terms || 'unknown'}, not public domain`); continue; }
  const target = join(OUT, `${country.code}.svg`);
  // Already here from an earlier run: kept (run with --again to download every flag anew).
  if (existsSync(target) && !process.argv.includes('--again')) {
    // --clean: clean the kept file again (after a change to cleanSvg).
    if (process.argv.includes('--clean')) await writeFile(target, cleanSvg(await readFile(target, 'utf8')) + '\n');
    bytes += (await readFile(target)).length; written++; continue;
  }
  // The file's own address on upload.wikimedia.org (its folder is the first letters of the name's MD5).
  const hash = createHash('md5').update(file).digest('hex');
  let response: Response | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    response = await fetch(`https://upload.wikimedia.org/wikipedia/commons/${hash[0]}/${hash.slice(0, 2)}/${encodeURIComponent(file)}`, { headers: { 'user-agent': AGENT } });
    if (response.status !== 429) break;
    await new Promise(done => setTimeout(done, 5000 * (attempt + 1)));
  }
  if (!response?.ok) { left.push(`${country.code}: download ${response?.status}`); continue; }
  const svg = cleanSvg(await response.text());
  if (!svg.startsWith('<svg')) { left.push(`${country.code}: not an SVG`); continue; }
  await writeFile(target, svg + '\n'); bytes += svg.length; written++;
  await new Promise(done => setTimeout(done, 700));
}
console.log(`${written} flags, ${(bytes / 1024).toFixed(0)} KB`);
if (left.length) console.log(`Left out:\n  ${left.join('\n  ')}`);
