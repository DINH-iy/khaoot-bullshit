import { z } from 'zod';
import { COUNTRIES } from './countries.js';
import { geoDistanceKm, GeoPointSchema, type GeoPoint } from '../minigames/where-in-the-world/geo.js';

/**
 * Territory (page 44 item 7, page 46 board 11, page 48 boards 15–19): a team mode around the game's rounds. Teams win
 * countries on one map during the whole game; after a team round's reveal its Territory step lets one team take a
 * country next to its land. A free country is theirs at once, another team's country is a battle with questions about
 * it. At the end most countries wins and every player gets points for each country of their team.
 *
 * The maps are made from our own country list (countries.ts, country-rules.json): every country that can be an answer,
 * per continent, and all of them for the world. Borders come only from our own shapes.
 */
export const TERRITORY_MAPS = ['europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania', 'world'] as const;
export type TerritoryMapKey = typeof TERRITORY_MAPS[number];
const CONTINENT_OF: Record<Exclude<TerritoryMapKey, 'world'>, string> = { europe: 'Europe', asia: 'Asia', africa: 'Africa', 'north-america': 'North America', 'south-america': 'South America', oceania: 'Oceania' };
/** The three island countries our map puts in the “Seven seas”: on the continent they are nearest to. */
const SEA_CONTINENT: Record<string, string> = { MDV: 'Asia', MUS: 'Africa', SYC: 'Africa' };

/** Regions worth a bonus when one team owns all of them (page 44: “all the Nordics, Benelux”). */
const REGIONS: Record<Exclude<TerritoryMapKey, 'world'>, Record<string, string[]>> = {
  europe: { benelux: ['BEL', 'NLD', 'LUX'], nordics: ['DNK', 'NOR', 'SWE', 'FIN', 'ISL'], baltics: ['EST', 'LVA', 'LTU'], iberia: ['ESP', 'PRT', 'AND'],
    british: ['GBR', 'IRL'], alps: ['CHE', 'AUT', 'LIE'], balkans: ['SRB', 'BIH', 'MNE', 'MKD', 'ALB', 'KOS'] },
  asia: { central: ['KAZ', 'UZB', 'TKM', 'KGZ', 'TJK'], gulf: ['SAU', 'ARE', 'QAT', 'BHR', 'KWT', 'OMN'], southeast: ['THA', 'VNM', 'LAO', 'KHM', 'MMR'],
    caucasus: ['GEO', 'ARM', 'AZE'], south: ['IND', 'PAK', 'BGD', 'NPL', 'BTN', 'LKA'] },
  africa: { maghreb: ['MAR', 'DZA', 'TUN', 'LBY'], horn: ['ETH', 'ERI', 'DJI', 'SOM'], east: ['KEN', 'UGA', 'TZA', 'RWA', 'BDI'], southern: ['ZAF', 'NAM', 'BWA', 'ZWE', 'LSO', 'SWZ'] },
  'north-america': { central: ['GTM', 'BLZ', 'HND', 'SLV', 'NIC', 'CRI', 'PAN'], antilles: ['CUB', 'HTI', 'DOM', 'JAM'], north: ['CAN', 'USA', 'MEX'] },
  'south-america': { cone: ['ARG', 'CHL', 'URY', 'PRY'], andes: ['COL', 'ECU', 'PER', 'BOL'], guianas: ['GUY', 'SUR'] },
  oceania: { anz: ['AUS', 'NZL'], melanesia: ['PNG', 'SLB', 'VUT', 'FJI'], polynesia: ['WSM', 'TON', 'TUV'], micronesia: ['FSM', 'PLW', 'MHL', 'KIR', 'NRU'] },
};
/** The region keys (texts name them: `region<Key>` in the territory texts). */
export const TERRITORY_REGIONS = ['benelux', 'nordics', 'baltics', 'iberia', 'british', 'alps', 'balkans', 'central', 'gulf', 'southeast', 'caucasus', 'south',
  'maghreb', 'horn', 'east', 'southern', 'antilles', 'north', 'cone', 'andes', 'guianas', 'anz', 'melanesia', 'polynesia', 'micronesia',
  'europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania'] as const;
export type TerritoryRegion = typeof TERRITORY_REGIONS[number];

export interface TerritoryMap {
  key: TerritoryMapKey;
  /** The countries on the map, A–Z by code. */
  codes: string[];
  /** Which countries a team can reach from each country: land neighbours on the map, and for islands the nearest ones. */
  links: Record<string, string[]>;
  regions: { key: TerritoryRegion; codes: string[] }[];
  /** Where the map's middle is and how far it reaches, for the camera. */
  center: GeoPoint;
}

const continentOf = (code: string, continent: string) => SEA_CONTINENT[code] ?? continent;
const labelOf = (code: string) => COUNTRIES.find(country => country.code === code)!.label;
const distance = (a: string, b: string) => geoDistanceKm(labelOf(a), labelOf(b));

const built = new Map<TerritoryMapKey, TerritoryMap>();
/**
 * A Territory map. Links: shared land borders inside the map. A country with fewer than two (an island, Britain) is also
 * linked to its nearest countries until it has two, both ways; then parts of the map that still cannot reach each other (Britain and Ireland, say) are
 * joined at their nearest countries, so every country can be reached from every other.
 */
export function territoryMap(key: TerritoryMapKey): TerritoryMap {
  const cached = built.get(key); if (cached) return cached;
  const onMap = COUNTRIES.filter(country => country.answer && country.kind === 'country' && (key === 'world' || continentOf(country.code, country.continent) === CONTINENT_OF[key]));
  const codes = onMap.map(country => country.code).sort();
  const set = new Set(codes);
  const links = new Map<string, Set<string>>(codes.map(code => [code, new Set()]));
  const link = (a: string, b: string) => { links.get(a)!.add(b); links.get(b)!.add(a); };
  for (const country of onMap) for (const next of country.neighbours) if (set.has(next)) link(country.code, next);
  const nearest = (code: string, among: string[]) => among.filter(other => other !== code).sort((a, b) => distance(code, a) - distance(code, b) || a.localeCompare(b));
  // An island, or a country with one land neighbour (Britain, Denmark), also reaches across the water to its nearest ones.
  for (const code of codes) for (const other of nearest(code, codes)) { if (links.get(code)!.size >= 2) break; link(code, other); }
  // Join the parts that cannot reach each other, nearest pair first.
  for (;;) {
    const seen = new Set<string>([codes[0]!]); const queue = [codes[0]!];
    while (queue.length) for (const next of links.get(queue.shift()!)!) if (!seen.has(next)) { seen.add(next); queue.push(next); }
    if (seen.size === codes.length) break;
    let best: [string, string, number] | null = null;
    for (const inside of seen) for (const outside of codes) if (!seen.has(outside)) { const km = distance(inside, outside); if (!best || km < best[2]) best = [inside, outside, km]; }
    link(best![0], best![1]);
  }
  const regions = key === 'world'
    ? (Object.keys(CONTINENT_OF) as Exclude<TerritoryMapKey, 'world'>[]).map(continent => ({ key: continent as TerritoryRegion, codes: territoryMap(continent).codes }))
    : Object.entries(REGIONS[key]).map(([region, list]) => ({ key: region as TerritoryRegion, codes: list.filter(code => set.has(code)) })).filter(region => region.codes.length >= 2);
  const lats = codes.map(code => labelOf(code).lat); const lons = codes.map(code => labelOf(code).lon);
  const map: TerritoryMap = { key, codes, links: Object.fromEntries([...links].map(([code, next]) => [code, [...next].sort()])), regions,
    center: key === 'world' ? { lat: 20, lon: 10 } : { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lon: (Math.min(...lons) + Math.max(...lons)) / 2 } };
  built.set(key, map);
  return map;
}

// ---------- settings ----------
export const TERRITORY_SECONDS = { min: 5, max: 120, standard: 20 } as const;
export const TERRITORY_PICKS = ['captain', 'vote', 'turns'] as const;
export const TERRITORY_POINTS = { max: 5000, region: 300, country: 100, guess: 50 } as const;
export const BATTLE_KINDS = ['choice', 'number', 'pin'] as const;
export type BattleKind = typeof BATTLE_KINDS[number];
/** How a number question's slider runs (never from the answer itself, so the slider gives nothing away). */
/** `own`: the author's own number question, typed in on the phone (no slider: its range would give the answer away). */
export const BATTLE_UNITS = ['people', 'km2', 'km', 'm', 'count', 'own'] as const;
export type BattleUnit = typeof BATTLE_UNITS[number];
export const BATTLE_RANGES: Record<BattleUnit, { min: number; max: number; log: boolean }> = {
  people: { min: 1000, max: 2_000_000_000, log: true }, km2: { min: 1, max: 20_000_000, log: true }, km: { min: 10, max: 20_000, log: true },
  m: { min: 100, max: 9000, log: true }, count: { min: 0, max: 20, log: false }, own: { min: 0, max: 2_000_000_000, log: false },
};
/** A question the author adds (page 46, board 13): a number, or a choice with its right answer first and up to three wrong ones. */
export const OwnBattleQuestionSchema = z.strictObject({
  id: z.string().regex(/^own-[a-z0-9]{4,12}$/), country: z.string().regex(/^[A-Z0-9]{3}$/), kind: z.enum(['number', 'choice']),
  text: z.string().trim().min(3).max(160),
  number: z.number().finite().min(0).max(BATTLE_RANGES.people.max).optional(),
  choices: z.array(z.string().trim().min(1).max(60)).min(2).max(4).optional(),
}).refine(question => question.kind === 'number' ? question.number !== undefined && !question.choices : Boolean(question.choices) && question.number === undefined,
  { message: 'A number question has a number; a choice has its choices, the right one first.' });
export type OwnBattleQuestion = z.infer<typeof OwnBattleQuestionSchema>;
/** A ready-made question's id: the country and what it asks (`CHE-area`), the same in every language. */
export const BattleQuestionIdSchema = z.string().regex(/^[A-Z0-9]{3}-[a-z0-9-]{2,30}$/);

/**
 * Game settings › Teams › Territory (page 46, board 11). Left out: the standard. `start`: one country each (standard) or
 * none (the first move may be anywhere). `who`: the best team of the round (standard) or every team in turn. `picks`: the
 * captain (standard), the team's votes, or taking turns (page 49, board 19: every move another player of the team picks,
 * and sees what the others would take; the same player answers a battle for the team). `battles: false`: only free countries can be taken. `off`: ready-made battle
 * questions switched off; `own`: the author's own.
 */
export const TerritorySettingsSchema = z.strictObject({
  map: z.enum(TERRITORY_MAPS),
  start: z.enum(['one', 'none']).optional(), who: z.enum(['best', 'turns']).optional(), picks: z.enum(TERRITORY_PICKS).optional(),
  battles: z.literal(false).optional(),
  battleSeconds: z.number().int().min(TERRITORY_SECONDS.min).max(TERRITORY_SECONDS.max).optional(),
  regionBonus: z.number().int().min(0).max(TERRITORY_POINTS.max).optional(),
  perCountry: z.number().int().min(0).max(TERRITORY_POINTS.max).optional(),
  off: z.array(BattleQuestionIdSchema).max(3000).optional(),
  own: z.array(OwnBattleQuestionSchema).max(200).optional(),
  // How Territory works, once per game: before the first round with a Territory step (its poster and steps, then *Ready*).
  // Left out (games from before it): not shown; Territory switched on in the editor starts with it.
  ready: z.literal(true).optional(),
});
export type TerritorySettings = z.infer<typeof TerritorySettingsSchema>;
/**
 * A scene's Territory step (page 46, board 12): `heading` in place of “{team} won the round”, `seconds` to pick (standard
 * 20), `battles: false` for only free countries after this scene.
 */
export type TerritoryStep = { heading?: string | undefined; seconds?: number | undefined; battles?: false | undefined };
export const TerritoryStepSchema = z.strictObject({ heading: z.string().trim().min(1).max(60).optional(),
  seconds: z.number().int().min(TERRITORY_SECONDS.min).max(TERRITORY_SECONDS.max).optional(), battles: z.literal(false).optional() });

// ---------- rules ----------
export type Owners = Readonly<Record<string, string>>;
/** The countries a team may take now: next to its land; anywhere when it has none (page 48, board 17). Without battles only free ones. */
export function territoryCandidates(map: TerritoryMap, owners: Owners, teamId: string, battles: boolean): string[] {
  const own = map.codes.filter(code => owners[code] === teamId);
  const reach = own.length ? new Set(own.flatMap(code => map.links[code] ?? [])) : new Set(map.codes);
  return map.codes.filter(code => reach.has(code) && owners[code] !== teamId && (battles || !owners[code]));
}
/** The regions a team owns all of. */
export const ownedRegions = (map: TerritoryMap, owners: Owners, teamId: string): TerritoryRegion[] =>
  map.regions.filter(region => region.codes.every(code => owners[code] === teamId)).map(region => region.key);
export const landOf = (owners: Owners, teamId: string) => Object.values(owners).filter(owner => owner === teamId).length;

/** A small seeded random (the same room gives the same start). */
export function seeded(seed: string): () => number {
  let state = 2166136261; for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => { state = Math.imul(state ^ (state >>> 15), 2246822507); state = Math.imul(state ^ (state >>> 13), 3266489909); return ((state ^= state >>> 16) >>> 0) / 4294967296; };
}
/** One starting country per team, as far from each other as the map allows (the first one at random, with neighbours). */
export function startCountries(map: TerritoryMap, teamIds: readonly string[], seed: string): Record<string, string> {
  const random = seeded(seed); const owners: Record<string, string> = {};
  const roomy = map.codes.filter(code => (map.links[code]?.length ?? 0) >= 2);
  const pool = roomy.length >= teamIds.length ? roomy : map.codes;
  const chosen: string[] = [];
  for (const teamId of teamIds) {
    const free = pool.filter(code => !chosen.includes(code)); if (!free.length) break;
    const code = chosen.length === 0 ? free[Math.floor(random() * free.length)]! : free.reduce((best, code) => Math.min(...chosen.map(other => distance(code, other))) > Math.min(...chosen.map(other => distance(best, other))) ? code : best);
    chosen.push(code); owners[code] = teamId;
  }
  return owners;
}

/** The kind of a battle's next question: choice, number, pin, and again; after two level choices always a number, so it ends. */
export function nextBattleKind(asked: readonly { kind: BattleKind; outcome: BattleOutcome }[]): BattleKind {
  if (asked.filter(entry => entry.kind === 'choice' && entry.outcome === 'level').length >= 2) return 'number';
  return BATTLE_KINDS[asked.length % BATTLE_KINDS.length]!;
}
export type BattleOutcome = 'attacker' | 'defender' | 'level';
export type BattleValue = { choice: number } | { number: number } | { at: GeoPoint };
export const BattleValueSchema = z.union([z.strictObject({ choice: z.number().int().min(0).max(3) }), z.strictObject({ number: z.number().finite().min(0).max(BATTLE_RANGES.people.max) }), z.strictObject({ at: GeoPointSchema })]);
export type BattleAnswer = { choice: number } | { number: number } | { at: GeoPoint };
/** How far a team's answer is from the right one (0 right; a choice is 0 or 1). Null: no answer. */
export function battleMiss(answer: BattleAnswer, value: BattleValue | null): number | null {
  if (!value) return null;
  if ('choice' in answer) return 'choice' in value ? (value.choice === answer.choice ? 0 : 1) : 1;
  if ('number' in answer) return 'number' in value ? Math.abs(value.number - answer.number) : null;
  return 'at' in value ? geoDistanceKm(value.at, answer.at) : null;
}
/** Who wins one question: right beats wrong, the closest number or pin wins; equal (or neither answered) is level. */
export function battleOutcome(answer: BattleAnswer, attacker: BattleValue | null, defender: BattleValue | null): BattleOutcome {
  const a = battleMiss(answer, attacker); const d = battleMiss(answer, defender);
  if (a === null && d === null) return 'level';
  if (a === null) return 'defender'; if (d === null) return 'attacker';
  return a < d ? 'attacker' : d < a ? 'defender' : 'level';
}
/**
 * A team's answer when its captain did not lock one in: the most chosen choice (the first chosen on a tie), the middle of
 * its numbers, the middle of its pins.
 */
export function teamAnswer(values: readonly BattleValue[]): BattleValue | null {
  if (!values.length) return null;
  const middle = (list: number[]) => { const sorted = [...list].sort((a, b) => a - b); const half = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[half]! : (sorted[half - 1]! + sorted[half]!) / 2; };
  const choices = values.flatMap(value => 'choice' in value ? [value.choice] : []);
  if (choices.length) { const counts = new Map<number, number>(); for (const choice of choices) counts.set(choice, (counts.get(choice) ?? 0) + 1); return { choice: [...counts].reduce((best, entry) => entry[1] > best[1] ? entry : best)[0] }; }
  const numbers = values.flatMap(value => 'number' in value ? [value.number] : []);
  if (numbers.length) return { number: middle(numbers) };
  const pins = values.flatMap(value => 'at' in value ? [value.at] : []);
  return pins.length ? { at: { lat: middle(pins.map(pin => pin.lat)), lon: middle(pins.map(pin => pin.lon)) } } : null;
}

// ---------- what screens see ----------
const Id = z.uuid();
const Code = z.string().regex(/^[A-Z0-9]{3}$/);
const Texts = z.strictObject({ en: z.string().max(200), nl: z.string().max(200).optional(), de: z.string().max(200).optional(), ro: z.string().max(200).optional() });
export const BattleTextsSchema = Texts;
export type BattleTexts = z.infer<typeof Texts>;
const TeamCount = z.array(z.strictObject({ key: z.string().max(40), count: z.number().int().min(0) })).max(400);
/**
 * The Territory step as the screens see it (stage.territory). `owners`: who owns each country. `phase`: pick (the mover
 * chooses), battle (a question runs), result (a question's or the move's outcome), end (the game's last screen).
 * `candidates`: the countries the mover may take (gold). `votes`/`guesses`: counts per country (or team), never who
 * voted; `ownVote`, `ownGuess`: this viewer's own. Battle: the question without its answer until it is decided; the
 * team's picks only to its own members (`teamPicks`).
 */
export const TerritoryViewSchema = z.strictObject({
  map: z.enum(TERRITORY_MAPS), round: z.number().int().min(0), owners: z.record(Code, Id),
  // Every team in the game (so a team's land keeps its colour and letter even in a round it does not play), in order.
  teams: z.array(z.strictObject({ teamId: Id, name: z.string().max(60), color: z.string().regex(/^#[0-9a-f]{6}$/), countries: z.number().int().min(0), members: z.array(Id).max(100), captainId: Id.nullable() })).max(12),
  // `tiebreak`: the game's end with two or more teams level on countries: one number question for them, the closest wins.
  phase: z.enum(['pick', 'battle', 'result', 'tiebreak', 'end']),
  mover: Id.nullable(), why: z.enum(['best', 'turns', 'nobody', 'comeback']).optional(),
  candidates: z.array(Code).max(300), battles: z.boolean(),
  votes: TeamCount.optional(), ownVote: Code.nullable().optional(), guesses: TeamCount.optional(), ownGuess: z.string().max(40).nullable().optional(),
  captain: z.boolean().optional(), target: Code.nullable().optional(), taken: z.enum(['free', 'battle', 'none']).optional(),
  heading: z.string().max(60).optional(), seconds: z.number().int().min(0).max(TERRITORY_SECONDS.max).optional(),
  // Taking turns (picks: 'turns'): who picks for each team now, and for the moving team who picks its next move; the
  // moving team's own taps by name (board 19: “Joris and Sam would take Switzerland”). `turns`: the Territory steps the game has.
  pickers: z.array(z.strictObject({ teamId: Id, playerId: Id })).max(12).optional(), nextPicker: Id.nullable().optional(),
  teamVotes: z.array(z.strictObject({ playerId: Id, code: Code })).max(100).optional(), turns: z.number().int().min(1).max(200).optional(),
  tiebreak: z.strictObject({
    teams: z.array(Id).min(2).max(12), question: z.strictObject({ kind: z.literal('number'), text: Texts, unit: z.enum(BATTLE_UNITS).optional() }), country: Code,
    locked: z.array(Id).max(12), answered: z.array(z.strictObject({ teamId: Id, count: z.number().int().min(0), of: z.number().int().min(0) })).max(12),
    teamPicks: z.array(z.strictObject({ playerId: Id, value: BattleValueSchema })).max(100).optional(), ownPick: BattleValueSchema.nullable().optional(),
    answer: z.strictObject({ number: z.number() }).optional(), answers: z.array(z.strictObject({ teamId: Id, value: BattleValueSchema.nullable() })).max(12).optional(),
    winner: Id.optional(), source: z.string().max(80).optional(),
  }).optional(),
  battle: z.strictObject({
    attacker: Id, defender: Id, number: z.number().int().min(1).max(99),
    // The question in every game language (phones show their own; English when missing), its choices in the same order.
    question: z.strictObject({ kind: z.enum(BATTLE_KINDS), text: Texts, choices: z.array(Texts).max(4).optional(), unit: z.enum(BATTLE_UNITS).optional() }),
    locked: z.array(Id).max(2), answered: z.array(z.strictObject({ teamId: Id, count: z.number().int().min(0), of: z.number().int().min(0) })).max(2),
    teamPicks: z.array(z.strictObject({ playerId: Id, value: BattleValueSchema })).max(100).optional(), ownPick: BattleValueSchema.nullable().optional(),
    // After the question: the right answer, each team's answer and who won it; `winner` once the battle is over.
    answer: z.union([z.strictObject({ choice: z.number().int() }), z.strictObject({ number: z.number() }), z.strictObject({ at: GeoPointSchema })]).optional(),
    answers: z.array(z.strictObject({ teamId: Id, value: BattleValueSchema.nullable() })).max(2).optional(),
    outcome: z.enum(['attacker', 'defender', 'level']).optional(), winner: Id.optional(), source: z.string().max(80).optional(),
    history: z.array(z.strictObject({ kind: z.enum(BATTLE_KINDS), outcome: z.enum(['attacker', 'defender', 'level']) })).max(99),
  }).optional(),
  // Region bonuses won in this step, and at the end the points per team.
  bonus: z.array(z.strictObject({ teamId: Id, region: z.enum(TERRITORY_REGIONS) })).max(40).optional(),
  end: z.array(z.strictObject({ teamId: Id, countries: z.number().int().min(0), regions: z.array(z.enum(TERRITORY_REGIONS)).max(40), amountMilli: z.string().max(24) })).max(12).optional(),
  perCountry: z.number().int().min(0).optional(), regionBonus: z.number().int().min(0).optional(),
});
export type TerritoryView = z.infer<typeof TerritoryViewSchema>;
