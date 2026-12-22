import type { GameLanguage } from '../presentation.js';
import { COUNTRIES_CHECKED, COUNTRY_DATA } from './countries-data.js';

/**
 * The countries on our map (page 48): what each is called in the game's languages, what it is, whether it can be an
 * answer, and which countries it borders. Made from our own shapes and `data/country-rules.json` by
 * scripts/geo/build-countries.ts; flags, shapes, neighbours, territory and battles all read this one list.
 *
 * - `kind`: a country; a territory of another country (`of`, e.g. Greenland of Denmark); disputed (Western Sahara,
 *   the Palestinian Territories: drawn as their own area with a dashed edge, never an answer); or none (Antarctica).
 * - `answer`: false for the places the rules say are never an answer. A pin there still scores by distance.
 * - `neighbours`: countries sharing a land border on our shapes.
 */
export interface CountryInfo {
  code: string;
  iso2: string | null;
  names: Record<GameLanguage, string>;
  kind: 'country' | 'territory' | 'disputed' | 'none';
  of?: string;
  answer: boolean;
  dashed?: boolean;
  continent: string;
  /** Where the country's name goes on the map. */
  label: { lat: number; lon: number };
  neighbours: string[];
}

/** The date the borders were last checked against the Dutch government's view. */
export const COUNTRY_RULES_CHECKED = COUNTRIES_CHECKED;
export const COUNTRIES: readonly CountryInfo[] = COUNTRY_DATA;
const BY_CODE = new Map(COUNTRIES.map(country => [country.code, country]));

export const countryInfo = (code: string): CountryInfo | undefined => BY_CODE.get(code);
/** A country's name in the game's language (English when it has none). */
export const countryName = (code: string, language: GameLanguage = 'en'): string => BY_CODE.get(code)?.names[language] ?? BY_CODE.get(code)?.names.en ?? code;
/** Areas drawn with a dashed edge (never an answer). */
export const DASHED_COUNTRIES: ReadonlySet<string> = new Set(COUNTRIES.filter(country => country.dashed).map(country => country.code));
