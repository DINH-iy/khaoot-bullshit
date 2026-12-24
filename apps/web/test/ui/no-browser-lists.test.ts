import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * No list in the app is the browser's own (page 55): every choice goes through ui/dropdown.tsx, so it looks the same
 * everywhere, follows the game's style on phones and opens as a sheet on a phone. A new `<select>` fails here.
 */
const SRC = join(dirname(fileURLToPath(import.meta.url)), '../../src');
const files: string[] = [];
(function walk(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path); else if (/\.tsx?$/.test(entry.name)) files.push(path);
  }
})(SRC);

describe('lists to choose from', () => {
  it('never use the browser’s own list', () => {
    const found = files.flatMap(file => readFileSync(file, 'utf8').split('\n').flatMap((line, index) =>
      /<select\b/.test(line) ? [`${relative(SRC, file)}:${index + 1}`] : []));
    expect(found).toEqual([]);
  });
});
