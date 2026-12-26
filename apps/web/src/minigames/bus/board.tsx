import type { CSSProperties, ReactNode } from 'react';
import { BUS_RAINBOW, BusViewSchema, busRainbowOpen, SUITS, type BusGuess, type MinigameSettings, type PlayingCard } from '@party/contracts';
import { translate, useTexts, type TextKeyOf, hasText } from '../../i18n/texts.js';
import './bus.css';
import { currentLanguage } from '../../i18n/language.js';
import type { StepControlProps, StepRenderer, StepScreenProps } from '../shared/steps/step-game.js';
import { SideFace } from '../shared/steps/side-face.js';
import { PhoneTitle, TileWord } from '../shared/frame/phone-title.js';
import { Icon } from '../../presentation/icons.js';

// Suits as playing-card symbols (text presentation, never emoji), red or black.
const SUIT = { hearts: '♥︎', diamonds: '♦︎', clubs: '♣︎', spades: '♠︎' } as const;
const RANK: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const RANK_NAME = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' } as const;
const b = (key: TextKeyOf<'bus-controls'>, values?: Record<string, string | number>) => translate('bus-controls', key, values);
const cardName = (card: PlayingCard | undefined) => {
  if (!card) return b('down');
  const rank = RANK_NAME[card.rank as keyof typeof RANK_NAME];
  return b('card', { rank: rank ? b(rank) : card.rank, suit: b(card.suit) });
};
const busView = (view: unknown) => { const parsed = BusViewSchema.safeParse(view); return parsed.success ? parsed.data : { cards: [], guesses: [], right: [], sips: 0 }; };
const sipText = (count: number) => b(count === 1 ? 'sip' : 'sips', { count });

/** One playing card: face up (marked right or wrong), or face down. */
function Card({ card, right }: { card: PlayingCard | undefined; right: boolean | undefined }) {
  const t = useTexts('bus-controls');
  if (!card) return <span className="bus-card down" role="img" aria-label={t('down')} />;
  const red = card.suit === 'hearts' || card.suit === 'diamonds';
  return <span className={`bus-card${red ? ' red' : ''}${right === false ? ' wrong' : ''}`} role="img" aria-label={`${cardName(card)}${right === undefined ? '' : `, ${t(right ? 'correct' : 'wrong')}`}`}>
    <span className="bus-rank" aria-hidden="true">{RANK[card.rank] ?? card.rank}</span><span className="bus-suit" aria-hidden="true">{SUIT[card.suit]}</span>
    {right !== undefined && <span className={`bus-mark ${right ? 'right' : 'wrong'}`} aria-hidden="true">{right ? '✓' : '✗'}</span>}
  </span>;
}

const short = (card: PlayingCard) => `${RANK[card.rank] ?? card.rank}${SUIT[card.suit]}`;
const rankText = (rank: number) => RANK[rank] ?? String(rank);
const or = (values: string[]) => new Intl.ListFormat(currentLanguage(), { type: 'disjunction' }).format(values);
const isRed = (suit: PlayingCard['suit']) => suit === 'hearts' || suit === 'diamonds';

/** The question with the cards it is about (board Mg_bus: "Higher or lower than 7♥?"). */
function ask(step: number, cards: PlayingCard[]) {
  if (step === 0 || !cards[0]) return b('askRedBlack');
  if (step === 1) return b('askHigherLower', { card: short(cards[0]) });
  if (step === 2 && cards[1]) return b('askInsideOutside', { first: short(cards[0]), second: short(cards[1]) });
  return b('askSuit');
}

/** Under Inside and Outside: which ranks they mean ("8, 9 or 10"; "lower than 7 or higher than J"). */
function between(cards: PlayingCard[]) {
  const low = Math.min(cards[0]!.rank, cards[1]!.rank); const high = Math.max(cards[0]!.rank, cards[1]!.rank);
  const inside = Array.from({ length: Math.max(0, high - low - 1) }, (_, index) => rankText(low + 1 + index));
  const insideText = inside.length === 0 ? b('noneFits') : inside.length <= 4 ? or(inside) : b('fromTo', { from: inside[0]!, to: inside.at(-1)! });
  const outside = [low > 2 ? b('lowerThan', { rank: rankText(low) }) : null, high < 14 ? b('higherThan', { rank: rankText(high) }) : null].filter((part): part is string => part !== null);
  return { inside: insideText, outside: outside.length ? or(outside) : b('noneFits') };
}

/** One card of Drive the bus on the phone (page 68): the question, the cards big, and the guesses as large as there is room. */
function BusPlay({ options, view, settings, step, team, note, disabled, onChoose }: StepControlProps) {
  const rules = settings as MinigameSettings<'bus'>; const { cards, right, guesses } = busView(view);
  const rainbow = options.includes(BUS_RAINBOW); const sips = sipText(rules.sips[step] ?? 0);
  const last = right.length - 1;
  const button = (option: string, className: string, content: ReactNode, label?: string) => <button key={option} type="button" className={`play-tile bus-pick ${className}`}
    disabled={disabled || !options.includes(option)} aria-label={label} onClick={() => onChoose(option)}>{content}</button>;
  const ranges = step === 2 && cards.length >= 2 ? between(cards) : null;
  const missing = rainbow ? SUITS.find(suit => !cards.slice(0, 3).some(card => card.suit === suit)) : undefined;
  // One bus for everyone: this side guessed the card and waits until every side has (the card turns then).
  const waiting = options.length === 0 && (settings as MinigameSettings<'bus'>).oneBus === true;
  return <div className="mg-field bus-field">
    <div className="bus-progress" aria-hidden="true">{[0, 1, 2, 3].map(at => <span key={at} className={at < right.length ? right[at] ? 'is-right' : 'is-wrong' : at === step ? 'is-now' : ''} />)}</div>
    <div className="bus-ask">
      <PhoneTitle size={step === 0 && !waiting ? 50 : 38} text={waiting ? b(team ? 'waitTeams' : 'waitPlayers') : ask(step, cards)} />
      <p className="mg-field-note">{b('cardOf', { number: step + 1 })} · {team ? b('wrongCostsTeam', { sips, team }) : b('wrongCosts', { sips })}{note && <> · {note}</>}</p>
    </div>
    <div className="mg-field-area is-measured">
      <span className={`bus-table of-${step + 1}`}>{Array.from({ length: step + 1 }, (_, at) => <Card key={at} card={cards[at]} right={undefined} />)}</span>
      {last >= 0 && last === step - 1 && <p className={`bus-verdict ${right[last] ? 'bus-safe' : 'bus-drink'}`} role="status"><Icon name={right[last] ? 'check' : 'beer'} size={26} />{right[last] ? b('safe') : b(guesses[last] === BUS_RAINBOW ? 'missedRainbow' : 'drink')}</p>}
    </div>
    <div className={`bus-picks round-${step}`}>
      {step === 0 && <>{button('red', 'is-red', <TileWord text={b('red')} />)}{button('black', 'is-black', <TileWord text={b('black')} />)}</>}
      {step === 1 && <>{button('higher', 'is-higher', <><Icon name="arrow-up" size={56} /><TileWord text={b('higher')} /></>)}{button('lower', 'is-lower', <><Icon name="arrow-down" size={56} /><TileWord text={b('lower')} /></>)}</>}
      {step === 2 && <>{button('inside', 'is-inside', <><TileWord text={b('inside')} />{ranges && <small>{ranges.inside}</small>}</>)}
        {button('outside', 'is-outside', <><TileWord text={b('outside')} />{ranges && <small>{ranges.outside}</small>}</>)}</>}
      {step === 3 && <>{SUITS.map(suit => button(suit, `is-suit${isRed(suit) ? ' red' : ''}`, <span aria-hidden="true">{SUIT[suit]}</span>, b(suit)))}
        {rainbow && button(BUS_RAINBOW, 'is-rainbow', <><TileWord text={b('callRainbow')} />{missing && <small>{b('rainbowIf', { suit: SUIT[missing] })}</small>}</>)}</>}
    </div>
  </div>;
}

/** Board MgTv_bus with one bus for everyone: the shared cards big, what each card asks under it, and a chip per side with its pick for this card. */
function OneBus({ state, sides }: StepScreenProps) {
  const views = sides.map(side => busView(side.view)); const turned = views.reduce((most, view) => view.cards.length > most.length ? view.cards : most, [] as PlayingCard[]);
  const now = Math.min(turned.length, 3); const done = sides.every(side => !side.options);
  const asks = [b('roundOne'), b('roundTwo'), b('roundThree'), b('roundFour')];
  return <div className="bus-one mg-tv-fill">
    <p className="mg-tv-title">{done ? b('busDone') : b('cardAsk', { number: now + 1, question: ask(now, turned) })}</p>
    <div className="bus-one-cards">{asks.map((question, at) => <div key={at} className={`bus-one-slot${at === now && !done ? ' is-now' : ''}`}>
      {at <= now || done ? <Card card={turned[at]} right={undefined} /> : <span className="bus-card empty" aria-hidden="true" />}<span className="bus-one-ask">{question}</span></div>)}</div>
    <ul className="bus-one-sides">{sides.map((side, index) => { const view = views[index]!; const guess = view.guesses[now];
      return <li key={side.teamId ?? side.playerId}><SideFace state={state} side={side} size={34} /><span className="bus-one-name">{side.name}</span>
        {done || guess === undefined ? (done ? <span className="bus-one-sips">{sipText(view.sips)}</span> : <span className="bus-one-wait">{b('deciding')}</span>)
          : <span className="bus-one-chose">✓ {b('chose', { choice: guess === BUS_RAINBOW ? b('callRainbow') : b(guess as TextKeyOf<'bus-controls'>) })}</span>}
        {!done && view.sips > 0 && <span className="bus-one-sips">{sipText(view.sips)}</span>}</li>; })}</ul>
  </div>;
}

/** Board MgTv_bus, a row of cards per side (owner's decision, 14 Dec): its face and name, its four cards, its sips and where it is. */
function Screen({ state, sides }: StepScreenProps) {
  // One or two sides in rows; more as tiles in a grid (2 × 2, 3 × 2, 3 × 3, 4 × 3…) sized to the screen, which cannot scroll.
  const columns = sides.length <= 2 ? 1 : sides.length <= 4 ? 2 : sides.length <= 9 ? 3 : 4; const rows = Math.max(1, Math.ceil(sides.length / columns));
  return <ol className="bus-screen mg-tv-fill" data-columns={columns} style={{ '--bus-rows': rows, '--bus-columns': columns } as CSSProperties}>{sides.map(side => { const view = busView(side.view);
    return <li key={side.teamId ?? side.playerId} className={side.options ? undefined : 'is-done'}>
      <span className="bus-screen-side"><SideFace state={state} side={side} size={40} /><span className="bus-screen-name">{side.name}</span></span>
      <span className="bus-cards">{[0, 1, 2, 3].map(at => <Card key={at} card={view.cards[at]} right={view.right[at]} />)}</span>
      <span className="bus-screen-state">{view.rainbow ? <><span aria-hidden="true">🌈</span> {b('rainbow')}</> : side.options ? b('cardOf', { number: side.step + 1 }) : null}</span>
      <span className="bus-sips" role="img" aria-label={sipText(view.sips)}><span aria-hidden="true">🍺 {view.sips}</span></span>
    </li>; })}</ol>;
}

export const bus: StepRenderer = {
  question: (view, step, settings) => {
    const { cards } = busView(view);
    if (step === 0) return b('roundOne');
    // The cards above show which card the question is about, so the question stays short.
    if (step === 1) return b('roundTwo');
    if (step === 2) return b('roundThree');
    return b(busRainbowOpen(cards, settings as MinigameSettings<'bus'>) ? 'roundFourRainbow' : 'roundFour');
  },
  label: option => {
    const key = option as BusGuess;
    if (key === BUS_RAINBOW) return <><span className="bus-rainbow-mark" aria-hidden="true">🌈</span> {b('callRainbow')}</>;
    if (Object.hasOwn(SUIT, key)) return `${SUIT[key as PlayingCard['suit']]} ${b(key)}`;
    return hasText('bus-controls', key) ? b(key) : option;
  },
  // What is at stake, as icons: ✗ 🍺 2 (a wrong guess); in round 4 with a rainbow possible also 🌈 ✓ 🍺 4 → the others.
  // The sentence is what screen readers hear.
  stake: (step, settings, view) => {
    const rules = settings as MinigameSettings<'bus'>; const count = rules.sips[step] ?? 0; const sips = sipText(count);
    const rainbow = step === 3 && view !== undefined && busRainbowOpen(busView(view).cards, rules);
    return <span className="bus-stakes" role="note" aria-label={rainbow ? b('stakeRainbow', { sips }) : b('stake', { sips })}>
      <span className="bus-chip bad" aria-hidden="true">✗ 🍺 {count}</span>
      {rainbow && <span className="bus-chip rainbow" aria-hidden="true">🌈 ✓ 🍺 {count} → {b('others')}</span>}
    </span>;
  },
  board: (side, _settings, mine) => {
    const view = busView(side.view); const last = view.right.length - 1;
    return <div className="bus-board-side">
      <span className={`bus-cards${mine ? ' big' : ''}`}>{[0, 1, 2, 3].map(at => <Card key={at} card={view.cards[at]} right={view.right[at]} />)}</span>
      <span className="bus-sips" role="img" aria-label={sipText(view.sips)}><span aria-hidden="true">🍺 {view.sips}</span></span>
      {mine && last >= 0 && <p className={`bus-verdict ${view.right[last] ? 'bus-safe' : 'bus-drink'}`} role="status"><span aria-hidden="true">{view.right[last] ? '✓' : '🍺'}</span> {view.right[last] ? b('safe') : b(view.guesses[last] === BUS_RAINBOW ? 'missedRainbow' : 'drink')}</p>}
      {view.rainbow && <p className="bus-rainbow" role="status"><span aria-hidden="true">🌈</span> {b('rainbow')}</p>}
      {mine && (view.extra ?? 0) > 0 && <p className="bus-drink"><span aria-hidden="true">🍺</span> {b('extra', { sips: view.extra ?? 0 })}</p>}
    </div>;
  },
  controls: props => <BusPlay {...props} />,
  controlsShowBoard: true,
  screen: props => (props.settings as MinigameSettings<'bus'>).oneBus ? <OneBus {...props} /> : <Screen {...props} />,
};

