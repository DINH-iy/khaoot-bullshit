import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

/**
 * Splits src/i18n/texts.json per language for the browser, so a phone downloads English (the fallback) and only the
 * language it shows. The file itself stays the one place texts are edited.
 * - `texts.json` as the app imports it holds the languages and every text's English;
 * - `virtual:texts/<language>` holds that language's texts that differ from the English (a copy of the English
 *   would show the same words), loaded through `virtual:texts-loaders` when the language is chosen.
 * Tests and Node read the whole file (this plugin is only in vite.config.ts).
 */
const FILE = fileURLToPath(new URL('../src/i18n/texts.json', import.meta.url));
const LOADERS = 'virtual:texts-loaders';
const LANGUAGE = 'virtual:texts/';
type TextsFile = { languages: Record<string, string>; texts: Record<string, Record<string, string>> };

export function splitTexts(): Plugin {
  return {
    name: 'party-split-texts',
    enforce: 'pre',
    resolveId(id) {
      return id === LOADERS || id.startsWith(LANGUAGE) ? `\0${id}` : null;
    },
    async load(id) {
      const path = id.split('?')[0];
      const isFile = path === FILE;
      if (!isFile && !id.startsWith(`\0${LOADERS}`) && !id.startsWith(`\0${LANGUAGE}`)) return null;
      this.addWatchFile(FILE);
      const file = JSON.parse(await readFile(FILE, 'utf8')) as TextsFile;
      if (isFile) {
        const english = Object.fromEntries(Object.entries(file.texts).map(([key, text]) => [key, { en: text.en }]));
        return JSON.stringify({ languages: file.languages, texts: english });
      }
      if (id === `\0${LOADERS}`) {
        const others = Object.keys(file.languages).filter(language => language !== 'en');
        return `export default {${others.map(language => `${JSON.stringify(language)}: () => import(${JSON.stringify(LANGUAGE + language)})`).join(', ')}};`;
      }
      const language = id.slice(`\0${LANGUAGE}`.length);
      if (!Object.hasOwn(file.languages, language)) this.error(`texts.json has no language "${language}"`);
      const own = Object.fromEntries(Object.entries(file.texts).flatMap(([key, text]) => text[language] !== undefined && text[language] !== text.en ? [[key, text[language]]] : []));
      return `export default ${JSON.stringify(own)};`;
    },
  };
}
