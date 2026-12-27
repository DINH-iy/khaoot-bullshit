import type { GeoPlay, GeoPlayValue } from '@party/contracts';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { currentLanguage } from '../../i18n/language.js';
import { inWords } from '../../results/words.js';
import { geoKm } from './people.js';

// What the results of the tap and drawing games on the map say (page 74): one fact in the title, one with every player. No map: tested with words.

const t = (key: TextKeyOf<'where-in-the-world'>, values?: Record<string, string | number>) => translate('where-in-the-world', key, values);
const capital = (text: string) => text.charAt(0).toLocaleUpperCase(currentLanguage()) + text.slice(1);
/** The countries tapped, not the pins: Whose flag? and Whose shape? */
export const isCountryPlay = (play: GeoPlay) => play === 'flag' || play === 'shape';
/** What somebody did: `value` lower is better (as the server orders it), `geo` what was read. */
export interface Did { value: number | null; geo: GeoPlayValue | null }
/** Paint it: how much was right less what was painted outside it, as it scores (the server's value is what is missing from 1,000). */
const share = ({ value }: Did) => Math.max(0, Math.round((1000 - (value ?? 1000)) / 10));
/** A country that cannot be reached over land gets this from the server; a line that is only a dot, more than half the earth. */
const far = 99; const NO_LINE = 200_000;

/** Whether there is an answer to show on the map at all. */
export function answered(play: GeoPlay, { geo, value }: Did): boolean {
  if (!geo) return false;
  return isCountryPlay(play) ? Boolean(geo.country) : play === 'neighbours' ? Boolean(geo.picks?.length) : play === 'hot-cold' ? Boolean(geo.probes?.length) : play === 'border' ? (geo.line?.length ?? 0) > 1 && value !== null && value < NO_LINE : Boolean(geo.paint?.length);
}
/** Whether it was good enough to have been the best of the round with it. */
export function counts(play: GeoPlay, did: Did): boolean {
  const { geo } = did; if (!geo || !answered(play, did)) return false;
  return isCountryPlay(play) ? (geo.steps ?? far) < far : play === 'neighbours' ? (geo.right ?? 0) > 0 : play === 'hot-cold' ? Boolean(geo.found) : play === 'border' ? true : share(did) > 0;
}
/** How close somebody was, beside their name. */
export function howClose(play: GeoPlay, did: Did, total: number): string {
  const { geo, value } = did;
  if (isCountryPlay(play)) { const steps = geo?.country ? geo.steps ?? far : null; return steps === null ? t('tapNone') : steps === 0 ? t('tapRight') : steps === 1 ? t('tapNext') : steps < far ? t('tapAway', { count: steps }) : t('tapFar'); }
  if (play === 'neighbours') return t('foundOf', { found: geo?.right ?? 0, total: geo?.total ?? total });
  if (play === 'hot-cold') return geo?.found ? geo.taps === 1 ? t('tapsOne') : t('taps', { count: geo.taps ?? 0 }) : t('notFound');
  if (play === 'border') return answered(play, did) ? t('kmOff', { distance: geoKm(value!) }) : t('noLine');
  return answered(play, did) ? t('paintRight', { share: share(did) }) : t('noPaint');
}

/** The title of the shared screen. `best`: whoever shares the first place, by name (nobody: no names), and what the first of them did. */
export function tapTitle(play: GeoPlay, best: readonly string[], first: Did | null, place: string, anybody: boolean, total: number): string {
  if (isCountryPlay(play)) return anybody ? t('itIs', { name: place }) : t('nobodyTapped');
  const none = !best.length || !first; const one = best.length === 1; const who = { name: best[0] ?? '', count: inWords(best.length) };
  if (play === 'neighbours') { if (none) return t('foundNone'); const found = first.geo?.right ?? 0;
    const [single, many] = total === 1 ? ['foundOnly', 'foundOnlyMany'] as const : found >= total ? ['foundAll', 'foundAllMany'] as const : ['foundSome', 'foundSomeMany'] as const; return capital(t(one ? single : many, { ...who, found, total })); }
  if (play === 'hot-cold') { const count = first?.geo?.taps ?? 0; return none ? t('nobodyFound', { city: place }) : one ? t('foundCity', { name: who.name, city: place, count }) : capital(t('foundCityMany', { people: who.count, city: place, count })); }
  if (play === 'border') return none ? t('nobodyDrew') : capital(t(one ? 'drewBest' : 'drewBestMany', who));
  return none ? t('nobodyPainted') : capital(t(one ? 'paintedBest' : 'paintedBestMany', who));
}

/** The title over a phone's own map, and the one fact on its card. `near`: how near a line has to be to be close (tenths of a km). */
export function phoneWords(play: GeoPlay, did: Did, place: { name: string; asked: string }, total: number, near: number): { title: string; fact: string } {
  const { geo, value } = did; const played = answered(play, did); const none = t(play === 'border' ? 'noLineTitle' : play === 'paint' ? 'noPaintTitle' : 'noTapTitle'); const how = howClose(play, did, total);
  if (isCountryPlay(play)) return { title: t('itIs', { name: place.asked }), fact: !played ? none : geo!.steps === 0 ? t('knewIt') : how };
  if (play === 'neighbours') return { title: total > 0 && geo?.right === total ? t(total === 1 ? 'knewIt' : 'youFoundAll') : total === 1 ? t('hasNeighbour', { name: place.name }) : t('hasNeighbours', { name: place.name, count: total }), fact: played ? how : none };
  if (play === 'hot-cold') return { title: t(geo?.found ? 'youFound' : 'itWas', { city: place.name }), fact: !played ? none : geo!.found ? geo!.taps === 1 ? t('inTapsOne') : t('inTaps', { count: geo!.taps ?? 0 }) : how };
  if (play === 'border') return { title: t(played && value !== null && value <= near ? 'soClose' : 'theBorder'), fact: played ? how : none };
  return { title: capital(place.asked), fact: played ? how : none };
}

/** How warm every tap was, from cold to hot: blue, yellow and orange by how far it still was, against the farthest one. */
export function heatOf(kms: readonly number[]): string[] {
  const most = Math.max(1, ...kms); return kms.map(km => km > most * .8 ? '#4c9be8' : km > most * .52 ? '#f2c230' : '#f2a030');
}
