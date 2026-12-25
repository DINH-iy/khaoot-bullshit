import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  COUNTRIES, borderOff, borderPair, borderPartners, borderShare, COMPASS_HALVE_KM, countryAtPoint, countryInfo, countryShare, countrySteps, decodeCountries, GEO_PROBES_MAX, GEO_SHARES, geoNumberShare, geoRule, geoScaleOf,
  GeoPlayValueSchema, hotShare, isCountryPlay, measurePin, paintShare, paintShares, tapsToFind, type BorderPair, type CountryTopology, type GeoAnswer, type GeoPlayValue,
  type GeoRound, type GeoSettings, type MinigameScoring, type PackPlace,
} from '@party/contracts';
import topology from '@party/contracts/data/countries.topo.json' with { type: 'json' };
import { requireGame } from '../../game/errors.js';
import { closenessPoints } from '../shared/closeness.js';
import { CLOCK_SLACK_MS } from '../shared/fairness.js';
import { findPackPlace } from '../../geo/packs.js';

/**
 * The other map games on the server (page 44; the rules are contracts' modes.ts): what a run keeps secret (its country,
 * its real number), how a phone's answer is read, and the points. Every answer is read again from what the phone sent,
 * so a phone can claim nothing it did not do.
 */
const DATA = fileURLToPath(new URL('../../../data/', import.meta.url));
const hi = (topology as unknown as { hi: CountryTopology }).hi;
const shapes = decodeCountries(hi);

// Draw the border: worked out from the shapes when first asked, then kept (a few hundred pairs at most).
const pairs = new Map<string, BorderPair | null>(); const partners = new Map<string, string[]>();
function pairOf(a: string, b: string): BorderPair | null {
  const key = `${a}:${b}`; let pair = pairs.get(key); if (pair === undefined) { pair = borderPair(hi, a, b); pairs.set(key, pair); } return pair;
}
/** The neighbours whose border with this country can be drawn, the longest first. */
export function bordersOf(code: string): string[] { let list = partners.get(code); if (!list) { list = borderPartners(hi, code); partners.set(code, list); } return list; }
/**
 * Works the borders out ahead, a country at a time with room for the rooms in between: all at once, at the first Draw
 * the border of a night, it kept a small server busy for seconds and nobody's screen moved.
 */
export async function prepareBorders(): Promise<void> {
  for (const country of COUNTRIES) { bordersOf(country.code); await new Promise(resolve => { setTimeout(resolve, 5).unref(); }); }
}
/** The neighbour a place's border is drawn with: the one asked for when they share a border, else the one with the longest. */
export const borderWith = (code: string, wanted?: string): string | null => wanted && pairOf(code, wanted) ? wanted : bordersOf(code)[0] ?? null;

/** The country a place is about (flag, shape, neighbours): the pack's country, or the one under the answer's point. */
export function roundCountry(round: Pick<GeoRound, 'country' | 'packId'> | undefined, answer: GeoAnswer): string | null {
  if (round?.packId?.startsWith('cc')) return round.packId.slice(2);
  if (round?.country && answer.kind === 'country') return round.country;
  return countryAtPoint(shapes, answer.at) ?? round?.country ?? null;
}

// OpenStreetMap counts (scripts/geo/build-counts.ts), by pack place.
let osm: Record<string, Record<string, number>> | null = null;
const osmCounts = () => osm ??= existsSync(`${DATA}place-packs/osm-counts.json`) ? JSON.parse(readFileSync(`${DATA}place-packs/osm-counts.json`, 'utf8')) as Record<string, Record<string, number>> : {};

/** Where & how many: the place's real number and where it comes from, or null when this place has none. */
export function placeNumber(settings: GeoSettings, round: GeoRound | undefined, packId: string | undefined, live: { value: number; source: string } | undefined): { value: number; source: string } | null {
  const ask = settings.count?.ask; if (!ask) return null;
  if (round?.number && (ask === 'own' || !packId)) return { value: round.number.value, source: round.number.source ?? '' };
  if (ask === 'temperature' || ask === 'time' || ask === 'bikes') return live ?? null;
  const place: PackPlace | undefined = packId ? findPackPlace(packId) : undefined;
  if (ask === 'osm') { const value = packId && settings.count?.osm ? osmCounts()[packId]?.[settings.count.osm] : undefined; return value === undefined ? null : { value, source: 'OpenStreetMap' }; }
  const fact = ask === 'people' ? place?.people : ask === 'metres' ? place?.metres : ask === 'seats' ? place?.seats : ask === 'km2' ? place?.km2 : undefined;
  if (fact === undefined) return null;
  return { value: fact, source: packId?.startsWith('gn') ? 'GeoNames' : 'Wikidata' };
}

/**
 * A phone's answer in one of the other games, read on the server. `secret`: the run's country (flag, shape,
 * neighbours) and its play time. Returns the result to keep: `value` (lower is better, for the order) and what was read.
 */
export function judgePlay(settings: GeoSettings, raw: unknown, at: number, started: number): { value: number; geo: GeoPlayValue } {
  const play = settings.play ?? 'pin';
  const parsed = GeoPlayValueSchema.safeParse(raw ?? {}); requireGame(parsed.success, 'INVALID_SUBMISSION');
  const sent = parsed.data;
  if (isCountryPlay(play)) requireGame(settings.secret?.code, 'INVALID_STATE');
  const code = settings.secret?.code ?? '';
  if (play === 'flag' || play === 'shape') {
    const country = sent.country ?? null;
    const steps = country ? countrySteps(country, code) : null;
    return { value: steps ?? 99, geo: { country, steps: steps ?? 99 } };
  }
  if (play === 'border') {
    // How far off the line is, in tenths of a km; none drawn: as far as it gets.
    const pair = settings.secret?.with ? pairOf(code, settings.secret.with) : null; requireGame(pair, 'INVALID_STATE');
    const off = borderOff(pair, sent.line ?? []);
    return { value: off === null ? NO_LINE : Math.min(NO_LINE - 1, Math.round(off * 10)), geo: { line: sent.line ?? [] } };
  }
  if (play === 'neighbours') {
    // In the order tapped; each country once; the asked country itself is a wrong tap (free, it would show where to tap around). A tap counts while the round's time, less two seconds for every wrong tap
    // before it, has not run out; and no tap can be later than the phone could have sent it.
    const right = new Set(countryInfo(code)?.neighbours ?? []); const wrongMs = geoRule(settings.rules, 'wrongMs');
    const playMs = settings.secret?.playMs ?? Infinity; const elapsed = at - started + CLOCK_SLACK_MS;
    const picks: { code: string; ms: number }[] = []; let wrong = 0; let found = 0; let last = -1;
    for (const pick of sent.picks ?? []) {
      requireGame(pick.ms >= last && pick.ms <= elapsed, 'INVALID_SUBMISSION'); last = pick.ms;
      if (picks.some(earlier => earlier.code === pick.code)) continue;
      if (pick.ms + wrong * wrongMs > playMs + CLOCK_SLACK_MS) break;
      picks.push(pick); if (right.has(pick.code)) found++; else wrong++;
    }
    return { value: right.size - found, geo: { picks, right: found, wrong, total: right.size, ...(sent.done ? { done: true as const } : {}) } };
  }
  if (play === 'hot-cold') {
    const probes = (sent.probes ?? []).slice(0, GEO_PROBES_MAX);
    const taps = tapsToFind(probes, settings.answer.at, geoRule(settings.rules, 'within'), (probe) => measurePin(settings.answer, probe).km);
    return { value: taps ?? 99, geo: { probes, ...(taps === null ? { found: false } : { taps, found: true }) } };
  }
  if (play === 'paint') {
    const answer = settings.answer; requireGame(answer.kind !== 'spot', 'INVALID_STATE');
    const dots = sent.paint ?? [];
    const shares = paintShares(answer.outline, dots);
    const share = Math.round(shares.share * 1000); const outside = Math.round(Math.min(1, shares.outside) * 1000);
    return { value: 1000 - Math.round(paintShare(share / 1000, outside / 1000, geoRule(settings.rules, 'outside')) * 1000), geo: { paint: dots, share, outside } };
  }
  // A pin (or Which way?'s arrow tip) with Where & how many's number.
  return { value: 0, geo: sent.number === undefined ? {} : { number: sent.number } };
}

/** Draw the border: the result of a player who drew no line (half the way round the world, in tenths of a km). */
const NO_LINE = 200_160;

/** Whole points of a share of the top points (thousandths), as every game pays them. */
const shareOf = (full: bigint, share: number) => BigInt(Math.round(Number(full) / 1000 * Math.max(0, share))) * 1000n;

/**
 * The points of a result in one of the other games, or null for a plain pin (its closeness scoring pays it). `scoring`:
 * the scene's (its top points, already split over the places).
 */
export function playPoints(settings: GeoSettings, scoring: MinigameScoring | null | undefined, result: { value: number; geo?: GeoPlayValue | undefined }): bigint | null {
  const play = settings.play ?? 'pin'; const full = BigInt(scoring?.pointsMilli ?? '1000000'); const geo = result.geo ?? {};
  if (play === 'flag' || play === 'shape') return shareOf(full, countryShare(geo.steps === undefined || geo.steps >= 99 ? null : geo.steps, geoRule(settings.rules, 'near')));
  if (play === 'border') { const pair = settings.secret?.code && settings.secret.with ? pairOf(settings.secret.code, settings.secret.with) : null; return pair && result.value < NO_LINE ? shareOf(full, borderShare(result.value / 10, pair.km)) : 0n; }
  if (play === 'neighbours') return shareOf(full, (geo.right ?? 0) * geoRule(settings.rules, 'each') / 1000);
  if (play === 'hot-cold') return shareOf(full, hotShare(geo.found ? geo.taps ?? null : null));
  if (play === 'paint') return shareOf(full, paintShare((geo.share ?? 0) / 1000, (geo.outside ?? 0) / 1000, geoRule(settings.rules, 'outside')));
  if (!settings.count) return null;
  // Where & how many: the map's points, plus the number's (halving each time it is 2× off), worth its share of the map's.
  const map = scoring ? closenessPoints('where-in-the-world', scoring, result.value) : 0n;
  const real = settings.secret?.number;
  const number = real === undefined || geo.number === undefined ? 0n
    : shareOf(full, GEO_SHARES[settings.count.share ?? 'half'] * geoNumberShare(geo.number, real, geoScaleOf(settings.count.ask)));
  return map + number;
}

/** A game ranked by its points (not by its result alone): every one of the other games but the arrow. */
export const ranksByPoints = (settings: GeoSettings) => { const play = settings.play ?? 'pin'; return play !== 'compass' && (play !== 'pin' || Boolean(settings.count)); };
/** Which way?'s standard “halve every”, 500 km. */
export const compassHalve = COMPASS_HALVE_KM;
