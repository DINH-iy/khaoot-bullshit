import { useState, type CSSProperties } from 'react';
import { BETS, BlackjackResultSchema, cardRank, cardSuit, handTotal, type BlackjackHand, type BlackjackView } from '@party/contracts';
import { Icon, type IconName } from '../presentation/icons.js';
import { newId } from '../room/api.js';
import { BetPicker } from './bet-picker.js';
import { sideApi, sideProblem, st } from './side-api.js';

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♦', '♣'];
const OUTCOMES = { blackjack: 'oBlackjack', win: 'oWin', push: 'oPush', lose: 'oLose', bust: 'oBust' } as const satisfies Record<NonNullable<BlackjackView['outcome']>, string>;
const natural = (cards: readonly number[]) => cards.length === 2 && handTotal(cards).total === 21;
const signed = (amount: number) => `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${Math.abs(amount).toLocaleString()}`;

/** A playing card at `width` (84 on its own, 70 for two hands, 56 for three or four); the corner and the suit scale with it. */
function Card({ card, width, overlap }: { card: number | null; width: number; overlap: number }) {
  const scale = width / 84;
  const style = { '--card-w': `${width}px`, '--card-h': `${Math.round(width * 1.405)}px`, '--card-r': `${Math.round(12 * scale + 1)}px`, '--card-corner': `${Math.round(17 * scale + 1)}px`,
    '--card-suit': `${Math.round(42 * scale)}px`, '--card-x': `${Math.round(8 * scale)}px`, '--card-y': `${Math.round(7 * scale)}px`, marginLeft: overlap ? -overlap : 0 } as CSSProperties;
  if (card === null) return <span className="bj-card is-back" style={style} role="img" aria-label={st('hiddenCard')} />;
  const suit = cardSuit(card);
  return <span className={`bj-card${suit === 1 || suit === 2 ? ' is-red' : ''}`} style={style}
    role="img" aria-label={st('card', { rank: st('ranks').split('|')[cardRank(card)] ?? '', suit: st('suits').split('|')[suit] ?? '' })}>
    <span className="bj-corner" aria-hidden="true">{RANKS[cardRank(card)]}<br />{SUITS[suit]}</span><span className="bj-suit" aria-hidden="true">{SUITS[suit]}</span></span>;
}

/** How far the cards of one hand overlap, so a long hand still fits its place (board PhoneGame). */
function overlapFor(count: number, width: number, hands: number) {
  if (count < 2) return 0;
  const room = hands === 1 ? 330 : 158;
  return Math.round(Math.max(width * (hands === 1 ? .22 : .42), (width * count - room) / (count - 1)));
}

/** A hand dealt before the new rules has one hand only: the view's player cards. */
function handsOf(view: BlackjackView): BlackjackHand[] {
  return view.hands ?? [{ cards: view.player, total: view.playerTotal, bet: view.bet, doubled: false, outcome: view.outcome, payout: view.payout }];
}

/** What the middle of the table says: whose turn and what you can do, or what you won. */
function tableLine(view: BlackjackView | null, hands: BlackjackHand[], forChips: boolean): { title: string; note: string; over: boolean } {
  if (!view) return { title: '', note: st('bjIntro'), over: false };
  const current = hands[view.active ?? 0]!;
  if (view.outcome) {
    const net = view.payout - view.bet;
    const title = !forChips || !view.bet ? st(view.outcome === 'push' && !view.bet ? 'draw' : OUTCOMES[view.outcome])
      : net > 0 ? st('bjYouWin', { amount: net.toLocaleString() }) : net < 0 ? st('bjYouLose', { amount: (-net).toLocaleString() }) : st('bjBetBack');
    // The dealer's blackjack gave back what doubling or splitting put in.
    const gaveBack = natural(view.dealer.filter((card): card is number => card !== null)) && !(hands.length === 1 && natural(current.cards))
      && view.extraBet !== undefined && view.bet > view.extraBet;
    return { title, note: gaveBack ? st('bjFirstBetOnly') : '', over: true };
  }
  const { total, soft } = handTotal(current.cards);
  return { title: hands.length > 1 ? st('bjHandOf', { hand: (view.active ?? 0) + 1, count: hands.length }) : st('bjYourTurn'),
    note: view.canSplit && hands.length === 1 ? st('bjCanSplit') : view.canDouble && !soft && view.hands ? st('bjCanDouble', { total }) : '', over: false };
}

function Hand({ hand, hands, lit, dim, over, forChips }: { hand: BlackjackHand; hands: number; lit: boolean; dim: boolean; over: boolean; forChips: boolean }) {
  const width = hands > 2 ? 56 : hands === 2 ? 70 : 84;
  const bust = hand.total > 21; const net = hand.payout - hand.bet;
  const total = bust ? st('bjBust', { total: hand.total }) : hands === 1 && natural(hand.cards) ? st('nBlackjack') : String(hand.total);
  const result = over ? (net > 0 ? 'is-won' : net < 0 ? 'is-lost' : '') : '';
  return <div className={`bj-hand${lit ? ' is-lit' : ''}${dim ? ' is-dim' : ''}`} aria-current={lit ? 'true' : undefined}>
    <span className="bj-cards">{hand.cards.map((card, index) => <Card key={index} card={card} width={width} overlap={index ? overlapFor(hand.cards.length, width, hands) : 0} />)}</span>
    <span className="bj-hand-line"><b className={`bj-total ${result}`}>{total}</b>
      {forChips && <span className="bj-bet"><Icon name="coins" size={16} />{over ? (net ? signed(net) : st('bjBetBackShort')) : hand.bet.toLocaleString()}</span>}</span>
  </div>;
}

/** Blackjack against the dealer (board 52, Holland Casino's rules). A hand left open is picked up again later. Without chips it is played for fun. */
export function Blackjack({ sessionId, balance, onBalance, onHand, open, chips: forChips }: { sessionId: string; balance: number; onBalance: (balance: number) => void; onHand: (hand: BlackjackView) => void; open: BlackjackView | null; chips: boolean }) {
  const [bet, setBet] = useState<typeof BETS[number]>(10);
  const [view, setView] = useState<BlackjackView | null>(open); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const send = async (path: string, body: unknown) => {
    setBusy(true); setError('');
    try { const result = BlackjackResultSchema.parse(await sideApi(sessionId, path, body)); setView(result.hand); onHand(result.hand); onBalance(result.balance); }
    catch (cause) { setError(sideProblem(cause)); } finally { setBusy(false); }
  };
  const playing = view !== null && view.outcome === null;
  const hands = view ? handsOf(view) : [];
  const line = tableLine(view, hands, forChips);
  const dealer = view?.dealer ?? [];
  const dealerCards = dealer.filter((card): card is number => card !== null);
  const dealerTotal = view?.dealerTotal ?? null;
  const dealerLabel = dealerTotal === null || dealer.includes(null) ? (dealerTotal === null ? null : String(dealerTotal))
    : dealerTotal > 21 ? st('bjBust', { total: dealerTotal }) : natural(dealerCards) ? st('nBlackjack') : String(dealerTotal);
  const move = (name: 'hit' | 'stand' | 'double' | 'split', allowed: boolean) => () => {
    if (allowed && view && !busy) void send('/blackjack/move', { roundId: view.roundId, step: view.step, move: name });
  };
  const moves: { key: 'hit' | 'stand' | 'double' | 'split'; label: string; icon: IconName | null; allowed: boolean }[] = [
    { key: 'hit', label: st('hit'), icon: 'plus', allowed: playing },
    { key: 'stand', label: st('stand'), icon: 'hand', allowed: playing },
    { key: 'double', label: st('double'), icon: null, allowed: playing && view.canDouble },
    { key: 'split', label: st('split'), icon: 'split', allowed: playing && view.canSplit === true },
  ];
  return <div className="side-game blackjack">
    <div className="bj-table">
      <div className="bj-dealer">
        <span className="bj-label">{st('dealer')}{dealerLabel !== null && <b>{dealerLabel}</b>}</span>
        <span className="bj-cards">{dealer.map((card, index) => <Card key={index} card={card} width={84} overlap={index ? (dealer.length > 3 ? 44 : 18) : 0} />)}
          {dealer.length < 2 && <span className="bj-slot" aria-hidden="true" />}{!view && <span className="bj-slot" aria-hidden="true" />}</span>
      </div>
      <div className={`bj-line${line.over ? ' is-over' : ''}`} role="status">{line.title && <b>{line.title}</b>}{line.note && <span>{line.note}</span>}</div>
      <div className="bj-you">
        {view ? <div className={`bj-hands${hands.length > 1 ? ' is-split' : ''}`}>{hands.map((hand, index) =>
          <Hand key={index} hand={hand} hands={hands.length} lit={playing && hands.length > 1 && index === view.active}
            dim={playing && hands.length > 1 && index !== view.active} over={!playing} forChips={forChips} />)}</div>
          : <span className="bj-empty"><span className="bj-slots" aria-hidden="true"><span className="bj-slot" /><span className="bj-slot" /></span><span className="bj-label">{st('you')}</span></span>}
      </div>
    </div>
    <div className="side-controls bj-controls">
      {error && <p role="alert" className="error">{error}</p>}
      {playing ? <div className="bj-moves">{moves.map(entry => <button key={entry.key} type="button" className={`bj-move bj-${entry.key}`} aria-disabled={!entry.allowed || busy}
        onClick={move(entry.key, entry.allowed)}>{entry.icon ? <Icon name={entry.icon} size={24} /> : <b aria-hidden="true">×2</b>}{entry.label}</button>)}</div>
      : <>
        {forChips && <BetPicker amounts={BETS} value={bet} onChange={setBet} />}
        <button type="button" className="primary side-go" disabled={busy || (forChips && balance < bet)} onClick={() => void send('/blackjack', { roundId: newId(), bet })}>
          {forChips ? st(view ? 'dealAgainFor' : 'dealFor', { amount: bet.toLocaleString() }) : st('deal')}</button>
      </>}
    </div>
  </div>;
}

/** How it works, for the blackjack page's (i) (board 52, 12): the rules as rows, then what doubling and splitting cost. */
export function BlackjackRules() {
  const rows: [IconName, string, string][] = [
    ['trophy', st('bjRulePays'), st('bjRulePaysValue')], ['user', st('bjRuleDealer'), st('bjRuleDealerValue')],
    ['coins', st('bjRuleDouble'), st('bjRuleDoubleValue')], ['split', st('split'), st('bjRuleSplitValue')],
    ['layers', st('bjRuleHands'), st('bjRuleHandsValue')], ['spade', st('bjRuleAces'), st('bjRuleAcesValue')],
  ];
  return <div className="bj-rules">
    <ul className="bj-rule-rows">{rows.map(([icon, label, value]) => <li key={label}><Icon name={icon} size={20} /><span>{label}</span><strong>{value}</strong></li>)}</ul>
    <p>{st('bjRulesText')}</p>
  </div>;
}
