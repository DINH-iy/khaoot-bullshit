import loaders from 'virtual:texts-loaders';
import { addTranslations } from './texts.js';
import type { Language } from './language.js';

// Each language's texts come as their own file in the browser build (tooling/split-texts.ts), fetched once.
const loading = new Map<string, Promise<void>>();
export function loadLanguage(language: Language): Promise<void> {
  const fetchTexts = loaders[language];
  if (!fetchTexts) return Promise.resolve();
  let pending = loading.get(language);
  if (!pending) {
    // Offline or a failed fetch: the language still switches and shows English; the next choice tries again.
    pending = fetchTexts().then(module => addTranslations(language, module.default), () => { loading.delete(language); });
    loading.set(language, pending);
  }
  return pending;
}
