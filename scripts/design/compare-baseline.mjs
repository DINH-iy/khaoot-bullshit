// Compares two runs of tests/e2e/redesign-baseline.spec.ts (docs/design/redesign/BUILD_PLAN.md, step 0):
//   node scripts/design/compare-baseline.mjs screenshots/redesign-baseline screenshots/redesign-after
// Lists every screenshot that differs, is missing or is new. A difference is not yet a bug: open both
// pictures and check whether it is the intended redesign. Exits with 1 when anything differs.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const [before, after] = process.argv.slice(2);
if (!before || !after) { console.error('Usage: node scripts/design/compare-baseline.mjs <baseline folder> <new folder>'); process.exit(2); }

async function hashes(root) {
  const result = new Map();
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.png')) continue;
    const path = join(entry.parentPath, entry.name);
    result.set(relative(root, path), createHash('sha256').update(await readFile(path)).digest('hex'));
  }
  return result;
}
const [old, now] = await Promise.all([hashes(before), hashes(after)]);
const changed = [...old].filter(([path, hash]) => now.has(path) && now.get(path) !== hash).map(([path]) => path);
const missing = [...old.keys()].filter(path => !now.has(path));
const added = [...now.keys()].filter(path => !old.has(path));
for (const [label, list] of [['Different', changed], ['Missing in the new run', missing], ['Only in the new run', added]])
  if (list.length) console.log(`${label} (${list.length}):\n${list.sort().map(path => `  ${path}`).join('\n')}`);
console.log(`${old.size} baseline screenshots, ${old.size - changed.length - missing.length} identical.`);
process.exitCode = changed.length || missing.length || added.length ? 1 : 0;
