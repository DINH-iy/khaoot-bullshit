import type { GameLanguage, GeoAsk, GeoCount, GeoScale } from '@party/contracts';
import { translate } from '../../i18n/texts.js';
import { currentLanguage } from '../../i18n/language.js';
import { counted, resultText } from '../../results/words.js';
import { formatCount, thingName } from './count.js';

// What a map result says in its title: one fact, by the same rules as every other result (page 74).

/** Who was closest, or aimed best: one, several of the same, or exactly right. `off`: how far off everyone was, best first, null without a pin. */
export function closestTitle(rows: readonly { name: string; off: number | null }[], aim: boolean): string | null {
  const played = rows.filter(row => row.off !== null); const first = played[0]; if (!first) return null;
  const count = played.filter(row => row.off === first.off).length; const [one, many] = first.off === 0 ? ['spotOn', 'spotOnMany'] as const : aim ? ['aimOne', 'aimMany'] as const : ['closest', 'closestMany'] as const;
  return count === 1 ? resultText(one, { name: first.name }) : counted(many, { count });
}

const IS = { people: 'isPeople', metres: 'isMetres', seats: 'isSeats', km2: 'isKm2', osm: 'isOsm', temperature: 'isTemperature', time: 'isTime', bikes: 'isBikes', own: 'isOwn' } as const satisfies Record<GeoAsk, string>;
/** The real number as a sentence: “390,000 people live there”. */
export function numberTitle(count: GeoCount, value: number, scale: GeoScale, language: GameLanguage): string {
  const sentence = translate('where-in-the-world', value === 1 && scale === 'log' ? 'isOwn' : IS[count.ask], { n: formatCount(value, scale, count.ask, language), thing: count.ask === 'osm' ? thingName(count, language) : '' }, language);
  return sentence.charAt(0).toLocaleUpperCase(currentLanguage()) + sentence.slice(1);
}
/** Whether a number is so near the real one that this is the thing to say about it: within a tenth, two degrees or half an hour. */
export function nearNumber(guess: number, real: number, scale: GeoScale): boolean {
  if (scale === 'degrees') return Math.abs(guess - real) <= 2;
  if (scale === 'clock') { const off = Math.abs(guess - real) % 1440; return Math.min(off, 1440 - off) <= 30; }
  return Math.abs(guess - real) <= Math.abs(real) * .1;
}
