import { describe, expect, it } from 'vitest';
import { handTotal, PACK_SIZE, SLOT_SYMBOLS, SLOT_WEIGHT_TOTAL, slotMultiplier, slotOdds, type PackSetView } from '@party/contracts';
import { drawPack } from '../../src/side-games/pack-sets.js';
import { deal, handView, move, outcomeOf, payoutFor, slotReturn, spinReels, type Draw } from '../../src/side-games/rules.js';

// Cards: rank = card % 13 (0 ace … 9 ten, 12 king). A fixed sequence of draws makes a hand predictable.
const draws = (...values: number[]): Draw => { let at = 0; return () => { if (at >= values.length) throw new Error('No more prepared draws'); return values[at++]!; }; };
const ACE = 0, FIVE = 4, SIX = 5, SEVEN = 6, EIGHT = 7, NINE = 8, TEN = 9, KING = 12;

describe('slot machine', () => {
  it('returns less than is bet on average, but not absurdly little', () => {
    const expected = slotReturn();
    expect(expected).toBeGreaterThan(0.85); expect(expected).toBeLessThan(1);
    // The phone tells players "about 94 of every 100 chips"; this keeps that true.
    expect(Math.round(expected * 100)).toBe(94);
  });
  it('shows odds that match adding up every possible spin', () => {
    // Every one of the 6 × 6 × 6 results, with its chance: how often each pay comes, how often a spin wins more than the bet back.
    const byPay = new Map<number, number>(); let win = 0;
    for (const a of SLOT_SYMBOLS) for (const b of SLOT_SYMBOLS) for (const c of SLOT_SYMBOLS) {
      const chance = a.weight * b.weight * c.weight / SLOT_WEIGHT_TOTAL ** 3; const pays = slotMultiplier([a.key, b.key, c.key]);
      if (pays) byPay.set(pays, (byPay.get(pays) ?? 0) + chance);
      if (pays > 1) win += chance;
    }
    const odds = slotOdds();
    expect(odds.lines.map(line => line.pays).sort((x, y) => x - y)).toEqual([...byPay.keys()].sort((x, y) => x - y));
    for (const line of odds.lines) expect(line.chance).toBeCloseTo(byPay.get(line.pays)!, 12);
    expect(odds.win).toBeCloseTo(win, 12);
    expect(odds.back).toBeCloseTo(slotReturn(), 12);
    // As the weights are today (owner, 24 Dec): "You win 1 in 19 spins", "about 94 of every 100".
    expect([odds.winOneIn, odds.backOfHundred]).toEqual([19, 94]);
  });
  it('pays three of a kind and two cherries, nothing else', () => {
    expect(slotMultiplier(['seven', 'seven', 'seven'])).toBe(500);
    expect(slotMultiplier(['cherry', 'lemon', 'cherry'])).toBe(1);
    expect(slotMultiplier(['cherry', 'cherry', 'cherry'])).toBe(10);
    expect(slotMultiplier(['cherry', 'lemon', 'bell'])).toBe(0);
    expect(spinReels(draws(0, 99, 50))).toEqual(['cherry', 'seven', 'lemon']);
  });
});

describe('packs', () => {
  const item = (key: string, rarity: 'common' | 'rare' | 'epic' | 'legendary') => ({ key, name: key, emoji: '', image: null, rarity, flavor: '', retired: false });
  const set: PackSetView = { id: '7a0c3f1e-5b1d-4c39-9d7e-0a1b2c3d4e01', name: 'Test', price: 100, sale: null, chances: { common: 70, rare: 22, epic: 7, legendary: 1 }, godPackOdds: 500,
    items: [item('c1', 'common'), item('c2', 'common'), item('r1', 'rare'), item('l1', 'legendary')] };
  it('draws the right number of items by the set\'s chances', () => {
    // 1 of 500 is not a god pack; then 99 of 100 is in the legendary 1 %, 0 is common, 70 is rare.
    const { items, god } = drawPack(set, draws(1, 99, 0, 0, 1, 70, 0, 0, 0));
    expect(god).toBe(false); expect(items).toHaveLength(PACK_SIZE);
    expect(items).toEqual(['l1', 'c2', 'r1', 'c1']);
  });
  it('falls back to the nearest rarity the set has, and uses the owner\'s chances', () => {
    // The set has no epic items: an epic draw becomes the nearest rarer one first (legendary).
    expect(drawPack(set, draws(1, 95, 0, 0, 0, 0, 0, 0, 0)).items[0]).toBe('l1');
    const allRare = { ...set, chances: { common: 0, rare: 100, epic: 0, legendary: 0 }, godPackOdds: 0 };
    expect(drawPack(allRare, draws(0, 0, 50, 0, 99, 0, 10, 0)).items).toEqual(['r1', 'r1', 'r1', 'r1']);
  });
  it('makes a god pack 1 in godPackOdds: epic or legendary only, the last legendary', () => {
    const rich = { ...set, items: [...set.items, item('e1', 'epic')] };
    const { items, god } = drawPack(rich, draws(0, 1, 0, 0, 0, 1, 0, 0));
    expect(god).toBe(true); expect(items).toEqual(['e1', 'l1', 'e1', 'l1']);
  });
});

describe('blackjack', () => {
  it('counts aces as 1 or 11', () => {
    expect(handTotal([ACE, KING])).toEqual({ total: 21, soft: true });
    expect(handTotal([ACE, ACE, NINE])).toEqual({ total: 21, soft: true });
    expect(handTotal([ACE, NINE, FIVE])).toEqual({ total: 15, soft: false });
  });
  it('settles naturals at once: 3 to 2 for the player, a push when both have one', () => {
    expect(outcomeOf({ player: [ACE, KING], dealer: [NINE, SEVEN], doubled: false }, false)).toBe('blackjack');
    expect(payoutFor('blackjack', 25)).toBe(62);
    expect(outcomeOf({ player: [ACE, KING], dealer: [ACE, TEN], doubled: false }, false)).toBe('push');
    expect(outcomeOf({ player: [NINE, SEVEN], dealer: [ACE, TEN], doubled: false }, false)).toBe('lose');
    expect(outcomeOf({ player: [NINE, SEVEN], dealer: [TEN, SEVEN], doubled: false }, false)).toBeNull();
  });
  it('lets the dealer draw to 17 when the player stands, and pays a win 1 to 1', () => {
    const hand = deal(draws(TEN, EIGHT, TEN, SIX)); // player 18, dealer 16
    const done = move(hand, 'stand', draws(FIVE)); // dealer 21
    expect(done.state.dealer).toHaveLength(3); expect(done.outcome).toBe('lose');
    const won = move(hand, 'stand', draws(KING)); // dealer busts with 26
    expect(won.outcome).toBe('win'); expect(payoutFor(won.outcome, 50)).toBe(100);
    expect(payoutFor('push', 50)).toBe(50); expect(payoutFor('lose', 50)).toBe(0); expect(payoutFor('bust', 50)).toBe(0);
  });
  it('ends a busted hand without the dealer playing, and a double takes exactly one card', () => {
    const hand = deal(draws(TEN, SIX, TEN, SEVEN));
    const bust = move(hand, 'hit', draws(KING));
    expect(bust.outcome).toBe('bust'); expect(bust.state.dealer).toHaveLength(2);
    const doubled = move(hand, 'double', draws(FIVE));
    expect(doubled.state.player).toHaveLength(3); expect(doubled.state.doubled).toBe(true); expect(doubled.outcome).toBe('win');
  });
  it('never shows the dealer’s hidden card while the hand is open', () => {
    const state = { player: [TEN, SIX], dealer: [NINE, SEVEN], doubled: false };
    const open = handView({ id: '00000000-0000-4000-8000-000000000000', step: 0, bet: 10, payout: 0 }, state, null, true);
    expect(open.dealer).toEqual([NINE, null]); expect(open.dealerTotal).toBeNull(); expect(open.canDouble).toBe(true);
    expect(JSON.stringify(open)).not.toContain(`${SEVEN}]`);
    const closed = handView({ id: '00000000-0000-4000-8000-000000000000', step: 1, bet: 10, payout: 0 }, state, 'lose', true);
    expect(closed.dealer).toEqual([NINE, SEVEN]); expect(closed.canDouble).toBe(false);
  });
});

// The new rules (Holland Casino, owner 24 Dec 2026). Cards in the order they come: you, the dealer, you; then each draw.
import { BLACKJACK_MAX_HANDS } from '@party/contracts';
import { canDoubleHand, canSplitHand, dealTable, settleTable, shoeCard, tableMove, tableView, type CardDraw, type TableState } from '../../src/side-games/rules.js';
const deck = (...cards: number[]): CardDraw => { let at = 0; return () => { if (at >= cards.length) throw new Error('No more prepared cards'); return cards[at++]!; }; };
const FOUR = 3, THREE = 2, TWO = 1, QUEEN = 11, JACK = 10;
const SUIT = 13; // the same rank in the next suit
const play = (state: TableState, moves: ('hit' | 'stand' | 'double' | 'split')[], cards: CardDraw) => moves.reduce((table, action) => tableMove(table, action, cards).state, state);

describe('blackjack by the new rules', () => {
  it('doubles only on a hard 9, 10 or 11', () => {
    expect(canDoubleHand(dealTable(10, deck(FIVE, TEN, FOUR)))).toBe(true); // 9
    expect(canDoubleHand(dealTable(10, deck(FIVE, TEN, FIVE + SUIT)))).toBe(true); // 10
    expect(canDoubleHand(dealTable(10, deck(SIX, TEN, FIVE)))).toBe(true); // 11
    expect(canDoubleHand(dealTable(10, deck(FIVE, TEN, THREE)))).toBe(false); // 8
    expect(canDoubleHand(dealTable(10, deck(SIX, TEN, SIX + SUIT)))).toBe(false); // 12
    expect(canDoubleHand(dealTable(10, deck(ACE, TEN, EIGHT)))).toBe(false); // soft 19
    expect(canDoubleHand(dealTable(10, deck(ACE, TEN, SEVEN)))).toBe(false); // soft 18
    expect(canDoubleHand(dealTable(10, deck(ACE, TEN, TWO)))).toBe(false); // soft 13, never
  });
  it('takes one card on a double and stops the hand; the dealer then plays from one card', () => {
    const table = play(dealTable(10, deck(SIX, TEN, FIVE)), ['double'], deck(NINE, SEVEN));
    expect(table.hands[0]!.cards).toHaveLength(3); expect(table.hands[0]!.bet).toBe(20); expect(table.hands[0]!.done).toBe(true);
    expect(table.dealer).toEqual([TEN, SEVEN]); // 17: the dealer stands
    expect(settleTable(table)).toEqual([{ outcome: 'win', payout: 40 }]);
  });
  it('splits two cards of the same value (a 10 and a king too), up to four hands and no fifth', () => {
    expect(canSplitHand(dealTable(10, deck(TEN, NINE, KING)))).toBe(true);
    expect(canSplitHand(dealTable(10, deck(TEN, NINE, NINE + SUIT)))).toBe(false);
    let table = dealTable(10, deck(EIGHT, NINE, EIGHT + SUIT));
    table = tableMove(table, 'split', deck(EIGHT + 2 * SUIT, TWO)).state; // hand 1: 8 8, hand 2: 8 2
    table = tableMove(table, 'split', deck(EIGHT + 3 * SUIT, THREE)).state; // hand 1: 8 8, hand 2: 8 3, hand 3: 8 2
    table = tableMove(table, 'split', deck(FOUR, FIVE)).state; // four hands
    expect(table.hands).toHaveLength(BLACKJACK_MAX_HANDS);
    expect(canSplitHand({ ...table, hands: table.hands.map((hand, index) => index === table.active ? { ...hand, cards: [EIGHT, EIGHT + SUIT] } : hand) })).toBe(false);
    expect(() => tableMove({ ...table, hands: table.hands.map((hand, index) => index === table.active ? { ...hand, cards: [EIGHT, EIGHT + SUIT] } : hand) }, 'split', deck(TWO, TWO))).toThrow();
  });
  it('gives split aces one card each, and they cannot be split again or doubled', () => {
    const table = tableMove(dealTable(10, deck(ACE, NINE, ACE + SUIT)), 'split', deck(ACE + 2 * SUIT, FIVE, SEVEN, TEN)).state;
    expect(table.hands.map(hand => hand.cards.length)).toEqual([2, 2]);
    expect(table.hands.every(hand => hand.done)).toBe(true);
    expect(canSplitHand({ ...table, active: 0, hands: table.hands.map(hand => ({ ...hand, done: false })) })).toBe(false);
    expect(canDoubleHand({ ...table, active: 1, hands: table.hands.map(hand => ({ ...hand, done: false })) })).toBe(false);
  });
  it('doubles after a split, and pays 21 after a split 1 to 1, not as blackjack', () => {
    let table = dealTable(10, deck(EIGHT, NINE, EIGHT + SUIT));
    table = tableMove(table, 'split', deck(THREE, ACE)).state; // hand 1: 8 3 (11), hand 2: 8 A (19)
    expect(canDoubleHand(table)).toBe(true);
    table = tableMove(table, 'double', deck(TEN)).state; // hand 1: 21 with three cards
    table = tableMove(table, 'stand', deck(EIGHT + 2 * SUIT)).state; // dealer 9 8 = 17
    expect(settleTable(table)).toEqual([{ outcome: 'win', payout: 40 }, { outcome: 'win', payout: 20 }]);
    const ace = tableMove(dealTable(10, deck(KING, NINE, QUEEN)), 'split', deck(ACE, SEVEN, EIGHT)).state; // K A = 21 after a split
    expect(ace.hands[0]!.done).toBe(true);
    const done = tableMove(ace, 'stand', deck(EIGHT + SUIT)).state; // dealer 9 8 = 17
    expect(settleTable(done)![0]).toEqual({ outcome: 'win', payout: 20 });
  });
  it('lets the dealer’s blackjack take only the first bet: what was added comes back', () => {
    let table = dealTable(10, deck(EIGHT, ACE, EIGHT + SUIT));
    table = tableMove(table, 'split', deck(THREE, TWO)).state; // 8 3, 8 2
    table = tableMove(table, 'double', deck(SEVEN)).state; // hand 1 doubled: 20 on it
    table = tableMove(table, 'stand', deck(KING)).state; // dealer A K: blackjack
    // In: 10 + 10 (double) + 10 (split) = 30; back: the double's 10 and the split hand's 10.
    expect(settleTable(table)).toEqual([{ outcome: 'lose', payout: 10 }, { outcome: 'lose', payout: 10 }]);
    // Your blackjack against the dealer's: your bet back.
    expect(settleTable(dealTable(10, deck(ACE, ACE + SUIT, KING, JACK)))).toEqual([{ outcome: 'push', payout: 10 }]);
  });
  it('pays your blackjack 3 to 2 at once, rounding an odd bet down as before', () => {
    const table = dealTable(25, deck(ACE, NINE, KING, SEVEN));
    expect(table.dealer).toEqual([NINE, SEVEN]); // the dealer takes one card only to see
    expect(settleTable(table)).toEqual([{ outcome: 'blackjack', payout: 62 }]);
  });
  it('does not let the dealer draw when every hand is over 21', () => {
    let table = dealTable(10, deck(TEN, NINE, SIX));
    table = tableMove(table, 'hit', deck(KING)).state;
    expect(table.dealer).toEqual([NINE]);
    expect(settleTable(table)).toEqual([{ outcome: 'bust', payout: 0 }]);
  });
  it('draws from six decks: the same card comes at most six times', () => {
    const sixAces = [ACE, ACE, ACE, ACE, ACE, ACE];
    for (let below = 0; below < 300; below += 7) expect(shoeCard(sixAces, () => 0)).not.toBe(ACE);
    expect(shoeCard([], () => 0)).toBe(ACE); expect(shoeCard([], () => 6)).toBe(TWO);
  });
  it('shows every hand, which one is played, and doubling and splitting only when affordable', () => {
    const table = dealTable(10, deck(EIGHT, NINE, EIGHT + SUIT));
    const round = { id: '00000000-0000-4000-8000-000000000000', step: 0, bet: 10, payout: 0 };
    expect(tableView(round, table, true)).toMatchObject({ hands: [{ cards: [EIGHT, EIGHT + SUIT], total: 16 }], active: 0, canSplit: true, canDouble: false, dealer: [NINE], dealerTotal: 9, outcome: null, extraBet: 10 });
    expect(tableView(round, table, false)).toMatchObject({ canSplit: false });
  });
});
