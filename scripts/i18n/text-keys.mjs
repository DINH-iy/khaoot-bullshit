// Writes apps/web/src/i18n/text-keys.ts: every text group of texts.json with its keys, as a plain type. TypeScript
// reads the keys from this list instead of working them out of the 1 MB JSON on every lookup (that took most of the
// web build's type check). `--check` fails when the list is behind texts.json (npm test runs it).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../apps/web/src/i18n/', import.meta.url);
const target = fileURLToPath(new URL('text-keys.ts', root));
const { texts } = JSON.parse(readFileSync(new URL('texts.json', root), 'utf8'));
const groups = new Map();
for (const full of Object.keys(texts)) {
  const dot = full.indexOf('.');
  const group = full.slice(0, dot); const key = full.slice(dot + 1);
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group).push(key);
}
const quote = value => JSON.stringify(value);
const body = [...groups].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  .map(([group, keys]) => `  ${quote(group)}:\n${[...keys].sort().map(key => `    | ${quote(key)}`).join('\n')};`).join('\n');
const text = `// Made by scripts/i18n/text-keys.mjs from texts.json (npm run texts:keys); do not edit by hand.\nexport interface TextKeys {\n${body}\n}\n`;
let current = ''; try { current = readFileSync(target, 'utf8'); } catch { /* not made yet */ }
if (process.argv.includes('--check')) {
  if (current !== text) { console.error('apps/web/src/i18n/text-keys.ts is behind texts.json: run npm run texts:keys'); process.exit(1); }
} else if (current !== text) writeFileSync(target, text);
