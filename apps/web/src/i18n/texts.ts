import { useCallback } from 'react';
import data from './texts.json' with { type: 'json' };
import { currentLanguage, useLanguage, type Language } from './language.js';
import type { GameLanguage } from './game-language.js';

/**
 * Every text of the app's own screens lives in one file, `texts.json`: one entry per text, keyed `<group>.<key>`,
 * holding each language's version. English is the source and must be there; a language that has no version of a
 * text yet shows the English. The keys are typed from the JSON itself, so a misspelt group or key fails the build.
 */
type AllKeys = keyof typeof data.texts & string;
/** A group of texts: the part of the key before its first dot (`side-games`, `hosting`, …). */
export type TextGroup = AllKeys extends `${infer G}.${string}` ? G : never;
type KeysIn<G extends string, K = AllKeys> = K extends `${G}.${infer Rest}` ? Rest : never;
/** The keys of one group, without the group's name. */
export type TextKeyOf<G extends TextGroup> = KeysIn<G>;

// In the browser build the file holds English only; each other language arrives when it is chosen (tooling/split-texts.ts).
const TEXTS: Record<string, Record<string, string>> = data.texts;
/** Adds one language's texts as they arrive (key → text). */
export function addTranslations(language: string, texts: Readonly<Record<string, string>>) {
  for (const [key, text] of Object.entries(texts)) { const entry = TEXTS[key]; if (entry) entry[language] = text; }
}

/** Whether a group has a text with this key (for keys made at run time). */
export const hasText = <G extends TextGroup>(group: G, key: string): key is TextKeyOf<G> => Object.hasOwn(TEXTS, `${group}.${key}`);

const fill = (text: string, values?: Record<string, string | number>) => values ? text.replace(/\{(\w+)\}/g, (whole, name: string) => name in values ? String(values[name]) : whole) : text;
export type Translate<K extends string> = (key: K, values?: Record<string, string | number>) => string;
/** Outside React (or once): the text in the current language, with `{placeholders}` filled in. */
export function translate<G extends TextGroup>(group: G, key: TextKeyOf<G>, values?: Record<string, string | number>, language: Language | GameLanguage = currentLanguage()): string {
  const entry = TEXTS[`${group}.${key}`];
  return fill(entry?.[language] ?? entry?.en ?? `${group}.${key}`, values);
}
/** In a component: `const t = useTexts('side-games'); t('spin')`. Redraws when the language changes. */
export function useTexts<G extends TextGroup>(group: G): Translate<TextKeyOf<G>> {
  const language = useLanguage();
  return useCallback((key: TextKeyOf<G>, values?: Record<string, string | number>) => translate(group, key, values, language), [group, language]);
}
