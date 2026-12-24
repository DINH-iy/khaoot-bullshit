// Downloads the flags for Whose flag? (page 44) once; the result is committed.
//
//   npm run geo:flags
//
// For every country and territory of our map with an ISO code, Wikidata (CC0) says which file on Wikimedia Commons is
// its flag (P41); that SVG is downloaded and cleaned: its title, description, metadata, comments, scripts, event
// handlers, editor data and outside links are taken out, so a flag says nothing but itself (no “Flag of France” in the
// file). Most national flags on Commons are public domain; the script keeps only files Commons marks as such (or
// CC0), and prints the others it left out. Written to apps/server/data/flags/<code>.svg.
//
// Then one small picture with all flags for the editor's Area list (page 55): 48 × 32 each (24 × 16 on screen), 16 to a
// row, as WebP, drawn by the test browser (Playwright). Its order is in flag-sprite.json. It is only ever loaded by the
// editor and the host, never by a player's phone or the shared screen: in Whose flag? it would help them.
//   npm run geo:flags -- --sprite   (only the picture, from the flags already here)
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { COUNTRY_DATA } from '../../packages/contracts/src/geo/countries-data.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = join(ROOT, 'apps/server/data/flags');
const SPRITE = join(ROOT, 'apps/web/src/minigames/where-in-the-world');
const AGENT = 'party-game-builder-flags/1.0 (self-hosted party game)';
const SPARQL = 'https://query.wikidata.org/sparql';

/** Every flag here in one WebP, 16 to a row, in the order of our country data; the order goes into flag-sprite.json. */
async function buildSprite() {
  const { chromium } = await import('@playwright/test');
  const codes = COUNTRY_DATA.map(country => country.code).filter(code => existsSync(join(OUT, `${code}.svg`)));
  const svgs = await Promise.all(codes.map(async code => `data:image/svg+xml;base64,${Buffer.from(await readFile(join(OUT, `${code}.svg`))).toString('base64')}`));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const webp = await page.evaluate(async (sources: string[]) => {
      const W = 48, H = 32, PER_ROW = 16; const canvas = document.createElement('canvas');
      canvas.width = W * PER_ROW; canvas.height = H * Math.ceil(sources.length / PER_ROW); const ctx = canvas.getContext('2d')!;
      for (const [index, src] of sources.entries()) {
        const image = new Image(); image.src = src; await image.decode();
        const x = (index % PER_ROW) * W, y = Math.floor(index / PER_ROW) * H; const ratio = image.naturalWidth / image.naturalHeight;
        // A flag fills its box (cut at the sides when it is longer); one taller than wide (Nepal) fits inside it.
        const scale = ratio < 1 ? H / image.naturalHeight : Math.max(W / image.naturalWidth, H / image.naturalHeight);
        const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip(); ctx.drawImage(image, x + (W - w) / 2, y + (H - h) / 2, w, h); ctx.restore();
      }
      return canvas.toDataURL('image/webp', .82);
    }, svgs);
    const bytes = Buffer.from(webp.split(',')[1]!, 'base64');
    await writeFile(join(SPRITE, 'flag-sprite.webp'), bytes);
    await writeFile(join(SPRITE, 'flag-sprite.json'), JSON.stringify({ perRow: 16, codes }) + '\n');
    console.log(`Flag picture: ${codes.length} flags, ${(bytes.length / 1024).toFixed(0)} kB`);
  } finally { await browser.close(); }
}
if (process.argv.includes('--sprite')) { await buildSprite(); process.exit(0); }

async function sparql(query: string): Promise<Record<string, { value: string }>[]> {
  const response = await fetch(SPARQL, { method: 'POST', headers: { 'user-agent': AGENT, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query }) });
  if (!response.ok) throw new Error(`Wikidata: ${response.status}`);
  return ((await response.json()) as { results: { bindings: Record<string, { value: string }>[] } }).results.bindings;
}

/**
 * The file's licence on Commons (its short name, e.g. “Public domain”, “CC0”, “CC BY-SA 4.0”) and its real address.
 * Commons follows a renamed file (North Korea's flag moved in 2026), so the address comes from Commons, not from the name.
 */
async function licences(files: string[]): Promise<Map<string, { terms: string; url: string | null }>> {
  const found = new Map<string, { terms: string; url: string | null }>();
  for (let start = 0; start < files.length; start += 40) {
    const titles = files.slice(start, start + 40).map(file => `File:${file}`).join('|');
    const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&redirects=1&prop=imageinfo&iiprop=url|extmetadata&iiextmetadatafilter=LicenseShortName&titles=${encodeURIComponent(titles)}`;
    let response = await fetch(url, { headers: { 'user-agent': AGENT } });
    // Too many requests: wait and ask again, a little longer each time.
    for (let attempt = 1; response.status === 429 && attempt < 6; attempt++) { await new Promise(done => setTimeout(done, 5000 * attempt)); response = await fetch(url, { headers: { 'user-agent': AGENT } }); }
    if (!response.ok) throw new Error(`Commons: ${response.status}`);
    const body = await response.json() as { query: { normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[];
      pages: Record<string, { title: string; imageinfo?: { url?: string; extmetadata?: { LicenseShortName?: { value: string } } }[] }> } };
    const key = (title: string) => title.replace(/^File:/, '').replace(/ /g, '_');
    const byTitle = new Map(Object.values(body.query.pages).map(page => [page.title, { terms: page.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value ?? '', url: page.imageinfo?.[0]?.url?.split('?')[0] ?? null }]));
    // What was asked → what Commons calls it now (normalised spelling, then a rename).
    const normal = new Map((body.query.normalized ?? []).map(step => [step.from, step.to])); const moved = new Map((body.query.redirects ?? []).map(step => [step.from, step.to]));
    for (const file of files.slice(start, start + 40)) {
      const asked = `File:${file.replace(/_/g, ' ')}`; const spelled = normal.get(`File:${file}`) ?? normal.get(asked) ?? asked; const now = moved.get(spelled) ?? spelled;
      const page = byTitle.get(now); if (page) found.set(key(file), page);
    }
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
  const terms = licence.get(file)?.terms ?? '';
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
    response = await fetch(licence.get(file)?.url ?? `https://upload.wikimedia.org/wikipedia/commons/${hash[0]}/${hash.slice(0, 2)}/${encodeURIComponent(file)}`, { headers: { 'user-agent': AGENT } });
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
await buildSprite();
