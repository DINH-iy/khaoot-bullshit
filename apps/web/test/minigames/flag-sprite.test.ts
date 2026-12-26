import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The flag picture of the Places window (page 55) would help players in Whose flag?, so only the editor and the host may
 * load it: every file that reaches flags.ts through plain imports must be editor code, and main.tsx may only reach the
 * editor through a lazy import(). A player's phone and the shared screen never import an editor file.
 */
const SRC = join(dirname(fileURLToPath(import.meta.url)), '../../src');
const FLAGS = 'minigames/where-in-the-world/flags.ts';
const files: string[] = [];
/** A file's path under src, with / on Windows too. */
const inSrc = (file: string) => relative(SRC, file).split(sep).join('/');
(function walk(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path); else if (/\.tsx?$/.test(entry.name)) files.push(path);
  }
})(SRC);

/** The files one file imports statically (not through a lazy import()). */
function imports(file: string) {
  const text = readFileSync(file, 'utf8'); const found: string[] = [];
  for (const match of text.matchAll(/(?:^|\n)\s*(?:import|export)(?:[^'"`;]*?from)?\s*['"](\.[^'"]+)['"]/g)) {
    const base = join(dirname(file), match[1]!).replace(/\.js$/, '');
    const hit = ['.ts', '.tsx', ''].map(ext => base + ext).find(path => existsSync(path) && statSync(path).isFile());
    if (hit) found.push(hit);
  }
  return found;
}
const graph = new Map(files.map(file => [file, imports(file)]));
const memo = new Map<string, boolean>();
function reaches(file: string, target: string): boolean {
  if (file === target) return true;
  if (memo.has(file)) return memo.get(file)!;
  memo.set(file, false);
  const result = (graph.get(file) ?? []).some(next => reaches(next, target));
  memo.set(file, result); return result;
}

// (ui/gallery: the pages for checking the design, loaded only when opened.)
const editorFile = (path: string) => path.startsWith('editor/') || path.startsWith('ui/gallery/') || /^minigames\/[^/]+\/(editor-[^/]+|place-picks\.tsx|flags\.ts)$/.test(path);

describe('the flag picture of the Places window', () => {
  it('is only reached from editor files', () => {
    const target = join(SRC, FLAGS);
    const reaching = files.filter(file => reaches(file, target)).map(inSrc);
    expect(reaching).toContain('minigames/where-in-the-world/place-picks.tsx');
    expect(reaching.filter(path => !editorFile(path))).toEqual([]);
  });

  it('only flags.ts names the picture itself', () => {
    const naming = files.filter(file => /flag-sprite\.(webp|json)/.test(readFileSync(file, 'utf8'))).map(inSrc);
    expect(naming).toEqual([FLAGS]);
  });
});
