import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { TEXT_DEFAULTS } from '@party/contracts';
import { translate, hasText } from '../../src/i18n/texts.js';
import data from '../../src/i18n/texts.json' with { type: 'json' };
import { LANGUAGES } from '../../src/i18n/language.js';
import { KNOWN_UNUSED } from './known-unused.js';

// The one file with every text of the app's own screens (apps/web/src/i18n/texts.json), read as the app reads it.
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const file = JSON.parse(readFileSync(path.join(root, 'apps/web/src/i18n/texts.json'), 'utf8')) as { languages: Record<string, string>; texts: Record<string, Record<string, string>> };
const entries = Object.entries(file.texts);
const languages = Object.keys(file.languages);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(',');
const split = (full: string) => { const dot = full.indexOf('.'); return { group: full.slice(0, dot), key: full.slice(dot + 1) }; };

/** Every string the code could pass as a key: string literals, plus the fixed start and end of template literals. */
function sourceStrings() {
  const exact = new Set<string>(); const patterns: [string, string][] = [];
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [path.join(dir, entry.name)] : []);
  // Keys can also be ids that live in the contracts (sound names, pool colours, event codes).
  for (const name of [...walk(path.join(root, 'apps/web/src')), ...walk(path.join(root, 'packages/contracts/src'))]) {
    const source = ts.createSourceFile(name, readFileSync(name, 'utf8'), ts.ScriptTarget.Latest, false, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node) => {
      if (ts.isStringLiteralLike(node)) exact.add(node.text);
      else if (ts.isTemplateExpression(node)) patterns.push([node.head.text, node.templateSpans.at(-1)!.literal.text]);
      else if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name)) exact.add(node.name.text);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { exact, patterns: patterns.filter(([start, end]) => start.length + end.length > 0) };
}

describe('the app’s own texts (texts.json)', () => {
  it('lists the app’s languages once, with English, and uses no other language codes', () => {
    expect(Object.keys(LANGUAGES)).toEqual(languages);
    expect(languages).toContain('en');
    const unknown = entries.flatMap(([key, text]) => Object.keys(text).filter(language => !languages.includes(language)).map(language => `${key} has ${language}`));
    expect(unknown).toEqual([]);
  });
  it('has every text in English, with keys written <group>.<key> and sorted', () => {
    expect(entries.length).toBeGreaterThan(1000);
    expect(entries.filter(([key, text]) => !text.en?.trim() || !/^[\w-]+\.\S+$/.test(key)).map(([key]) => key)).toEqual([]);
    const keys = entries.map(([key]) => key);
    expect(keys, 'keep texts.json sorted by key').toEqual([...keys].sort((a, b) => a < b ? -1 : a > b ? 1 : 0));
  });
  // English alone needs some placeholders: “1st” gets its ending from {ordinal}, other languages write “1e”, “1.”.
  const ENGLISH_ONLY: Record<string, string[]> = { 'scene-place-awards.place': ['ordinal'] };
  it('keeps the same {placeholders} in every language, and no empty translations', () => {
    const expected = (key: string, language: string, english: string) => language === 'en' ? placeholders(english) : placeholders(english).split(',').filter(name => !ENGLISH_ONLY[key]?.includes(name)).join(',');
    const problems = entries.flatMap(([key, text]) => Object.entries(text).flatMap(([language, value]) =>
      !value.trim() ? [`${key} is empty in ${language}`] : placeholders(value) !== expected(key, language, text.en!) ? [`${key} in ${language} has {${placeholders(value)}} instead of {${expected(key, language, text.en!)}}`] : []));
    expect(problems).toEqual([]);
  });
  it('uses every text somewhere in the code', () => {
    const { exact, patterns } = sourceStrings();
    const used = (key: string) => exact.has(key) || patterns.some(([start, end]) => key.length > start.length + end.length && key.startsWith(start) && key.endsWith(end));
    const unused = entries.map(([full]) => full).filter(full => !used(split(full).key));
    expect(unused.filter(full => !KNOWN_UNUSED.has(full)), 'texts nothing uses: remove them from texts.json').toEqual([]);
    expect([...KNOWN_UNUSED].filter(full => !unused.includes(full)), 'used again or removed: take them off known-unused.ts').toEqual([]);
  });
  it('keeps the game’s standard texts in English exactly as the contracts have them', () => {
    const different = Object.entries(TEXT_DEFAULTS).filter(([key]) => !key.startsWith('minigame.how.')).filter(([key, english]) => file.texts[`game-texts.${key}`]?.en !== english).map(([key]) => key);
    expect(different).toEqual([]);
  });
  it('falls back to English, fills in placeholders and leaves names it was not given for rich text', () => {
    expect(translate('hosting', 'playerMany', { count: 3 }, 'nl')).toBe('3 spelers');
    expect(translate('hosting', 'step1', {}, 'de')).toContain('{copy}');
    // A language without its own version of a text shows the English.
    const loaded = (data.texts as Record<string, Record<string, string>>)['hosting.playerMany']!; const dutch = loaded.nl!;
    try { delete loaded.nl; expect(translate('hosting', 'playerMany', { count: 3 }, 'nl')).toBe('3 players'); } finally { loaded.nl = dutch; }
    expect(hasText('editor-look', 's.party')).toBe(true);
    expect(hasText('editor-look', 's.nothing-like-this')).toBe(false);
  });
});
