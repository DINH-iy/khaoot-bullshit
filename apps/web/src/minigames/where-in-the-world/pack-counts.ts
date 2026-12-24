import { AREA_CONTINENTS, COUNTRIES, type PackArea, type PackLevel, type PlacePackKey } from '@party/contracts';
import counts from './pack-counts.json' with { type: 'json' };

/**
 * How many places a pack has per country and level (page 55): made by `npm run geo:packs` (pack-counts.json), so the
 * Places window shows its numbers without loading a pack or asking the server. The same filter as the server's draw
 * (apps/server/src/geo/packs.ts): easy is level 1, medium 1–2, hard 3, mixed all; a part of the world by continent.
 */
type Levels = [number, number, number];
const TABLE = counts as unknown as Partial<Record<PlacePackKey, Record<string, Levels>>>;
const CONTINENT = new Map(COUNTRIES.map(country => [country.code, country.continent]));

/** The packs that have numbers: the ones the Places window offers. */
export const COUNTED_PACKS = Object.keys(TABLE) as PlacePackKey[];

export const byLevel = ([easy, medium, hard]: Levels, level: PackLevel) => level === 'easy' ? easy : level === 'medium' ? easy + medium : level === 'hard' ? hard : easy + medium + hard;

/** How many places a draw of this pack, area and level can take from. */
export function countFor(pack: PlacePackKey, area: PackArea | undefined, level: PackLevel = 'medium'): number {
  const table = TABLE[pack]; if (!table) return 0;
  if (area && typeof area === 'object') return table[area.country] ? byLevel(table[area.country]!, level) : 0;
  const continents = !area || area === 'world' ? null : AREA_CONTINENTS[area];
  let total = 0;
  for (const [code, levels] of Object.entries(table)) if (!continents || continents.includes(CONTINENT.get(code) ?? '')) total += byLevel(levels, level);
  return total;
}

/** The countries a pack has places in (any level): a pack of one country (The Netherlands) fixes Area. */
export const packCountries = (pack: PlacePackKey) => Object.keys(TABLE[pack] ?? {});
