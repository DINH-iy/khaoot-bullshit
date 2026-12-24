import { z } from 'zod';
import { BRICK_COLUMNS, BRICK_ROWS, BrickLivesSchema, BrickMapSchema, BrickTimerSchema, BrickTraceSchema } from './minigames/brick-rally/brick-rally.js';
import { BATTLE_KINDS, BATTLE_UNITS, BattleTextsSchema, BattleValueSchema, TERRITORY_MAPS } from './geo/territory.js';
import { GeoPointSchema } from './minigames/where-in-the-world/geo.js';
import { POOL_MAX_SHOTS, PoolBallBehaviorSchema, PoolBoardSchema, PoolFrameSchema, PoolFeltSchema, PoolShotSchema, PoolShotSecondsSchema, PoolStartSchema, PoolTimeoutSchema } from './minigames/eight-ball/pool.js';

/**
 * Head-to-head games: two players, one board. Used by the duel scene (the two
 * duelists play while everyone bets) and by challenges on the phones. Each game
 * is a plug-in: an entry here (name, settings, moves, what a phone sees), one
 * rules module on the server and one board on the phone. Nothing else needs to
 * change to add a game. Seat 0 is the challenger (or the first duelist) and
 * moves first; seat 1 is the other player.
 */
export const HEAD_TO_HEAD_KEYS = ['rps', 'tictactoe', 'chess', 'creature-duel', 'eight-ball', 'country-duel'] as const;
export type HeadToHeadKey = typeof HEAD_TO_HEAD_KEYS[number];
export const HeadToHeadKeySchema = z.enum(HEAD_TO_HEAD_KEYS);
export const HEAD_TO_HEAD_GAMES: Record<HeadToHeadKey, { name: string; description: string; howToPlay: string }> = {
  rps: { name: 'Rock paper scissors', description: 'Both pick at once; first to the set number of wins.', howToPlay: 'Pick rock, paper or scissors. Rock beats scissors, scissors beat paper, paper beats rock. A tie is played again.' },
  tictactoe: { name: 'Tic-tac-toe', description: 'Three in a row wins.', howToPlay: 'Take turns placing your mark. Three in a row (across, down or diagonal) wins; a full board is a draw.' },
  'creature-duel': { name: 'Creature duel', description: 'Battle with one creature or a team of three.',
    howToPlay: 'Take turns choosing from three randomly dealt moves. You can switch a living teammate instead. Deplete the other side’s health to win.' },
  chess: { name: 'Chess', description: 'The full game, with every rule.', howToPlay: 'Tap a piece, then where it goes. The first player has white. Checkmate wins; you can also resign.' },
  'eight-ball': { name: '8-ball pool', description: 'Aim, set the power, and clear your balls before the 8.', howToPlay: 'Aim and shoot. Clear your solids or stripes, then sink the 8.' },
  'country-duel': { name: 'Country duel', description: 'Questions about one country; the first to 3 wins.',
    howToPlay: 'Both answer the same question about one country: a choice, a number or a pin. Right beats wrong, the closest number or pin wins the point. The first to 3 wins.' },
};
export const isHeadToHeadKey = (value: unknown): value is HeadToHeadKey => typeof value === 'string' && (HEAD_TO_HEAD_KEYS as readonly string[]).includes(value);

/**
 * The country duel (page 49, boards 23–24): Territory's battle questions about one country drawn from a map, both players
 * at once; right beats wrong, the closest number or pin wins the point, a level question gives none. The answer shows for
 * COUNTRY_DUEL_ANSWER_MS before the next question opens.
 */
export const COUNTRY_DUEL_SECONDS = { min: 10, max: 60 } as const;
export const COUNTRY_DUEL_ANSWER_MS = 5000;

// Settings per game, all with defaults (left out: the defaults).
const SETTINGS = {
  rps: z.object({ firstTo: z.number().int().min(1).max(5) }).strict(),
  tictactoe: z.object({}).strict(),
  chess: z.object({}).strict(),
  'eight-ball': z.object({ ballBehavior: PoolBallBehaviorSchema.optional(), start: PoolStartSchema.optional(), felt: PoolFeltSchema.optional(), shotSeconds: PoolShotSecondsSchema.optional() }).strict(),
  'creature-duel': z.object({ size: z.union([z.literal(1), z.literal(3)]) }).strict(),
  'country-duel': z.object({ map: z.enum(TERRITORY_MAPS), firstTo: z.number().int().min(1).max(5), seconds: z.number().int().min(COUNTRY_DUEL_SECONDS.min).max(COUNTRY_DUEL_SECONDS.max) }).strict(),
} satisfies Record<HeadToHeadKey, z.ZodType>;
export type HeadToHeadSettings<K extends HeadToHeadKey = HeadToHeadKey> = z.infer<typeof SETTINGS[K]>;
export const HEAD_TO_HEAD_DEFAULTS: { [K in HeadToHeadKey]: HeadToHeadSettings<K> } = { rps: { firstTo: 2 }, tictactoe: {}, chess: {}, 'creature-duel': { size: 1 }, 'eight-ball': {},
  'country-duel': { map: 'world', firstTo: 3, seconds: 20 } };
/** A game's settings with its defaults filled in, or null when they do not fit the game. */
export function parseHeadToHeadSettings<K extends HeadToHeadKey>(game: K, raw: unknown): HeadToHeadSettings<K> | null {
  const parsed = SETTINGS[game].safeParse({ ...HEAD_TO_HEAD_DEFAULTS[game], ...(raw && typeof raw === 'object' ? raw : {}) });
  return parsed.success ? parsed.data as HeadToHeadSettings<K> : null;
}

export const CREATURES = ['emberwing', 'reedrunner', 'stormshell', 'moonmoth', 'stonehorn', 'brambletail'] as const;
export const CREATURE_MOVE_KEYS = ['jab', 'surge', 'crush', 'guard', 'mend'] as const;
export const CREATURE_MAX_HP = 24;
const CreatureMove = z.enum(CREATURE_MOVE_KEYS);
const Roster = z.array(z.object({ kind: z.enum(CREATURES), hp: z.number().int().min(0).max(CREATURE_MAX_HP) }).strict()).min(1).max(3);
const CreatureFrame = z.object({
  teams: z.tuple([Roster, Roster]), active: z.tuple([z.number().int().min(0).max(2), z.number().int().min(0).max(2)]),
  last: z.union([CreatureMove, z.literal('switch')]).nullable(),
}).strict();

const Square = z.string().regex(/^[a-h][1-8]$/);
export const RpsPickSchema = z.enum(['rock', 'paper', 'scissors']);
/** One move. Resigning is not a move: it has its own command. */
export const HeadToHeadMoveSchema = z.union([
  PoolShotSchema, PoolTimeoutSchema,
  z.object({ game: z.literal('creature-duel'), pick: z.union([CreatureMove, z.number().int().min(0).max(2)]) }).strict(),
  z.object({ game: z.literal('rps'), pick: RpsPickSchema }).strict(),
  // The country duel: an answer, or (either player, once the question's time is up) a claim that it is over.
  z.strictObject({ game: z.literal('country-duel'), value: BattleValueSchema }),
  z.strictObject({ game: z.literal('country-duel'), timeout: z.literal(true), question: z.number().int().min(1).max(99) }),
  z.object({ game: z.literal('tictactoe'), cell: z.number().int().min(0).max(8) }).strict(),
  z.object({ game: z.literal('chess'), from: Square, to: Square, promotion: z.enum(['q', 'r', 'b', 'n']).optional() }).strict(),
]);
export type HeadToHeadMove = z.infer<typeof HeadToHeadMoveSchema>;

const Seat = z.union([z.literal(0), z.literal(1)]);
export const HeadToHeadOutcomeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('win'), seat: Seat, reason: z.enum(['played', 'resigned']) }).strict(),
  // `agreed`: one player offered a draw and the other took it (chess only).
  z.object({ kind: z.literal('draw'), reason: z.literal('agreed').optional() }).strict(),
]);
export type HeadToHeadOutcome = z.infer<typeof HeadToHeadOutcomeSchema>;
const CountryDuelQuestionSchema = z.strictObject({ kind: z.enum(BATTLE_KINDS), text: BattleTextsSchema, choices: z.array(BattleTextsSchema).max(4).optional(), unit: z.enum(BATTLE_UNITS).optional() });
/** A decided duel question: the question, the right answer, both answers (null: none), how far off (km, or the number's gap) and who won it. */
const CountryDuelAskedSchema = z.strictObject({
  number: z.number().int().min(1).max(99), question: CountryDuelQuestionSchema, source: z.string().max(80).optional(),
  answer: z.union([z.strictObject({ choice: z.number().int() }), z.strictObject({ number: z.number() }), z.strictObject({ at: GeoPointSchema })]),
  values: z.tuple([BattleValueSchema.nullable(), BattleValueSchema.nullable()]), misses: z.tuple([z.number().nullable(), z.number().nullable()]), winner: z.union([z.literal(0), z.literal(1)]).nullable(),
});
export type CountryDuelAsked = z.infer<typeof CountryDuelAskedSchema>;
/**
 * A finished game, move by move, so a phone can play it back (and save it as a
 * video). Kept only as long as the match itself: it goes when the room ends.
 */
export const HeadToHeadReplaySchema = z.discriminatedUnion('game', [
  z.strictObject({ game: z.literal('eight-ball'), frames: z.array(PoolFrameSchema).min(1).max(POOL_MAX_SHOTS + 1), felt: PoolFeltSchema.optional() }),
  z.object({ game: z.literal('creature-duel'), frames: z.array(CreatureFrame).min(1).max(41) }).strict(),
  z.object({ game: z.literal('rps'), rounds: z.array(z.object({ picks: z.tuple([RpsPickSchema, RpsPickSchema]), winner: z.union([z.literal(0), z.literal(1)]).nullable() }).strict()).max(200) }).strict(),
  z.object({ game: z.literal('tictactoe'), moves: z.array(z.number().int().min(0).max(8)).max(9) }).strict(),
  z.strictObject({ game: z.literal('country-duel'), country: z.string().regex(/^[A-Z0-9]{3}$/), questions: z.array(CountryDuelAskedSchema).max(99) }),
  z.object({ game: z.literal('chess'), frames: z.array(z.object({ fen: z.string().max(100), from: Square.nullable(), to: Square.nullable() }).strict()).max(1200) }).strict(),
]);
export type HeadToHeadReplay = z.infer<typeof HeadToHeadReplaySchema>;
/**
 * The board as one phone sees it: never the other player's hidden pick.
 * `turn`: whose move it is (`both` when both pick at once), null when it is over.
 * `seat`: the viewer's seat, null for anyone else.
 */
export const HeadToHeadViewSchema = z.object({
  game: HeadToHeadKeySchema, seat: Seat.nullable(), turn: z.union([Seat, z.literal('both')]).nullable(), outcome: HeadToHeadOutcomeSchema.nullable(),
  // Once the game is over: the whole game, to play back.
  replay: HeadToHeadReplaySchema.nullable(),
  // Chess: the seat that offers a draw, until the other answers or either moves.
  drawOffer: Seat.optional(),
  board: z.discriminatedUnion('game', [
    PoolBoardSchema,
    CreatureFrame.extend({ game: z.literal('creature-duel'), moves: z.array(CreatureMove).max(3), guards: z.tuple([z.boolean(), z.boolean()]) }).strict(),
    z.object({ game: z.literal('rps'), firstTo: z.number().int(), wins: z.tuple([z.number().int(), z.number().int()]), round: z.number().int(),
      picked: z.tuple([z.boolean(), z.boolean()]), yourPick: RpsPickSchema.nullable(),
      last: z.object({ picks: z.tuple([RpsPickSchema, RpsPickSchema]), winner: Seat.nullable() }).strict().nullable() }).strict(),
    z.object({ game: z.literal('tictactoe'), cells: z.array(Seat.nullable()).length(9), line: z.array(z.number().int()).nullable() }).strict(),
    // The country duel: the country, the score, the question being played (never its answer: that comes in `last` once it
    // is decided), `opensInMs` while the last answer still shows, the time left, who answered, this player's own answer.
    z.strictObject({ game: z.literal('country-duel'), map: z.enum(TERRITORY_MAPS), country: z.string().regex(/^[A-Z0-9]{3}$/), firstTo: z.number().int(), wins: z.tuple([z.number().int(), z.number().int()]),
      number: z.number().int().min(0).max(99), question: CountryDuelQuestionSchema.nullable(), seconds: z.number().int(), opensInMs: z.number().int().min(0), leftMs: z.number().int().min(0),
      answered: z.tuple([z.boolean(), z.boolean()]), yourValue: BattleValueSchema.nullable(), last: CountryDuelAskedSchema.nullable() }),
    z.object({ game: z.literal('chess'), fen: z.string().max(100), check: z.boolean(), lastMove: z.object({ from: Square, to: Square }).strict().nullable(),
      // The viewer's legal moves when it is their turn (empty otherwise), so a phone needs no chess rules of its own.
      legal: z.array(z.object({ from: Square, to: Square, promotion: z.boolean() }).strict()), moves: z.number().int().min(0),
      // The moves so far in chess notation (Nf3, O-O…), for the shared screen's move list.
      history: z.array(z.string().max(10)).max(1200).optional() }).strict(),
  ]),
}).strict();
export type HeadToHeadView = z.infer<typeof HeadToHeadViewSchema>;
/** The games where a player may offer a draw. */
export const DRAW_OFFER_GAMES: readonly HeadToHeadKey[] = ['chess'];
/** Offering a draw, or answering the other player's offer. */
export const DrawAnswerSchema = z.enum(['offer', 'accept', 'decline']);
export type DrawAnswer = z.infer<typeof DrawAnswerSchema>;

// Challenges on the phones: one player challenges another in the same room to a
// head-to-head game, optionally for a stake in chips (each puts it in; the winner
// takes both; a draw gives them back). Kept only while the room is on.
export const ChallengeStatusSchema = z.enum(['INVITED', 'PLAYING', 'FINISHED', 'DECLINED', 'CANCELLED']);
export const CHALLENGE_GAMES = [...HEAD_TO_HEAD_KEYS, 'brick-rally'] as const;
export type ChallengeGame = typeof CHALLENGE_GAMES[number];
export const MAX_CHALLENGE_STAKE = 100_000;
export const NewChallengeSchema = z.object({
  challengeId: z.uuid(), opponentId: z.uuid(), game: z.enum(CHALLENGE_GAMES),
  stake: z.number().int().min(0).max(MAX_CHALLENGE_STAKE), settings: z.record(z.string(), z.json()).optional(),
}).strict();
export const ChallengeMoveSchema = z.object({ move: HeadToHeadMoveSchema }).strict();
/** Offering a draw in a challenge, or answering the other player's offer. */
export const ChallengeDrawSchema = z.strictObject({ answer: DrawAnswerSchema });
/** The same game again after a finished one: same game, settings and stake, the one who asks now challenges. */
export const ChallengeRematchSchema = z.strictObject({ challengeId: z.uuid() });
export const BrickChallengeClearSchema = z.strictObject({ brickTrace: BrickTraceSchema });
const BrickChallengeTime = z.number().int().positive().nullable();
const BrickLeft = z.number().int().min(0).max(BRICK_COLUMNS * BRICK_ROWS);
/** A racing phone tells how many bricks it has left, so the other phone can show both players' progress. */
export const BrickChallengeProgressSchema = z.strictObject({ left: BrickLeft });
export const BrickChallengeViewSchema = z.strictObject({
  seat: Seat, map: BrickMapSchema, ready: z.tuple([z.boolean(), z.boolean()]),
  lives: BrickLivesSchema.optional(), timerSeconds: BrickTimerSchema.optional(),
  startsAt: z.iso.datetime().nullable(), deadlineAt: z.iso.datetime().nullable(),
  times: z.tuple([BrickChallengeTime, BrickChallengeTime]), outcome: HeadToHeadOutcomeSchema.nullable(),
  /** Bricks each player still has to clear while they race, as their phones last told it (only shown, never scored). */
  left: z.tuple([BrickLeft.nullable(), BrickLeft.nullable()]).optional(),
});
export type BrickChallengeView = z.infer<typeof BrickChallengeViewSchema>;

const ChallengeDetails = z.strictObject({
  id: z.uuid(), stake: z.number().int().min(0), status: ChallengeStatusSchema,
  challengerId: z.uuid(), opponentId: z.uuid(), mine: z.enum(['challenger', 'opponent']), updatedAt: z.string(),
});
export const ChallengeSchema = z.discriminatedUnion('game', [
  ChallengeDetails.extend({
    game: HeadToHeadKeySchema, view: HeadToHeadViewSchema,
    // The invite shows the chosen rules. The board's starting side can already be randomized.
    poolSettings: SETTINGS['eight-ball'].optional(),
  }),
  ChallengeDetails.extend({ game: z.literal('brick-rally'), view: BrickChallengeViewSchema }),
]);
export type Challenge = z.infer<typeof ChallengeSchema>;
// `chips`: whether challenges in this room may have a stake (else they are for fun only).
export const ChallengeListSchema = z.object({ challenges: z.array(ChallengeSchema), balance: z.number().int(), chips: z.boolean() }).strict();
