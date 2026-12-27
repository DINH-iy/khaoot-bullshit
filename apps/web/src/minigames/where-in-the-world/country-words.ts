import type { GameLanguage } from '@party/contracts';
import { countryName } from './play-frame.js';

// The article of a country in a sentence: “It’s the Netherlands!”. Only the names that need one; Romanian has it in the name itself.
type Article = readonly [string, RegExp];
const ARTICLES: Partial<Record<GameLanguage, readonly Article[]>> = {
  en: [['the', /^(United |Netherlands|Philippines|Maldives|Seychelles|Comoros|Federated )|(Republic|Islands)$|Republic of the/]],
  nl: [['het', /^Verenigd Koninkrijk|^Vaticaan/], ['de', /^(Verenigde |Filipijnen|Malediven|Seychellen|Comoren|Bahama|Faeröer)|(Republiek|eilanden|Marianen)$/]],
  de: [['das', /^Vereinigtes Königreich/], ['der', /^(Iran|Irak|Jemen|Libanon|Sudan|Südsudan|Tschad|Senegal|Niger|Vatikan)$/], ['die', /^(Vereinigten? |Niederlande|Philippinen|Malediven|Seychellen|Komoren|Bahamas|Färöer|Salomonen|Türkei|Schweiz|Slowakei|Mongolei|Ukraine|Elfenbeinküste|Föderierte)|(Republik|inseln|Republik Kongo)$/]],
};
/** A country as it stands in the middle of a sentence. */
export function countryInSentence(code: string, language: GameLanguage): string {
  const name = countryName(code, language); if (language === 'en' && name.startsWith('The ')) return `the ${name.slice(4)}`;
  const article = ARTICLES[language]?.find(([, names]) => names.test(name))?.[0]; if (!article) return name;
  // German: “die Vereinigten Staaten”, “das Vereinigte Königreich”, “die Demokratische Republik”.
  const after = language === 'de' ? name.replace(/^Vereinigtes /, 'Vereinigte ').replace(/^Vereinigte (Staaten|Arabische)/, 'Vereinigten $1').replace('Vereinigten Arabische ', 'Vereinigten Arabischen ').replace(/^Föderierte /, 'Föderierten ') : name;
  return `${article} ${after}`;
}
