import { z } from 'zod';
import { CoinSideSchema } from './minigames/heads-or-tails/coin.js';
import type { SessionView } from './game.js';
import { EconomySchema, PackItemViewSchema, PackSetViewSchema } from './packs.js';

/**
 * Side games: played on a player's own phone while waiting (lobby, between
 * rounds, after answering). Play chips only, never money. The server decides
 * every card, reel and pack; phones only show the outcome. Side games pause
 * whenever the game needs the player, and the host can switch them off.
 */
export const SIDE_GAMES = ['slots', 'blackjack', 'packs', 'heads-or-tails', 'red-or-black-roulette'] as const;
export type SideGame = typeof SIDE_GAMES[number];
export const SIDE_GAME_NAMES: Record<SideGame, string> = { slots: 'Slot machine', blackjack: 'Blackjack', packs: 'Packs', 'heads-or-tails': 'Heads or Tails', 'red-or-black-roulette': 'Roulette' };

/** A broke player can take a refill; refills are counted on the leaderboard. */
export const REFILL_CHIPS = 500;
export const REFILL_BELOW = 10;
export const BETS = [10, 25, 50, 100] as const;
const BetSchema = z.union(BETS.map(bet => z.literal(bet)) as [z.ZodLiteral<10>, z.ZodLiteral<25>, z.ZodLiteral<50>, z.ZodLiteral<100>]);

// Slot machine: three reels, each symbol with the same chance on every reel.
// Pays (total returned, bet included) for three of a kind; any two cherries return the bet.
export const SLOT_SYMBOLS = [
  { key: 'cherry', emoji: '🍒', weight: 30, pays: 10 },
  { key: 'lemon', emoji: '🍋', weight: 25, pays: 12 },
  { key: 'bell', emoji: '🔔', weight: 20, pays: 15 },
  { key: 'star', emoji: '⭐', weight: 13, pays: 40 },
  { key: 'diamond', emoji: '💎', weight: 8, pays: 100 },
  { key: 'seven', emoji: '7️⃣', weight: 4, pays: 500 },
] as const;
export type SlotSymbol = typeof SLOT_SYMBOLS[number]['key'];
export const SLOT_WEIGHT_TOTAL = SLOT_SYMBOLS.reduce((sum, symbol) => sum + symbol.weight, 0);
export const TWO_CHERRIES_PAYS = 1;
export function slotMultiplier(reels: readonly SlotSymbol[]): number {
  if (reels[0] === reels[1] && reels[1] === reels[2]) return SLOT_SYMBOLS.find(symbol => symbol.key === reels[0])!.pays;
  return reels.filter(reel => reel === 'cherry').length === 2 ? TWO_CHERRIES_PAYS : 0;
}
/**
 * The slot machine's odds, worked out from SLOT_SYMBOLS (the odds sheet, board 52): how often each line comes, how often
 * a spin wins (three of a kind; two cherries only give the bet back) and how many chips of every 100 put in come back.
 */
export function slotOdds() {
  const chance = (weight: number) => weight / SLOT_WEIGHT_TOTAL;
  const cherry = chance(SLOT_SYMBOLS.find(symbol => symbol.key === 'cherry')!.weight);
  const lines = [
    { key: 'two-cherries', symbols: ['cherry', 'cherry'] as SlotSymbol[], pays: TWO_CHERRIES_PAYS, chance: 3 * cherry ** 2 * (1 - cherry) },
    ...SLOT_SYMBOLS.map(symbol => ({ key: symbol.key, symbols: [symbol.key, symbol.key, symbol.key] as SlotSymbol[], pays: symbol.pays as number, chance: chance(symbol.weight) ** 3 })),
  ];
  const win = lines.filter(line => line.pays > 1).reduce((sum, line) => sum + line.chance, 0);
  const back = lines.reduce((sum, line) => sum + line.chance * line.pays, 0);
  return { lines, win, back, winOneIn: Math.round(1 / win), backOfHundred: Math.round(back * 100) };
}

// Packs: each pack holds PACK_SIZE items drawn by rarity. The sets, their prices, items and chances are the
// owner's settings (packs.ts; Admin → Chips & packs).
export const PACK_SIZE = 4;

// Blackjack (Holland Casino's rules, owner 24 Dec 2026): six decks shuffled for every hand, the dealer's second card
// comes after you (no hidden card), the dealer stands on all 17s, blackjack pays 3 to 2, double on a hard 9, 10 or 11
// (also after a split), split two cards of the same value up to four hands (split aces get one card each), and the
// dealer's blackjack takes only the first bet. No insurance, surrender or side bets. A hand dealt before this change
// finishes by the old rules (an endless shoe, a hidden card, double on any two cards, no split).
export const CardSchema = z.number().int().min(0).max(51);
export const cardRank = (card: number) => card % 13; // 0 = ace, 10 = jack, 11 = queen, 12 = king
export const cardSuit = (card: number) => Math.floor(card / 13);
export function handTotal(cards: readonly number[]): { total: number; soft: boolean } {
  let total = 0; let aces = 0;
  for (const card of cards) { const rank = cardRank(card); if (rank === 0) { aces++; total += 11; } else total += Math.min(rank + 1, 10); }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
export const BLACKJACK_OUTCOMES = ['blackjack', 'win', 'lose', 'push', 'bust'] as const;
/** Most hands one round can be split into. */
export const BLACKJACK_MAX_HANDS = 4;
/** One of your hands: its cards, what is on it (the bet, doubled once), and once settled its result. */
export const BlackjackHandSchema = z.object({
  cards: z.array(CardSchema), total: z.number().int(), bet: z.number().int().min(0), doubled: z.boolean(),
  outcome: z.enum(BLACKJACK_OUTCOMES).nullable(), payout: z.number().int().min(0),
}).strict();
export type BlackjackHand = z.infer<typeof BlackjackHandSchema>;
export const BlackjackViewSchema = z.object({
  // `bet`: everything put in this round (0 for a hand played just for fun, chips off); `payout`: everything paid back.
  // `player`, `playerTotal` and `canDouble` are the hand being played (the last one once over), for phones that know one hand.
  roundId: z.uuid(), step: z.number().int().min(0), bet: z.number().int().min(0),
  player: z.array(CardSchema), dealer: z.array(CardSchema.nullable()), playerTotal: z.number().int(), dealerTotal: z.number().int().nullable(),
  outcome: z.enum(BLACKJACK_OUTCOMES).nullable(), payout: z.number().int().min(0), canDouble: z.boolean(),
  // The new rules (left out on a hand dealt before them): every hand, which one is played, and whether it can be split.
  hands: z.array(BlackjackHandSchema).min(1).max(BLACKJACK_MAX_HANDS).optional(), active: z.number().int().min(0).optional(), canSplit: z.boolean().optional(),
  // What doubling or splitting puts in (the first bet).
  extraBet: z.number().int().min(0).optional(),
}).strict();
export type BlackjackView = z.infer<typeof BlackjackViewSchema>;

// Requests. Every go carries an id chosen by the phone: a retried request is the same go.
export const SlotSpinSchema = z.object({ roundId: z.uuid(), bet: BetSchema }).strict();
const ChanceBet = { roundId: z.uuid(), bet: z.union([z.literal(0), BetSchema]) };
export const CoinFlipSchema = z.object({ ...ChanceBet, guess: CoinSideSchema }).strict();
/** Opening a pack of one set (`setId`); the round ID makes a retried open count once. */
export const PackOpenSchema = z.object({ roundId: z.uuid(), setId: z.uuid(), preview: z.literal(true).optional() }).strict();
export const BlackjackStartSchema = z.object({ roundId: z.uuid(), bet: BetSchema }).strict();
/** `step` is the hand's step the phone saw: a repeated move does nothing twice. */
export const BlackjackMoveSchema = z.object({ roundId: z.uuid(), step: z.number().int().min(0).max(100), move: z.enum(['hit', 'stand', 'double', 'split']) }).strict();

export const SlotResultSchema = z.object({ roundId: z.uuid(), reels: z.array(z.enum(SLOT_SYMBOLS.map(symbol => symbol.key) as [SlotSymbol, ...SlotSymbol[]])).length(3), bet: z.number().int(), payout: z.number().int().min(0), balance: z.number().int() }).strict();
export type SlotResult = z.infer<typeof SlotResultSchema>;
export const CoinResultSchema = z.object({ roundId: z.uuid(), guess: CoinSideSchema, coin: CoinSideSchema,
  bet: z.number().int().min(0), payout: z.number().int().min(0), balance: z.number().int() }).strict();
export type CoinResult = z.infer<typeof CoinResultSchema>;
export const PackResultSchema = z.object({ roundId: z.uuid(), items: z.array(z.string()).length(PACK_SIZE), balance: z.number().int(), god: z.boolean().optional(), collected: z.boolean().optional() }).strict();
export type PackResult = z.infer<typeof PackResultSchema>;
export const BlackjackResultSchema = z.object({ hand: BlackjackViewSchema, balance: z.number().int() }).strict();

export const WalletSchema = z.object({
  // `chips`: the host allows the chip games (slot machine, blackjack, packs) and stakes; off, only challenges for fun.
  enabled: z.boolean(), chips: z.boolean(), paused: z.boolean(),
  account: z.enum(['person', 'guest']), balance: z.number().int(), canRefill: z.boolean(), refills: z.number().int().min(0),
  collection: z.array(z.object({ itemKey: z.string(), count: z.number().int().min(1) }).strict()),
  // The pack sets on sale, the items this wallet has from elsewhere (other or retired sets), and the chip settings.
  packSets: z.array(PackSetViewSchema), otherItems: z.array(PackItemViewSchema), economy: EconomySchema,
  blackjack: BlackjackViewSchema.nullable(),
}).strict();
export type Wallet = z.infer<typeof WalletSchema>;
export const GamblerRowSchema = z.object({
  name: z.string(), playerId: z.uuid().nullable(), person: z.boolean(),
  balance: z.number().int(), wagered: z.number().int().min(0), won: z.number().int().min(0), biggestWin: z.number().int().min(0), refills: z.number().int().min(0),
}).strict();
export type GamblerRow = z.infer<typeof GamblerRowSchema>;
/** This room's gamblers, and everyone with an account across all games. */
export const GamblingBoardSchema = z.object({ room: z.array(GamblerRowSchema), allTime: z.array(GamblerRowSchema) }).strict();
export type GamblingBoard = z.infer<typeof GamblingBoardSchema>;

/**
 * Whether the game needs this player right now; side games pause while it does.
 * Needed: an open round they can still answer (or a minigame, a vote, picking
 * teams themselves), but not show-only scenes, closed rounds, or once answered.
 */
export function playerNeeded(view: SessionView, selfId: string | null): boolean {
  const stage = view.stage;
  if (view.status !== 'RUNNING' || !stage || !selfId) return false;
  if (stage.kind === 'duel' && stage.duel?.contest.kind === 'game' && stage.duel.contest.game === 'eight-ball'
    && stage.status === 'CLOSED' && !stage.revealed) return stage.duel.practicePlayerId === selfId || (stage.duel.duelistIds?.includes(selfId) ?? false);
  if (stage.status !== 'ACTIVE') return false;
  if (stage.kind === 'info' || stage.kind === 'scoreboard' || stage.kind === 'answers') return false;
  if (stage.teams?.forming) return stage.teams.formation === 'players';
  // A Pick teams scene asks nothing more once the teams are confirmed.
  if (stage.kind === 'teams') return false;
  if (stage.kind === 'route') return stage.route?.canVote === true && !view.ownSubmission;
  // Who wrote this?: everyone guesses, except the author of the card on show.
  if (stage.kind === 'whowrote') return !stage.whoWrote?.own && !view.ownSubmission;
  if (stage.kind === 'aboutplayer') return !stage.aboutPlayer?.own && !view.ownSubmission;
  if (stage.kind === 'mostlikely') return Boolean(stage.mostLikely) && !view.ownSubmission;
  if (stage.kind === 'challenge' || stage.kind === 'quizboard') return true;
  if (stage.teams && stage.teams.answers === 'captain') {
    const own = stage.teams.ownTeamIndex === null ? null : stage.teams.teams.find(team => team.index === stage.teams!.ownTeamIndex);
    if (own?.captainId !== selfId) return false;
  }
  return !view.ownSubmission;
}
