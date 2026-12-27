import { GEO_SCALE_RANGE, type GameLanguage, type GeoAsk, type GeoCount, type GeoScale, type OsmThing } from '@party/contracts';
import { translate } from '../../i18n/texts.js';

/**
 * Where & how many (page 44, board 31): the number's question in the viewer's language, the slider's ends for each
 * kind of number, and the number written as the boards write it (“1.2 million”, “14 °C”, “16:40”).
 */
const OSM_KEYS: Record<OsmThing, 'osmBridges' | 'osmCafes' | 'osmPlaygrounds' | 'osmTrafficSignals' | 'osmBikeParking' | 'osmDrinkingWater'> = {
  bridges: 'osmBridges', cafes: 'osmCafes', playgrounds: 'osmPlaygrounds', 'traffic-signals': 'osmTrafficSignals', 'bike-parking': 'osmBikeParking', 'drinking-water': 'osmDrinkingWater',
};
const ASK_KEYS: Record<Exclude<GeoAsk, 'own'>, 'askPeople' | 'askMetres' | 'askSeats' | 'askKm2' | 'askOsm' | 'askTemperature' | 'askTime' | 'askBikes'> = {
  people: 'askPeople', metres: 'askMetres', seats: 'askSeats', km2: 'askKm2', osm: 'askOsm', temperature: 'askTemperature', time: 'askTime', bikes: 'askBikes',
};

/** What is counted from the map (“bridges”). */
export const thingName = (count: Pick<GeoCount, 'osm'>, language?: GameLanguage) => translate('where-in-the-world', OSM_KEYS[count.osm ?? 'cafes'], {}, language);

/** The number's question: the author's own, or the one of its kind about the place (“How many people live in Kyoto?”). */
export function countQuestion(count: GeoCount, own: string | undefined, name: string, language?: GameLanguage): string {
  if (count.ask === 'own') return own || translate('where-in-the-world', 'askOwnFallback', {}, language);
  return translate('where-in-the-world', ASK_KEYS[count.ask], { name, thing: thingName(count, language) }, language);
}

/** The slider's ends: sizes on a ×10 scale fitted to the kind of number; degrees and the clock as they are. */
export function countRange(ask: GeoAsk, scale: GeoScale): { min: number; max: number } {
  if (scale !== 'log') return GEO_SCALE_RANGE[scale];
  const ends: Partial<Record<GeoAsk, [number, number]>> = { people: [1e3, 1e9], metres: [1, 1e4], seats: [100, 1e6], km2: [1, 1e8], osm: [1, 1e5], bikes: [1, 1e4] };
  const [min, max] = ends[ask] ?? [1, 1e9];
  return { min, max };
}

/** A size rounded to what a slider can mean: two figures (1,200,000), one when the step is ×10 and the number is big. */
export function roundSize(value: number, step: 2 | 10): number {
  if (value < 10) return Math.max(1, Math.round(value));
  const figures = step === 10 ? 2 : 3;
  const power = 10 ** (Math.floor(Math.log10(value)) - figures + 1);
  return Math.round(value / power) * power;
}

/** The number as the boards write it, in the viewer's language. */
export function formatCount(value: number, scale: GeoScale, ask: GeoAsk, language?: GameLanguage): string {
  const locale = language ?? 'en';
  if (scale === 'degrees') return translate('where-in-the-world', 'numDegrees', { n: Math.round(value) }, language);
  if (scale === 'clock') { const minutes = ((Math.round(value) % 1440) + 1440) % 1440; return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`; }
  const short = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: n < 10 ? 2 : 1 });
  const text = value >= 1e9 ? translate('where-in-the-world', 'numBillion', { n: short(value / 1e9) }, language)
    : value >= 1e6 ? translate('where-in-the-world', 'numMillion', { n: short(value / 1e6) }, language)
      : Math.round(value).toLocaleString(locale);
  return ask === 'metres' ? translate('where-in-the-world', 'numMetres', { n: text }, language) : ask === 'km2' ? translate('where-in-the-world', 'numKm2', { n: text }, language) : text;
}

/** A tick's short label on the slider: 10k, 1M, 100M. */
export function shortCount(value: number): string {
  return value >= 1e9 ? `${value / 1e9}B` : value >= 1e6 ? `${value / 1e6}M` : value >= 1e3 ? `${value / 1e3}k` : String(value);
}
