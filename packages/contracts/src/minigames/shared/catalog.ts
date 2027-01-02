import { z } from 'zod';
import { COIN_SIDES, CoinSideSchema } from '../heads-or-tails/coin.js';
import { RoulettePocketSchema, RouletteTableBetsSchema } from '../red-or-black-roulette/roulette.js';
import { DotGuessSchema, DotPatternSchema, DotSettingsSchema } from '../count-the-dots/dot-pattern.js';
import { GraphHueSchema, GraphLineSchema, GraphRoundViewSchema, GraphSettingsSchema, GraphDataSchema } from '../draw-the-graph/graph.js';
import { CutGuessSchema, CutSettingsSchema, CutTargetSchema } from '../cut-the-line/target.js';
import { MAX_GEO_PLACES, PACK_LEVELS, PLACE_KINDS, PLACE_PACKS } from '../../geo/packs.js';
import { MinigameScoringSchema, type Closeness, type MinigameScoring } from './scoring.js';
import { COMPASS_HALVE_KM, GeoPlayValueSchema } from '../where-in-the-world/modes.js';
import { GEO_DEFAULT_SETTINGS, GEO_FULL_POINTS_MILLI, GEO_HALVE_DEFAULT, GeoAnswerSchema, GeoPlaceViewSchema, GeoPointSchema, GeoSettingsSchema } from '../where-in-the-world/geo.js';
import { COURSE_HEIGHT, COURSE_WIDTH, raceCourseHasRoute } from '../speed-run/course.js';
import { BrickFieldSchema, BrickSettingsSchema, BrickTraceSchema } from '../brick-rally/brick-rally.js';
import { HangmanSettingsSchema } from '../hangman/hangman.js';
import { UNDERCOVER_ROLES, UndercoverOwnSchema, UndercoverRevealSchema, UndercoverSettingsSchema, UndercoverViewSchema } from '../undercover/undercover.js';
import { DRAW_TOGETHER_DEFAULTS, DrawTogetherSettingsSchema, DrawTogetherViewSchema } from '../draw-together/draw-together.js';

const Milli = z.string().regex(/^(0|[1-9][0-9]{0,11})$/);

/**
 * The minigame catalog: what each minigame is, its settings and how its result
 * reads. Phones measure their own play (fair over slow networks) and send one
 * result; the server checks it is possible and ranks everyone. Rules that must
 * stay secret (what is behind each door) live only on the server.
 */
export const MinigameSettingsSchemas = {
  // Wait for GO, then tap as fast as possible. Tapping early is a false start.
  reaction: z.object({ minWaitMs: z.number().int().min(1000).max(10_000), maxWaitMs: z.number().int().min(1000).max(15_000) }).strict()
    .refine(settings => settings.minWaitMs <= settings.maxWaitMs, 'The shortest wait must not be longer than the longest'),
  // Hit each beat while it is lit. `pace`: "easy" (fewer beats, lit longer) or "hard" (more beats, lit shorter, at another rhythm every round); see clapBeats.
  'clap-beat': z.object({ pace: z.enum(['easy', 'hard']).optional() }).strict(),
  // Tap as often as possible before the time runs out.
  'tap-race': z.object({ seconds: z.number().int().min(3).max(60) }).strict(),
  'speed-run': z.object({ course: z.array(z.string().length(COURSE_WIDTH)).length(COURSE_HEIGHT).refine(course =>
    /^S[.#]{6}$/.test(course[0] ?? '') && /^[.#]{6}F$/.test(course[COURSE_HEIGHT - 1] ?? '')
    && course.slice(1, -1).every(row => /^[.#]{7}$/.test(row)) && raceCourseHasRoute(course),
  'Keep an open route from the start to the flag').optional(),
    // `scrambled`: each player's arrow buttons sit in their own shuffled order (the same all round).
    scrambled: z.boolean().optional(),
    // `maze`: a new maze every round, drawn when play starts (mazeCourse); it takes the place of `course`.
    maze: z.boolean().optional() }).strict(),
  'brick-rally': BrickSettingsSchema,
  // Stop a clock at exactly the target; it disappears after a while.
  'stop-clock': z.object({ targetMs: z.number().int().min(2000).max(60_000), visibleMs: z.number().int().min(0).max(60_000) }).strict()
    .refine(settings => settings.visibleMs < settings.targetMs, 'The clock must disappear before the target'),
  // Pick a door; each door hides points, shuffled for every game.
  // `order`: shuffled every game (the default), or fixed as listed (the host decides which door hides what).
  'lucky-doors': z.object({ doorsMilli: z.array(Milli).min(2).max(8), order: z.enum(['random', 'fixed']).optional() }).strict(),
  // Draw one circle in one stroke; the server scores how round it is.
  'perfect-circle': z.object({ seconds: z.number().int().min(3).max(30) }).strict(),
  'cut-the-line': CutSettingsSchema,
  'match-the-angle': z.object({}).strict(),
  'count-the-dots': DotSettingsSchema,
  'draw-the-graph': GraphSettingsSchema,
  // `flip`: "host" keeps the coin in the air once guesses close, until the host flips it (Reveal); otherwise it lands at once.
  'heads-or-tails': z.object({ flip: z.enum(['auto', 'host']).optional() }).strict(),
  // Roulette: players bet their points. `betFloor`: what a player may bet when their score is lower (ROULETTE_BET_FLOOR when absent).
  'red-or-black-roulette': z.object({ betFloor: z.number().int().min(0).max(10_000).optional() }).strict(),
  // Pass the pencil: each team draws one picture, members taking turns; then everyone votes for the best (not their own).
  'relay-drawing': z.object({ secondsPerTurn: z.number().int().min(5).max(60), voteSeconds: z.number().int().min(10).max(120), animation: z.boolean().optional() }).strict(),
  // Drive the bus (the Dutch drinking game "bussen", without the final bus): each team guesses four cards
  // together; a wrong guess costs every member that round's sips. Fewest sips wins.
  // `rainbow`: when the first three cards are three different suits, round 4 also offers *Rainbow*: a team that calls it
  // and is right (the fourth card is the missing suit) makes the other teams drink the last round's sips; wrong, it drinks them.
  // `oneBus`: every side plays the same four cards together (a card turns once every side has guessed it), else each side its own cards.
  bus: z.object({ sips: z.array(z.number().int().min(0).max(20)).length(4), rainbow: z.boolean().optional(), oneBus: z.boolean().optional() }).strict(),
  // Left or right: everyone picks left or right in secret (no talking); the majority wins. A tie: nobody wins.
  majority: z.object({}).strict(),
  // Galgje (Hangman): guess the secret word letter by letter before the gallows is drawn (see hangman.ts).
  hangman: HangmanSettingsSchema,
  // Undercover / Mr. White: secret words, clues out loud, vote one player out each round (see undercover.ts).
  undercover: UndercoverSettingsSchema,
  // Draw together: a team draws on one paper, everyone in their own part; the others guess (see draw-together.ts).
  'draw-together': DrawTogetherSettingsSchema,
  // Where in the world?: everyone drops a pin on the map; points halve with the distance to the answer (see geo.ts).
  'where-in-the-world': GeoSettingsSchema,
} as const;
export type MinigameKey = keyof typeof MinigameSettingsSchemas;
export type MinigameSettings<K extends MinigameKey = MinigameKey> = z.infer<typeof MinigameSettingsSchemas[K]>;
export const MINIGAME_KEYS = Object.keys(MinigameSettingsSchemas) as MinigameKey[];
export const TRYOUT_GAME_KEYS = [...MINIGAME_KEYS, 'eight-ball'] as const;
export type TryoutGame = typeof TRYOUT_GAME_KEYS[number];
export const isMinigameKey = (key: string): key is MinigameKey => key in MinigameSettingsSchemas;

/** Countdown before every minigame starts, so all phones begin together. */
export const MINIGAME_COUNTDOWN_MS = 3000;
export const ANGLE_TARGETS = Array.from({ length: 360 }, (_, angle) => angle).filter(angle =>
  [30, 45].every(step => Math.abs(angle - Math.round(angle / step) * step) > 5));
export const AngleSchema = z.number().int().min(0).max(359);
/** An aimed angle as phones send it: tenths of a degree (915 is 91.5°), so the ray never snaps to countable whole degrees. */
export const AngleGuessSchema = z.number().int().min(0).max(3599);

/** The smaller distance around the circle, including across 0°; `turn` is a full circle in the same unit (3600 for tenths). */
export function angleError(guess: number, target: number, turn = 360): number {
  const difference = Math.abs(guess - target);
  return Math.min(difference, turn - difference);
}
export const CLAP_BEATS_MS = [800, 2150, 3500, 4900, 6150, 7550] as const;
export const CLAP_WINDOW_MS = 550;
/** The round is over at the same moment at every pace. */
export const CLAP_END_MS = CLAP_BEATS_MS[CLAP_BEATS_MS.length - 1]! + CLAP_WINDOW_MS;
const HARD_BEATS = 8; const HARD_GAP_MS = 650;
/** A round's beats: when each lights up and for how long. */
export interface ClapBeats { at: readonly number[]; windowMs: number }
/**
 * The beats of a round. Hard ones come at another rhythm every round, so they cannot be learnt: it follows from the
 * round's start (`startsAt`, in ms), so every phone, the screen and the server have the same beats without sending them.
 */
export function clapBeats(pace: MinigameSettings<'clap-beat'>['pace'], startsAt: number): ClapBeats {
  if (pace === 'easy') return { at: [800, 2400, 4000, 5600, 7200], windowMs: 850 };
  if (pace !== 'hard') return { at: CLAP_BEATS_MS, windowMs: CLAP_WINDOW_MS };
  let seed = Math.abs(Math.trunc(startsAt)) % 2_147_483_647 || 1;
  const spare = Array.from({ length: HARD_BEATS }, () => (seed = seed * 48_271 % 2_147_483_647) / 2_147_483_647);
  const first = CLAP_BEATS_MS[0]; const free = CLAP_BEATS_MS[CLAP_BEATS_MS.length - 1]! - first - (HARD_BEATS - 1) * HARD_GAP_MS;
  const sum = spare.reduce((total, part) => total + part, 0); let at = first;
  return { at: Array.from({ length: HARD_BEATS }, (_, index) => { if (index) at += HARD_GAP_MS + free * spare[index]! / sum; return Math.round(at); }), windowMs: 400 };
}
export const clapBeatCount = (settings: MinigameSettings) => clapBeats((settings as MinigameSettings<'clap-beat'>).pace, 0).at.length;

/** The beats a player hit: their numbers from 0, each once and in order. */
export const ClapHitsSchema = z.array(z.number().int().min(0).max(15)).max(16).refine(hits => hits.every((hit, index) => index === 0 || hit > hits[index - 1]!), 'Each beat once, in order');

export function clapBeatAt(elapsed: number, beats: ClapBeats): number {
  return beats.at.findIndex(at => elapsed >= at && elapsed < at + beats.windowMs);
}

export interface MinigameInfo {
  name: string; description: string; howToPlay: string;
  /** How results compare: higher, lower, or no ranking (points come straight from the game). */
  better: 'higher' | 'lower' | 'none';
  /** `faster`: equal results can be settled by who submitted first (the server's receipt time). The scene's `tiebreak` may turn it off; without this, equal results always share a place. */
  tiebreak?: 'faster';
  /** A target game: points may also go by how close a result is (see MinigameScoringSchema), measured like this. */
  closeness?: Closeness;
  defaults: MinigameSettings; defaultSeconds: number;
}
/** How equal results are settled: `shared` (they share the place and its points) or `faster` (the first submission ranks higher). */
export const MINIGAME_TIEBREAKS = ['faster', 'shared'] as const;
export type MinigameTiebreak = typeof MINIGAME_TIEBREAKS[number];
/** The tie rule a scene plays with: its own choice when the game allows it, else the game's standard. */
export const minigameTiebreak = (game: MinigameKey, chosen?: MinigameTiebreak): MinigameTiebreak =>
  MINIGAMES[game].tiebreak === 'faster' && chosen !== 'shared' ? 'faster' : 'shared';
/**
 * A scene's closeness scoring when it fits the game (a target game, a distance it can measure), else null: points by place.
 * Where in the world? always scores by closeness: without its own scoring, points halve at the standard distance for its answer.
 */
export function minigameScoring(game: MinigameKey, scoring: unknown, settings?: unknown): MinigameScoring | null {
  if (game === 'where-in-the-world' && scoring === undefined) {
    const parsed = GeoSettingsSchema.safeParse(settings).data; const kind = parsed?.answer.kind ?? 'spot';
    // Which way?: points halve every 500 km from the real city (page 44).
    return { kind: 'halve', distance: parsed?.play === 'compass' ? COMPASS_HALVE_KM : GEO_HALVE_DEFAULT[kind], pointsMilli: GEO_FULL_POINTS_MILLI };
  }
  const closeness = MINIGAMES[game].closeness; const parsed = MinigameScoringSchema.safeParse(scoring);
  return closeness && parsed.success && parsed.data.distance <= closeness.max ? parsed.data : null;
}
export const MINIGAMES: { [K in MinigameKey]: MinigameInfo & { defaults: MinigameSettings<K> } } = {
  reaction: { name: 'Reaction duel', description: 'Wait for GO, then tap first.', howToPlay: 'Wait until your screen says GO, then tap as fast as you can. Tap too early and you are out.',
    better: 'lower', defaults: { minWaitMs: 2000, maxWaitMs: 6000 }, defaultSeconds: 20 },
  'clap-beat': { name: 'Clap the beat', description: 'Clap or tap when the beat lights up.',
    howToPlay: 'Clap softly or tap on each lit beat. Each beat counts once. The microphone is optional.',
    better: 'higher', defaults: {}, defaultSeconds: 12 },
  'tap-race': { name: 'Tap race', description: 'Tap as often as you can.', howToPlay: 'When it starts, tap the big button as often as you can until the time runs out.',
    better: 'higher', defaults: { seconds: 10 }, defaultSeconds: 20 },
  'speed-run': { name: 'Speed run', description: 'Find the fastest route through an obstacle course.',
    howToPlay: 'Use the arrows to go around the walls and reach the flag. Fastest finish wins.',
    better: 'lower', defaults: {}, defaultSeconds: 45 },
  'brick-rally': { name: 'Brick Rally', description: 'Bounce the ball and clear the map as fast as you can.',
    howToPlay: 'Drag the paddle or use the arrow keys. Clear every brick before time runs out. If lives are limited, losing the last ball costs a life.',
    better: 'lower', defaults: {}, defaultSeconds: 90 },
  'stop-clock': { name: 'Stop the clock', description: 'Stop a vanishing clock at exactly the target.', howToPlay: 'A clock starts counting. It disappears after a while. Tap Stop when you think it reaches the target.',
    better: 'lower', closeness: { unit: 'ms', perUnit: 1, max: 60_000, within: 250, scale: 2000 }, defaults: { targetMs: 10_000, visibleMs: 3000 }, defaultSeconds: 30 },
  'lucky-doors': { name: 'Lucky doors', description: 'Pick a door and hope for the best.', howToPlay: 'Choose one door. Each door hides a number of points. Nobody knows which is which.',
    better: 'none', defaults: { doorsMilli: ['0', '5000', '10000'] }, defaultSeconds: 20 },
  'perfect-circle': { name: 'Perfect circle', description: 'Draw the roundest circle.', howToPlay: 'Draw one circle with one finger, in one go. The roundest circle wins.',
    better: 'higher', defaults: { seconds: 10 }, defaultSeconds: 25 },
  'cut-the-line': { name: 'Cut the Line', description: 'Estimate a percentage on an unmarked bar.',
    howToPlay: 'Drag the marker to cut the bar at the target percentage, then lock in your cut. Closest wins.',
    better: 'lower', tiebreak: 'faster', closeness: { unit: 'percent', perUnit: 10, max: 100, within: 5, scale: 20 }, defaults: {}, defaultSeconds: 20 },
  'match-the-angle': { name: 'Match the Angle', description: 'Aim a ray at the target angle.',
    howToPlay: 'Drag the ray to the target angle and lock it in. Angles start pointing right and increase counterclockwise. Closest wins.',
    better: 'lower', tiebreak: 'faster', closeness: { unit: 'degrees', perUnit: 10, max: 180, within: 10, scale: 45 }, defaults: {}, defaultSeconds: 20 },
  'count-the-dots': { name: 'Count the Dots', description: 'Remember how many dots flashed on the shared screen.',
    howToPlay: 'Count the dots. Lock in your count on your phone.',
    better: 'lower', tiebreak: 'faster', closeness: { unit: 'dots', perUnit: 1, max: 500, within: 10, scale: 100 }, defaults: { viewSeconds: 5 }, defaultSeconds: 15 },
  'draw-the-graph': { name: 'Draw the Graph', description: 'Predict the missing half of a line graph.',
    howToPlay: 'Start at the last dot and draw the rest of the graph. Closest wins.',
    better: 'lower', tiebreak: 'faster', closeness: { unit: 'percent', perUnit: 100, max: 100, within: 5, scale: 25 }, defaults: {}, defaultSeconds: 30 },
  'heads-or-tails': { name: 'Heads or Tails', description: 'Make a private prediction for one shared coin flip.',
    howToPlay: 'Pick a side. Correct guesses earn points.',
    better: 'none', defaults: {}, defaultSeconds: 15 },
  'red-or-black-roulette': { name: 'Roulette', description: 'Bet your points on one shared roulette spin.',
    howToPlay: 'Put points on numbers, colours, odd or even, low or high, dozens or columns. The ball rolls when betting closes. A number pays 35 to 1, a dozen or column 2 to 1, the rest 1 to 1. Losing bets are lost.',
    better: 'none', defaults: {}, defaultSeconds: 30 },
  'relay-drawing': { name: 'Pass the pencil', description: 'Teams draw one picture together, taking turns; then everyone votes.', howToPlay: 'Your team draws one picture. Each player adds to it in turn. Then vote for the best drawing of another team.',
    better: 'higher', defaults: { secondsPerTurn: 15, voteSeconds: 30 }, defaultSeconds: 120 },
  bus: { name: 'Drive the bus', description: 'Teams guess four cards: red or black, higher or lower, inside or outside, the suit. Wrong: drink.',
    howToPlay: 'Decide together with your team, then tap your guess. 1: red or black? 2: higher or lower than the first card? 3: inside or outside the first two? 4: which suit? A wrong guess: everyone in your team drinks that round\u2019s sips.',
    better: 'lower', defaults: { sips: [1, 2, 3, 4], rainbow: true }, defaultSeconds: 180 },
  majority: { name: 'Left or right', description: 'Pick left or right without talking; the majority wins.',
    howToPlay: 'Choose left or right, in secret: no talking, no signs. Everyone who chose what most people chose wins. A tie: nobody wins.',
    better: 'none', defaults: {}, defaultSeconds: 20 },
  hangman: { name: 'Hangman', description: 'Guess the secret word letter by letter before the gallows is finished.',
    howToPlay: 'Tap letters to guess the word. A wrong letter adds to the gallows; when it is finished you are out. Fewest wrong letters wins.',
    better: 'lower', tiebreak: 'faster', defaults: { lives: 7, wordLanguage: 'en' }, defaultSeconds: 120 },
  undercover: { name: 'Undercover', description: 'Everyone has a secret word, but someone’s is different, and Mr. White has none. Give clues, then vote them out.',
    howToPlay: 'Your phone shows your secret word. In turns, say one clue about it out loud, without saying the word. Then vote out who you think has another word. Civilians win when every impostor is out; impostors win when they are as many as the civilians. A voted-out Mr. White may guess the word to win.',
    better: 'none', defaults: { undercovers: 1, mrWhite: true, turnSeconds: 30, voteSeconds: 45, wordLanguage: 'en' }, defaultSeconds: 900 },
  // Its clock runs per step (pick, draw, guess…): `defaultSeconds` is only the first one, picking an idea.
  'draw-together': { name: 'Draw together', description: 'A team draws on one paper, everyone in their own part. The other team guesses what it is.',
    howToPlay: 'Pick an idea with your team. Everyone draws in their own part of the paper, at the same time. Then the other team guesses what it is.',
    better: 'none', defaults: DRAW_TOGETHER_DEFAULTS, defaultSeconds: 20 },
  // The result is the distance in tenths of a km (0: spot on, inside the area).
  'where-in-the-world': { name: 'Where in the world?', description: 'Drop a pin on the map where you think the answer is.',
    howToPlay: 'Spin the globe or drag the map, pinch or use + and − to zoom, and tap to drop your pin. Drag it to fine-tune, then lock in. Until time is up, Move my pin unlocks it. The closer you are, the more points.',
    better: 'lower', closeness: { unit: 'km', perUnit: 10, max: 20_016, within: 100, scale: 3000, halve: 1500 }, defaults: GEO_DEFAULT_SETTINGS, defaultSeconds: 30 },
};
/** Team games: played in teams unless the scene says otherwise (a new scene gets the game's teams, or teams of its own). */
export const TEAM_MINIGAMES: readonly MinigameKey[] = ['relay-drawing', 'draw-together', 'bus'];
/** Minigames that only work as a team round. Drive the bus can also be played alone (each player their own bus; owner, 12 Dec 2026). */
export const TEAM_ONLY_MINIGAMES: readonly MinigameKey[] = ['relay-drawing', 'draw-together'];
/** Minigames always played alone, also in a team game (each player for themselves). */
export const SOLO_MINIGAMES: readonly MinigameKey[] = ['draw-the-graph', 'heads-or-tails', 'red-or-black-roulette', 'undercover', 'brick-rally'];
/** Games that require a host or shared display, unavailable in phone-only Arcade lobbies. */
export const SHARED_SCREEN_MINIGAMES: readonly MinigameKey[] = ['count-the-dots', 'draw-the-graph', 'heads-or-tails', 'red-or-black-roulette', 'where-in-the-world'];
export const isSharedPrediction = (game: string) => game === 'heads-or-tails' || game === 'red-or-black-roulette';

/** Settings for a minigame, or null when they do not fit it. */
export function parseMinigameSettings(game: string, settings: unknown): MinigameSettings | null {
  if (!isMinigameKey(game)) return null;
  const parsed = MinigameSettingsSchemas[game].safeParse(settings ?? MINIGAMES[game].defaults);
  return parsed.success ? parsed.data : null;
}

/** A distance in whole km with thousands separators (“1,719”), under 10 km with one decimal (“6.4”). */
export const formatKm = (km: number) => km < 10 && km > 0 ? km.toFixed(1).replace(/\.0$/, '') : Math.round(km).toLocaleString('en-US');

/** A result in words, for screens: "231 ms", "57 taps", "0.12 s off", "Door 2". */
export function formatMinigameResult(game: MinigameKey, value: number | null, settings: MinigameSettings): string {
  if (value === null) return game === 'reaction' ? 'False start' : game === 'hangman' ? 'Hanged' : 'No result';
  if (game === 'reaction') return `${value} ms`;
  if (game === 'speed-run' || game === 'brick-rally') return `${(value / 1000).toFixed(2)} s`;
  if (game === 'clap-beat') return `${value} ${value === 1 ? 'beat' : 'beats'}`;
  if (game === 'tap-race') return `${value} ${value === 1 ? 'tap' : 'taps'}`;
  if (game === 'stop-clock') { const off = Math.abs(value - (settings as MinigameSettings<'stop-clock'>).targetMs) / 1000; return `${(value / 1000).toFixed(2)} s · ${off.toFixed(2)} s off`; }
  if (game === 'perfect-circle') return `${(value / 10).toFixed(1)}% round`;
  if (game === 'cut-the-line') return `${value / 10} percentage points off`;
  if (game === 'match-the-angle') return `${value / 10}° off`;
  if (game === 'count-the-dots') return `${value} off`;
  if (game === 'draw-the-graph') return `${(value / 100).toFixed(1)}% off`;
  if (game === 'heads-or-tails') return COIN_SIDES[value] === 'heads' ? 'Heads' : 'Tails';
  if (game === 'red-or-black-roulette') return value === 0 ? 'Free pick' : `Bet ${value}`;
  if (game === 'relay-drawing') return `${value} ${value === 1 ? 'vote' : 'votes'}`;
  if (game === 'bus') return `${value} ${value === 1 ? 'sip' : 'sips'}`;
  if (game === 'majority') return value === 0 ? 'Left' : 'Right';
  if (game === 'hangman') return `${value} wrong`;
  if (game === 'where-in-the-world') return value === 0 ? 'Spot on' : `${formatKm(value / 10)} km off`;
  if (game === 'undercover') return UNDERCOVER_ROLES[value] === 'white' ? 'Mr. White' : UNDERCOVER_ROLES[value] === 'undercover' ? 'Undercover' : 'Civilian';
  return `Door ${value + 1}`;
}

// ---------- Drive the bus ----------
export const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'] as const;
export type Suit = typeof SUITS[number];
// A playing card: rank 2–14 (11 jack, 12 queen, 13 king, 14 ace).
export const PlayingCardSchema = z.object({ rank: z.number().int().min(2).max(14), suit: z.enum(SUITS) }).strict();
export type PlayingCard = z.infer<typeof PlayingCardSchema>;
// The four rounds and what a team may guess in each.
export const BUS_GUESSES = [['red', 'black'], ['higher', 'lower'], ['inside', 'outside'], [...SUITS]] as const;
/** Round 4's extra guess, offered only when a rainbow is still possible (see `busRainbowOpen`). */
export const BUS_RAINBOW = 'rainbow';
export type BusGuess = typeof BUS_GUESSES[number][number] | typeof BUS_RAINBOW;
export const BusGuessSchema = z.enum(['red', 'black', 'higher', 'lower', 'inside', 'outside', ...SUITS, BUS_RAINBOW]);
/**
 * Whether a guess about card `round` is right, given the cards before it. Equal is wrong:
 * the same rank is neither higher nor lower, and a card on the edge is neither inside nor outside.
 */
export function busGuessRight(round: number, guess: BusGuess, cards: PlayingCard[]): boolean {
  const card = cards[round]!;
  if (round === 0) return (guess === 'red') === (card.suit === 'hearts' || card.suit === 'diamonds');
  if (round === 1) { const first = cards[0]!.rank; return guess === 'higher' ? card.rank > first : card.rank < first; }
  if (round === 2) { const low = Math.min(cards[0]!.rank, cards[1]!.rank); const high = Math.max(cards[0]!.rank, cards[1]!.rank);
    return guess === 'inside' ? card.rank > low && card.rank < high : card.rank < low || card.rank > high; }
  return guess === BUS_RAINBOW ? isRainbow(cards) : card.suit === guess;
}
/** A rainbow: four cards of four different suits. */
export const isRainbow = (cards: PlayingCard[]) => cards.length === 4 && new Set(cards.map(card => card.suit)).size === 4;
/** Whether round 4 offers *Rainbow*: the rule is on and the first three cards are three different suits. */
export const busRainbowOpen = (cards: PlayingCard[], settings: { rainbow?: boolean | undefined }) =>
  settings.rainbow !== false && cards.length >= 3 && new Set(cards.slice(0, 3).map(card => card.suit)).size === 3;
// What Drive the bus shows of a team: its cards so far (only those guessed), its guesses, right or wrong, its sips (its own wrong
// guesses plus `extra` from other teams' rainbows), and whether its own cards made a rainbow.
export const BusViewSchema = z.object({ cards: z.array(PlayingCardSchema), guesses: z.array(BusGuessSchema), right: z.array(z.boolean()), sips: z.number().int().min(0),
  extra: z.number().int().min(0).optional(), rainbow: z.boolean().optional() }).strict();
export type BusView = z.infer<typeof BusViewSchema>;

// The illustration prompts are public. The server assigns each team a secret index into this list.
export const ANIMATION_WORDS = ['rocket', 'turtle', 'volcano', 'skateboard', 'octopus', 'snowman', 'helicopter', 'frog', 'waterfall', 'train', 'robot', 'balloon'] as const;

// ---------- step games ----------
/**
 * Minigames played step by step, each step a choice (Drive the bus, Lucky doors…). One engine runs
 * them all (apps/server/src/minigames/shared/steps): a game plugs in its rules; playing, how a team decides,
 * saving, ranking and points are shared. A side plays: a team in a team round, else each player.
 */
export const STEP_MINIGAMES: readonly MinigameKey[] = ['bus', 'lucky-doors', 'majority', 'speed-run', 'hangman'];
export const isStepMinigame = (game: string) => (STEP_MINIGAMES as readonly string[]).includes(game);
/**
 * How a team decides each move (a scene setting): anyone in the team taps it; the team votes (each
 * member once, within the vote time; who does not vote is not counted); or the captain decides
 * (a team without a captain gets one at random).
 */
export const TEAM_DECIDES = ['anyone', 'vote', 'captain'] as const;
export type TeamDecides = typeof TEAM_DECIDES[number];
// A side on screens: the game's own view of it (public parts only), the step it is at, the options now
// (null when done), its result once done (not for a secret choice), its captain, and in a team vote when
// it ends, who has voted and (for the team itself) the count per option.
export const StepSideViewSchema = z.object({
  teamId: z.string().uuid().nullable(), playerId: z.string().uuid().nullable(), name: z.string(),
  step: z.number().int().min(0), options: z.array(z.string()).nullable(), result: z.number().int().nullable(),
  captainId: z.string().uuid().nullable(), voteEndsAt: z.string().datetime().nullable(),
  votes: z.array(z.object({ option: z.string(), count: z.number().int().min(0) }).strict()), voters: z.array(z.string().uuid()),
  view: z.unknown(),
  // What only the side's own phones get (Galgje: its letters); absent for everyone else, the host and the shared screen
  // until the round is revealed (then every screen gets every side's, for the arcade's result page).
  own: z.unknown().optional(),
}).strict();
export type StepSideView = z.infer<typeof StepSideViewSchema>;
/** A step game's progress as one screen sees it: how teams decide, and every side. */
export const StepsViewSchema = z.object({ decides: z.enum(TEAM_DECIDES), sides: z.array(StepSideViewSchema) }).strict();
export type StepsView = z.infer<typeof StepsViewSchema>;
// What Lucky doors shows of a side: the door it picked (the points behind the doors stay secret until the reveal).
export const DoorsViewSchema = z.object({ picked: z.number().int().min(0).nullable() }).strict();

/** What a phone sends: one number whose meaning depends on the minigame (see the catalog). */
// `stroke`: the circle drawn in Perfect circle (scored by the server); `teamId`: the team voted for in Pass the pencil.
// `rainbow`: Drive the bus, the team's cards made a rainbow (the other teams drink).
export const MinigameValueSchema = z.object({ kind: z.literal('minigame'), value: z.number().int().min(0).max(600_000), early: z.literal(true).optional(), rainbow: z.literal(true).optional(),
  stroke: z.array(z.number().int().min(0).max(1000)).min(2).max(800).optional(), teamId: z.string().uuid().optional(),
  // The server records the original cut (or angle) here, in tenths, and puts its distance from the target in value (tenths too).
  cut: CutGuessSchema.optional(),
  angle: AngleGuessSchema.optional(), dotGuess: DotGuessSchema.optional(), graphLine: GraphLineSchema.optional(),
  // Roulette: the bets (value holds their total stake).
  bets: RouletteTableBetsSchema.optional(),
  // Undercover: written by the server when the game ends; `value` is the role's place in UNDERCOVER_ROLES, `won` marks the winning side.
  won: z.literal(true).optional(), brickTrace: BrickTraceSchema.optional(),
  // Brick Rally not cleared (`early` with a trace): the server replays the run and keeps the field as it was left.
  bricks: BrickFieldSchema.optional(),
  // Clap the beat: which beats were hit (0 is the first); `value` stays their number.
  beats: ClapHitsSchema.optional(),
  // Where in the world?: the pin (the server puts its distance from the answer in value, in tenths of a km).
  pin: GeoPointSchema.optional(),
  // The other map games (modes.ts): the tapped country, the taps, the painting, the number, and what the server read in them.
  geo: GeoPlayValueSchema.optional(),
  // Where in the world?: a pin dropped or moved but not locked in (page 48: it still counts when time is up, but the
  // screens' “locked in” and the round's “everyone is in” leave it out). Sent again without it by Lock in.
  open: z.literal(true).optional(),
  // Where in the world? with fog of war: how many times this phone tapped the fog (Taps cost points, page 43).
  taps: z.number().int().min(0).max(999).optional(),
  // Where in the world?: when Lock in was pressed on a phone without a connection (page 48, board 12). The pin then counts
  // when it arrives after time is up but before the reveal, if this moment was before time was up.
  lockedAt: z.string().datetime().optional() }).strict();

/** Whether a sent answer counts as “in” (answered, locked in): everything except a map pin that is only dropped. */
export function answerIsIn(value: unknown): boolean {
  return !(value && typeof value === 'object' && (value as { open?: unknown }).open === true);
}

/** The minigame as a screen sees it while it runs. Never contains secret parts (which door hides what). */
export const PublicMinigameSchema = z.object({
  game: z.enum(MINIGAME_KEYS as [MinigameKey, ...MinigameKey[]]), settings: z.record(z.string(), z.unknown()),
  // Server time: when the countdown ends and play begins (null while teams are being made), and for a reaction duel, when GO shows.
  startsAt: z.string().datetime().nullable(), goAt: z.string().datetime().nullable(),
  cutTarget: CutTargetSchema.optional(),
  // Equal results are settled by who submitted first (said under "how to play").
  tiebreak: z.literal('faster').optional(),
  // Points by closeness instead of by place (said under "how to play").
  scoring: MinigameScoringSchema.optional(),
  // A team round: how the members' results make the team's (boards MgTvTeamPlay, MgPhoneTeam: “Team score = the average…”).
  teamResult: z.enum(['best', 'average', 'total']).optional(),
  // Points by place (1st, 2nd, 3rd…, in thousandths) for the intro's chip (game kit); absent for games scored otherwise.
  placesMilli: z.array(z.string().regex(/^\d{1,15}$/)).max(12).optional(),
  angleTarget: AngleSchema.optional(),
  // Where in the world?: the area while guessing, when the round shows it (the answer itself stays on the server).
  geoArea: GeoAnswerSchema.optional(),
  // Where in the world? with several places: which place this is (Place 2 of 8).
  geoPlace: z.strictObject({ index: z.number().int().min(0), count: z.number().int().min(1) }).optional(),
  // The place's name, when its name is the clue (a pack place: in every language).
  geoClue: z.strictObject({ name: z.string().max(120), names: z.partialRecord(z.enum(['en', 'nl', 'de', 'ro']), z.string().max(120)).optional() }).optional(),
  // Only the host's view: the place coming up when drawn live, with Draw another (page 43, board 10).
  geoNext: z.strictObject({ index: z.number().int().min(0), count: z.number().int().min(1), answer: GeoAnswerSchema, pack: z.enum(PLACE_PACKS), level: z.enum(PACK_LEVELS),
    kind: z.enum(PLACE_KINDS), used: z.array(z.partialRecord(z.enum(['en', 'nl', 'de', 'ro']), z.string().max(120))).max(12) }).optional(),
  // A player's own photo (page 42): whose it is (now or on the reveal, as the scene says), and to its owner `geoOwn`.
  geoBy: z.string().uuid().optional(),
  // Street view (page 45): the owner's Mapillary client token, for the viewer on a screen that shows the street.
  geoStreetToken: z.string().max(300).optional(),
  geoOwn: z.literal(true).optional(),
  // Joined while this place was played (page 48, board 03): `in` with 10 seconds or more left (they play it), `wait` otherwise.
  geoJoin: z.enum(['in', 'wait']).optional(),
  // Players in the room who are not in this place (they joined too late for it): “joined just now” on the reveal.
  geoLate: z.array(z.string().uuid()).max(512).optional(),
  // A team round, only to the team's own members: the teammates' pins while guessing (page 48, board 08).
  geoTeam: z.array(z.strictObject({ playerId: z.string().uuid(), pin: GeoPointSchema, locked: z.boolean() })).max(64).optional(),
  // The other map games (page 44). Whose flag?: the flag's address (by the run, so it does not name the country).
  geoFlag: z.string().regex(/^\/api\/geo\/flags\/[0-9a-f-]{36}$/).optional(),
  // Whose shape?: the outline as a picture (an SVG path in a 1000 × 1000 box, without latitudes or longitudes).
  geoShape: z.string().max(60_000).optional(),
  // Neighbours: the country whose neighbours are tapped (it is the question).
  geoCountry: z.string().regex(/^[A-Z0-9]{3}$/).optional(),
  // Which way?: where the arrow points before a player moves it (degrees from north); never near the right way.
  geoArrow: z.number().min(0).lt(360).optional(),
  // Draw the border: the two countries (that is the question; the border between them is in the map's own shapes).
  geoBorder: z.tuple([z.string().regex(/^[A-Z0-9]{3}$/), z.string().regex(/^[A-Z0-9]{3}$/)]).optional(),
  // Where & how many: the number's question and how it is guessed (never the number).
  geoCount: z.strictObject({ question: z.string().max(200), scale: z.enum(['log', 'degrees', 'clock']), step: z.union([z.literal(2), z.literal(10)]), source: z.string().max(120).optional(),
    missing: z.literal(true).optional() }).optional(),
  // Only the host's view: this place and the places to come, with what Swap and Remove may do (page 48, board 13).
  geoPlaces: z.strictObject({
    current: GeoPlaceViewSchema, coming: z.array(GeoPlaceViewSchema).max(MAX_GEO_PLACES), live: z.boolean(), skippable: z.boolean(),
    // Street view is the clue now (Photo for everyone may switch it to the still photo, page 48 board 14).
    street: z.boolean().optional(),
  }).optional(),
  graph: GraphRoundViewSchema.optional(),
  dots: z.object({ guessAt: z.string().datetime(), pattern: DotPatternSchema.optional() }).strict().optional(),
  // Pass the pencil: the turns, who draws when, each team's parts so far (everyone may watch), and when voting starts.
  // A team step game (Drive the bus…): how teams decide, and every team's progress.
  steps: StepsViewSchema.nullable().optional(),
  // Undercover: the table everyone sees, and this phone's own word (never another's).
  undercover: z.object({ view: UndercoverViewSchema, own: UndercoverOwnSchema.optional() }).strict().optional(),
  // Draw together: what this screen may see of the round now (the server leaves out what is still secret).
  together: DrawTogetherViewSchema.optional(),
  relay: z.object({ guessUntil: z.string().datetime().optional(), animation: z.object({ prompt: z.number().int().min(0).max(ANIMATION_WORDS.length - 1), targetTeamId: z.string().uuid().nullable() }).strict().optional(), turns: z.number().int().min(1), voteAt: z.string().datetime().nullable(),
    teams: z.array(z.object({ teamId: z.string().uuid(), name: z.string(), word: z.number().int().min(0).max(ANIMATION_WORDS.length - 1).optional(), drawers: z.array(z.string().uuid()), parts: z.array(z.object({ turn: z.number().int().min(0), assetId: z.string().uuid() }).strict()) }).strict()) }).strict().nullable(),
}).strict();
/** After the reveal: everyone's result and place, and for lucky doors what was behind each door. */
export const MinigameRevealSchema = z.object({
  kind: z.literal('minigame'), game: z.enum(MINIGAME_KEYS as [MinigameKey, ...MinigameKey[]]),
  entries: z.array(z.object({ playerId: z.string().uuid().nullable(), teamId: z.string().uuid().nullable(), value: z.number().int().nullable(), place: z.number().int().min(1).nullable(),
    stroke: z.array(z.number().int()).optional(), cut: CutGuessSchema.optional(), angle: AngleGuessSchema.optional(), dotGuess: DotGuessSchema.optional(), graphLine: GraphLineSchema.optional(), graphHue: GraphHueSchema.optional(), bets: RouletteTableBetsSchema.optional(), pin: GeoPointSchema.optional(), geo: GeoPlayValueSchema.optional(),
    bricks: BrickFieldSchema.optional(), beats: ClapHitsSchema.optional() }).strict()),
  doorsMilli: z.array(Milli).nullable(), graph: GraphDataSchema.optional(), word: z.string().max(30).optional(), undercover: UndercoverRevealSchema.optional(), dotCount: z.number().int().positive().optional(), coin: CoinSideSchema.optional(), roulette: RoulettePocketSchema.optional(),
  // Roulette: this game's earlier spins, newest first (the shared screen's last numbers).
  recentPockets: z.array(RoulettePocketSchema).max(7).optional(),
  dotReveal: z.strictObject({ pattern: DotPatternSchema, startedAt: z.string().datetime() }).optional(),
  // Where in the world?: the answer, once revealed.
  geoAnswer: GeoAnswerSchema.optional(),
  // The other map games: the country's code (flag, shape, neighbours) and Where & how many's real number, once revealed.
  geoCode: z.string().regex(/^[A-Z0-9]{3}$/).optional(),
  geoNumber: z.strictObject({ value: z.number().finite(), source: z.string().max(120).optional() }).optional(),
}).strict();
