import { z } from 'zod';
import type { GameLanguage } from '../presentation.js';

/**
 * Place packs for Where in the world? (page 43, “From a pack”): ready-made lists of places to draw rounds from.
 * Built by scripts/geo/build-packs.ts into apps/server/data/place-packs/ (committed); the server draws from them,
 * so a browser never loads a whole pack. Each place's country is ours (our shapes and country rules).
 */
/** What a pack's place is (one list for the packs and the host's Next place card, so no kind is refused there). */
export const PLACE_KINDS = ['city', 'spot', 'country', 'area'] as const;
export type PlaceKind = typeof PLACE_KINDS[number];
// `areas`: what Paint it paints (page 44): deserts, ranges, seas… (Natural Earth) and groups of countries (our shapes).
export const PLACE_PACKS = ['world-cities', 'capitals', 'landmarks', 'islands', 'netherlands', 'mountains', 'countries', 'stadiums', 'areas'] as const;
export type PlacePackKey = typeof PLACE_PACKS[number];
/** Where a pack's places come from, for its credit line. */
export type PackSource = 'geonames' | 'wikidata' | 'ours' | 'naturalearth';
export const PACK_SOURCES: Record<PlacePackKey, PackSource> = {
  'world-cities': 'geonames', capitals: 'geonames', netherlands: 'geonames', landmarks: 'wikidata', islands: 'wikidata', mountains: 'wikidata', stadiums: 'wikidata', countries: 'ours', areas: 'naturalearth',
};
/** A pack's credit line, or null for our own data. */
export const packSourceCredit = (source: PackSource) => source === 'geonames' ? 'GeoNames (CC BY 4.0)' : source === 'wikidata' ? 'Wikidata (CC0)' : source === 'naturalearth' ? 'Natural Earth (public domain)' : null;

export type PlaceNames = { en: string } & Partial<Record<Exclude<GameLanguage, 'en'>, string>>;
/** One place in a pack file. `level`: how hard, 1 easy · 2 medium · 3 hard. `country`: our country code. */
export interface PackPlace {
  id: string; names: PlaceNames; at: [number, number]; country: string; level: 1 | 2 | 3;
  kind: PlaceKind;
  /** An area's name as a question says it, where that is not just the name: “(Paint) the Sahara”, per language. */
  asked?: Partial<PlaceNames>;
  people?: number; metres?: number; seats?: number; km2?: number;
}
export interface PlacePackFile { key: string; checked: string; source: PackSource; places: PackPlace[] }

/** How hard a draw is: easy draws level 1, medium levels 1–2, hard level 3, mixed any. */
export const PACK_LEVELS = ['easy', 'medium', 'hard', 'mixed'] as const;
export type PackLevel = typeof PACK_LEVELS[number];
export const levelFits = (level: PackLevel, placeLevel: 1 | 2 | 3) => level === 'mixed' || (level === 'easy' ? placeLevel === 1 : level === 'medium' ? placeLevel <= 2 : placeLevel === 3);

/** Where on Earth a draw takes its places from: everywhere, a part of the world, or one country (our code). */
export const PACK_AREAS = ['world', 'europe', 'asia', 'africa', 'americas', 'oceania'] as const;
export const PackAreaSchema = z.union([z.enum(PACK_AREAS), z.strictObject({ country: z.string().regex(/^[A-Z0-9]{3}$/) })]);
export type PackArea = z.infer<typeof PackAreaSchema>;
/** Our country data's continents for each part of the world. */
export const AREA_CONTINENTS: Record<Exclude<typeof PACK_AREAS[number], 'world'>, readonly string[]> = {
  europe: ['Europe'], asia: ['Asia'], africa: ['Africa'], americas: ['North America', 'South America'], oceania: ['Oceania'],
};

/** Most places in one scene (page 46: a places list of 1 to 20). */
export const MAX_GEO_PLACES = 20;

/**
 * A scene's pack draw (page 43): which pack, where, how hard and how many. `live`: every room draws its own places
 * when the scene starts, never one the room has had (else the editor draws them once, and every room plays those).
 */
export const PackDrawSchema = z.strictObject({
  pack: z.enum(PLACE_PACKS),
  area: PackAreaSchema.optional(),
  level: z.enum(PACK_LEVELS).optional(),
  count: z.number().int().min(1).max(MAX_GEO_PLACES),
  live: z.boolean().optional(),
});
export type PackDraw = z.infer<typeof PackDrawSchema>;

/** A place as the editor and the host see it (a drawn place, a search result): enough to show and to save as a round. */
export const PlaceSummarySchema = z.strictObject({
  id: z.string().max(40), name: z.string().max(120), country: z.string().max(80), countryCode: z.string().max(3),
  kind: z.enum(PLACE_KINDS), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  people: z.number().int().nonnegative().optional(), metres: z.number().int().optional(), seats: z.number().int().optional(), km2: z.number().int().optional(),
});
export type PlaceSummary = z.infer<typeof PlaceSummarySchema>;

/** The editor's draw request: a pack, area and level, how many, and the places not to draw (kept or already listed). */
export const PackDrawRequestSchema = z.strictObject({
  pack: z.enum(PLACE_PACKS), area: PackAreaSchema.optional(), level: z.enum(PACK_LEVELS).optional(),
  count: z.number().int().min(1).max(MAX_GEO_PLACES), exclude: z.array(z.string().max(40)).max(400).default([]), language: z.string().max(5).optional(),
});
