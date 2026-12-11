import { useSyncExternalStore } from 'react';
import data from './texts.json' with { type: 'json' };

/**
 * The language of the app's own screens: the host menu, the host's room controls, the editor and the admin pages.
 * Chosen per browser, starting from the browser's own language. Rooms use this choice for built-in text
 * and any translations the game's author supplies.
 * The list, with each language's own name, is `languages` in texts.json: adding a language there adds it here.
 */
export const LANGUAGES: Readonly<Record<keyof typeof data.languages, string>> = data.languages;
export type Language = keyof typeof LANGUAGES;
export const isLanguage = (value: unknown): value is Language => typeof value === 'string' && Object.hasOwn(LANGUAGES, value);
const KEY = 'party_ui_language';

function fromBrowser(): Language {
  const wanted = typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  for (const tag of wanted) { const base = tag?.toLowerCase().split('-')[0]; if (isLanguage(base)) return base; }
  return 'en';
}
function read(): Language {
  try { const saved = localStorage.getItem(KEY); if (isLanguage(saved)) return saved; } catch { /* storage off: the browser's language */ }
  return fromBrowser();
}
let current: Language = typeof window === 'undefined' ? 'en' : read();
const listeners = new Set<() => void>();
const apply = () => { if (typeof document !== 'undefined') document.documentElement.lang = current; };
apply();

export const currentLanguage = () => current;
// Fetches a language's texts before it shows (the browser build splits them per language, i18n/load-language.ts).
let load: (language: Language) => Promise<void> = async () => {};
export const setLanguageLoader = (loader: typeof load) => { load = loader; };
/** Resolves once the starting language's texts are in: the app waits for it before its first screen. */
export const languageReady = () => load(current);
/** Switches every open screen of this browser tab at once (once its texts are in), and remembers the choice in this browser. */
export async function chooseLanguage(language: Language) {
  await load(language);
  current = language; apply();
  try { localStorage.setItem(KEY, language); } catch { /* still switched for this visit */ }
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
/** The current language; the component redraws when it changes. */
export const useLanguage = () => useSyncExternalStore(subscribe, currentLanguage, () => 'en' as Language);
