import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { BLACKJACK_MAX_HANDS, cardRank, handTotal, SLOT_SYMBOLS, SLOT_WEIGHT_TOTAL, slotMultiplier, type BlackjackHand, type BlackjackView, type SlotSymbol } from '@party/contracts';

// Every bit of chance in the side games is drawn here, on the server, with a
// cryptographic random source. `draw` is replaceable only so tests can fix outcomes.
export type Draw = (below: number) => number;
export const secure: Draw = below => randomInt(below);

function weighted<T>(items: readonly T[], weight: (item: T) => number, draw: Draw): T {
  const total = items.reduce((sum, item) => sum + weight(item), 0);
  let at = draw(total);
  for (const item of items) { at -= weight(item); if (at < 0) return item; }
  return items[items.length - 1]!;
}

export function spinReels(draw: Draw = secure): SlotSymbol[] {
  return [0, 1, 2].map(() => weighted(SLOT_SYMBOLS, symbol => symbol.weight, draw).key);
}
/** Expected return of one spin per chip bet (1 = all back on average); checked by tests. */
export function slotReturn(): number {
  let expected = 0; const chance = (key: SlotSymbol) => SLOT_SYMBOLS.find(symbol => symbol.key === key)!.weight / SLOT_WEIGHT_TOTAL;
  for (const a of SLOT_SYMBOLS) for (const b of SLOT_SYMBOLS) for (const c of SLOT_SYMBOLS)
    expected += chance(a.key) * chance(b.key) * chance(c.key) * slotMultiplier([a.key, b.key, c.key]);
  return expected;
}

// Packs are drawn in pack-sets.ts (drawPack), from the set the player chose.

// Blackjack before 24 Dec 2026 (a hand dealt then finishes by these rules). Cards come from an endless shuffled shoe
// (every card drawn fresh), so nothing about future cards is stored. The dealer's hidden card lives only in the
// server-side state until the hand ends.
export const HandStateSchema = z.object({ player: z.array(z.number().int().min(0).max(51)), dealer: z.array(z.number().int().min(0).max(51)), doubled: z.boolean() }).strict();
export type HandState = z.infer<typeof HandStateSchema>;
export type Outcome = NonNullable<BlackjackView['outcome']>;
const card = (draw: Draw) => draw(52);
const natural = (cards: number[]) => cards.length === 2 && handTotal(cards).total === 21;

export function deal(draw: Draw = secure): HandState {
  return { player: [card(draw), card(draw)], dealer: [card(draw), card(draw)], doubled: false };
}
/** The dealer draws to 17 or more (standing on soft 17). */
function dealerPlays(state: HandState, draw: Draw): HandState {
  const dealer = [...state.dealer];
  while (handTotal(dealer).total < 17) dealer.push(card(draw));
  return { ...state, dealer };
}
/** The result of a finished hand, or null while the player is still to act. */
export function outcomeOf(state: HandState, standing: boolean): Outcome | null {
  const player = handTotal(state.player).total;
  if (natural(state.player) || natural(state.dealer)) {
    if (natural(state.player) && natural(state.dealer)) return 'push';
    return natural(state.player) ? 'blackjack' : 'lose';
  }
  if (player > 21) return 'bust';
  if (!standing) return null;
  const dealer = handTotal(state.dealer).total;
  return dealer > 21 || player > dealer ? 'win' : player === dealer ? 'push' : 'lose';
}
/** Chips returned for a finished hand: 3 to 2 for blackjack, 1 to 1 for a win, the bet back on a push. */
export function payoutFor(outcome: Outcome | null, bet: number): number {
  return outcome === 'blackjack' ? Math.floor(bet * 2.5) : outcome === 'win' ? bet * 2 : outcome === 'push' ? bet : 0;
}
/** Applies a move. Standing (or doubling) lets the dealer play; the hand then ends. */
export function move(state: HandState, action: 'hit' | 'stand' | 'double', draw: Draw = secure): { state: HandState; outcome: Outcome | null } {
  if (action === 'stand') { const done = dealerPlays(state, draw); return { state: done, outcome: outcomeOf(done, true) }; }
  const next: HandState = { ...state, player: [...state.player, card(draw)], doubled: state.doubled || action === 'double' };
  if (action === 'hit' && handTotal(next.player).total < 21) return { state: next, outcome: null };
  // Busted hands end at once; 21, or a double, stands.
  if (handTotal(next.player).total > 21) return { state: next, outcome: 'bust' };
  const done = dealerPlays(next, draw); return { state: done, outcome: outcomeOf(done, true) };
}
/** What the phone may see: the dealer's second card stays hidden while the hand is open. */
export function handView(round: { id: string; step: number; bet: number; payout: number }, state: HandState, outcome: Outcome | null, canAfford: boolean): BlackjackView {
  const open = outcome === null;
  return {
    roundId: round.id, step: round.step, bet: round.bet, player: state.player,
    dealer: open ? [state.dealer[0]!, null] : state.dealer,
    playerTotal: handTotal(state.player).total, dealerTotal: open ? null : handTotal(state.dealer).total,
    outcome, payout: round.payout, canDouble: open && state.player.length === 2 && !state.doubled && canAfford,
  };
}

// ---------- Blackjack by Holland Casino's rules (owner, 24 Dec 2026) ----------
// Six decks, shuffled for every hand: a card is drawn from what is left of the six decks after the cards on the table,
// so the same card comes at most six times and nothing about the cards to come is stored. The dealer gets one card at
// the deal and the second once you are done (no hidden card).
export const SHOE_DECKS = 6;
const SeatHandSchema = z.object({ cards: z.array(z.number().int().min(0).max(51)), bet: z.number().int().min(0), doubled: z.boolean(), splitAces: z.boolean(), done: z.boolean() }).strict();
export const TableStateSchema = z.object({
  v: z.literal(2), base: z.number().int().min(0), hands: z.array(SeatHandSchema).min(1).max(BLACKJACK_MAX_HANDS), active: z.number().int().min(0),
  dealer: z.array(z.number().int().min(0).max(51)),
}).strict();
export type TableState = z.infer<typeof TableStateSchema>;
export type TableMove = 'hit' | 'stand' | 'double' | 'split';
export type Settled = { outcome: Outcome; payout: number }[];
/** Where the next card comes from, given the cards on the table; replaceable only so tests can fix the cards. */
export type CardDraw = (table: readonly number[]) => number;

/** A card from the six decks, without the cards already on the table. */
export function shoeCard(table: readonly number[], draw: Draw = secure): number {
  const left = Array.from({ length: 52 }, (_, card) => SHOE_DECKS - table.filter(seen => seen === card).length);
  let at = draw(left.reduce((sum, count) => sum + count, 0));
  for (let card = 0; card < 52; card++) { at -= left[card]!; if (at < 0) return card; }
  throw new Error('The shoe is empty');
}
export const shoe: CardDraw = table => shoeCard(table);
const onTable = (state: TableState) => [...state.dealer, ...state.hands.flatMap(hand => hand.cards)];
const value = (card: number) => Math.min(cardRank(card) + 1, 10);
/** Blackjack is two cards making 21 in a hand that was not split. */
const isNatural = (state: TableState, cards: readonly number[]) => state.hands.length === 1 && cards.length === 2 && handTotal(cards).total === 21;

export function dealTable(bet: number, draw: CardDraw = shoe): TableState {
  const state: TableState = { v: 2, base: bet, hands: [{ cards: [], bet, doubled: false, splitAces: false, done: false }], active: 0, dealer: [] };
  const take = () => draw(onTable(state));
  state.hands[0]!.cards.push(take()); state.dealer.push(take()); state.hands[0]!.cards.push(take());
  return settleTurn(state, draw);
}
/** Double: the first two cards of a hand on a hard 9, 10 or 11, not on split aces. */
export function canDoubleHand(state: TableState): boolean {
  const hand = state.hands[state.active]; if (!hand || hand.done || hand.cards.length !== 2 || hand.splitAces) return false;
  const { total, soft } = handTotal(hand.cards); return !soft && total >= 9 && total <= 11;
}
/** Split: two cards of the same value (a 10 and a king too), up to four hands; split aces are not split again. */
export function canSplitHand(state: TableState): boolean {
  const hand = state.hands[state.active]; if (!hand || hand.done || hand.cards.length !== 2 || hand.splitAces) return false;
  return state.hands.length < BLACKJACK_MAX_HANDS && value(hand.cards[0]!) === value(hand.cards[1]!);
}
/** The hand being played moves on to the next one that is not done; once all are, the dealer plays. */
function settleTurn(state: TableState, draw: CardDraw): TableState {
  for (const hand of state.hands) if (!hand.done && (handTotal(hand.cards).total >= 21 || isNatural(state, hand.cards))) hand.done = true;
  const next = state.hands.findIndex(hand => !hand.done);
  if (next >= 0) return { ...state, active: next };
  // Every hand over 21: the dealer does not draw.
  if (state.hands.every(hand => handTotal(hand.cards).total > 21)) return state;
  const dealer = [...state.dealer];
  // Your blackjack: the dealer takes one card, only to see whether it is a blackjack too.
  if (isNatural(state, state.hands[0]!.cards)) { dealer.push(draw(onTable(state))); return { ...state, dealer }; }
  while (handTotal(dealer).total < 17) dealer.push(draw([...dealer, ...state.hands.flatMap(hand => hand.cards)]));
  return { ...state, dealer };
}
/** Whether the round is over (every hand done, the dealer has played). */
export const tableOver = (state: TableState) => state.hands.every(hand => hand.done);
/**
 * What each hand gets once the round is over: 3 to 2 for blackjack, 1 to 1 for a win, the bet back on a push.
 * The dealer's blackjack takes only the first bet: what was put in for doubling and splitting comes back.
 */
export function settleTable(state: TableState): Settled | null {
  if (!tableOver(state)) return null;
  const dealer = handTotal(state.dealer).total;
  const dealerNatural = state.dealer.length === 2 && dealer === 21;
  return state.hands.map((hand, index) => {
    const total = handTotal(hand.cards).total;
    if (dealerNatural) {
      if (isNatural(state, hand.cards)) return { outcome: 'push', payout: hand.bet };
      return { outcome: 'lose', payout: hand.bet - (index === 0 ? state.base : 0) };
    }
    if (total > 21) return { outcome: 'bust', payout: 0 };
    if (isNatural(state, hand.cards)) return { outcome: 'blackjack', payout: Math.floor(hand.bet * 2.5) };
    if (dealer > 21 || total > dealer) return { outcome: 'win', payout: hand.bet * 2 };
    return total === dealer ? { outcome: 'push', payout: hand.bet } : { outcome: 'lose', payout: 0 };
  });
}
/** Applies one move to the hand being played; doubling and splitting put the first bet in again (`extra`). */
export function tableMove(state: TableState, action: TableMove, draw: CardDraw = shoe): { state: TableState; extra: number } {
  const next: TableState = { ...state, hands: state.hands.map(hand => ({ ...hand, cards: [...hand.cards] })), dealer: [...state.dealer] };
  const hand = next.hands[next.active]!;
  const take = () => draw(onTable(next));
  if (action === 'stand') { hand.done = true; return { state: settleTurn(next, draw), extra: 0 }; }
  if (action === 'hit') { hand.cards.push(take()); return { state: settleTurn(next, draw), extra: 0 }; }
  if (action === 'double') {
    if (!canDoubleHand(state)) throw new Error('INVALID_MOVE');
    hand.cards.push(take()); hand.bet += next.base; hand.doubled = true; hand.done = true;
    return { state: settleTurn(next, draw), extra: next.base };
  }
  if (!canSplitHand(state)) throw new Error('INVALID_MOVE');
  const aces = cardRank(hand.cards[0]!) === 0;
  const second = { cards: [hand.cards.pop()!], bet: next.base, doubled: false, splitAces: aces, done: false };
  hand.splitAces = aces;
  next.hands.splice(next.active + 1, 0, second);
  hand.cards.push(take()); second.cards.push(take());
  // Split aces get one card each and stop.
  if (aces) { hand.done = true; second.done = true; }
  return { state: settleTurn(next, draw), extra: next.base };
}
/** What the phone sees: every hand with its total and, once over, what it got; the dealer's cards as dealt. */
export function tableView(round: { id: string; step: number; bet: number; payout: number }, state: TableState, canAfford: boolean): BlackjackView {
  const settled = settleTable(state); const over = settled !== null;
  const hands: BlackjackHand[] = state.hands.map((hand, index) => ({ cards: hand.cards, total: handTotal(hand.cards).total, bet: hand.bet, doubled: hand.doubled,
    outcome: settled?.[index]?.outcome ?? null, payout: settled?.[index]?.payout ?? 0 }));
  const shown = hands[over ? hands.length - 1 : state.active]!;
  // One word for the round, for phones that show one hand: a win if any hand won, else the first hand's.
  const outcome = settled ? (settled.find(entry => entry.outcome === 'blackjack')?.outcome ?? settled.find(entry => entry.outcome === 'win')?.outcome ?? settled[0]!.outcome) : null;
  return {
    roundId: round.id, step: round.step, bet: round.bet, player: shown.cards, dealer: state.dealer,
    playerTotal: shown.total, dealerTotal: state.dealer.length ? handTotal(state.dealer).total : null,
    outcome, payout: round.payout, canDouble: !over && canDoubleHand(state) && canAfford, canSplit: !over && canSplitHand(state) && canAfford,
    hands, active: over ? hands.length - 1 : state.active, extraBet: state.base,
  };
}
