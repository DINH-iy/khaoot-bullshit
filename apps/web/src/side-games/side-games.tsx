import { CountUp } from '../ui/motion-hooks.js';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { BETS, HEAD_TO_HEAD_GAMES, packPrice, REFILL_CHIPS, type HeadToHeadKey, type PhoneMenuAction, type PhoneMenuIcons, type Wallet } from '@party/contracts';
import { GameSymbol } from '../presentation/game-symbol.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import { PhoneMenuIcon } from '../room-extras/phone-menu-icon.js';
import { SlotOdds, SlotPays, Slots } from './slots.js';
import { Blackjack, BlackjackRules } from './blackjack.js';
import { SoloRoulette } from './roulette-table.js';
import { SoloCoin } from './prediction.js';
import { Packs } from './packs.js';
import { Board } from './board.js';
import { chips, sideApi, sideProblem, st } from './side-api.js';
import type { useSideWallet } from './use-side-wallet.js';
import './side-games.css';

// `tint`: the game's mark on its page and its tile in the list (board 52).
const TABS = [
  { key: 'slots', icon: 'slots', label: 'nSlots', short: 'tSlots', tint: '#FB7185' },
  { key: 'blackjack', icon: 'blackjack', label: 'nBlackjack', short: 'tBlackjack', tint: '#94A3B8' },
  { key: 'red-or-black-roulette', icon: 'roulette', label: 'nRoulette', short: 'tRoulette', tint: '#EAB308' },
  { key: 'heads-or-tails', icon: 'coin', label: 'nCoin', short: 'tCoin', tint: '#38BDF8' },
  { key: 'packs', icon: 'packs', label: 'nPacks', short: 'tPacks', tint: '#A78BFA' },
  { key: 'board', icon: 'leaderboard', label: 'nBoard', short: 'tBoard', tint: '#4ADE80' },
] as const satisfies readonly { key: string; icon: PhoneMenuAction; label: Parameters<typeof st>[0]; short: Parameters<typeof st>[0]; tint: string }[];
export type SideGame = typeof TABS[number]['key'];
/** The side games themselves (not the packs or the leaderboard), with their icon and name: the lobby's quick picks. */
export const PLAYABLE_SIDE_GAMES = TABS.filter(entry => entry.key !== 'packs' && entry.key !== 'board');
export const sideGameName = (game: SideGame) => st(TABS.find(entry => entry.key === game)!.label);
/** The short name (Slots), for tiles. */
export const sideGameShortName = (game: SideGame) => st(TABS.find(entry => entry.key === game)!.short);

/** Show the picker immediately. Chip balances, packs and open hands still come from the server. */
export function SideGamesSheet({ title, onClose, sessionId, selfId, selected, onSelect, withChips, icons, state, onChallenge, paused = false }: {
  title: string; onClose: () => void; sessionId: string; selfId: string | null; selected: SideGame | null; onSelect: (game: SideGame) => void;
  withChips: boolean; icons: PhoneMenuIcons | undefined; state: ReturnType<typeof useSideWallet>;
  /** The head-to-head games in the list open the challenges (play them against someone). */
  onChallenge?: (game: HeadToHeadKey) => void;
  /** A round needs this player (board Side_paused): the games show where they were, locked, until the round is done with them. */
  paused?: boolean;
}) {
  const [info, setInfo] = useState(false);
  const [rules, setRules] = useState(false);
  const [slotBet, setSlotBet] = useState<typeof BETS[number]>(10);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  const tabs = withChips ? TABS : TABS.filter(entry => entry.key !== 'board');
  const current = tabs.find(entry => entry.key === selected);
  const tab = current?.key;
  const showingPicker = picking || !current;
  const wallet = state.wallet?.chips === withChips ? state.wallet : undefined;
  const picker = useRef<HTMLUListElement>(null);
  const switcher = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    if (showingPicker) (picker.current?.querySelector<HTMLButtonElement>('[aria-current]') ?? picker.current?.querySelector('button'))?.focus();
    else switcher.current?.focus();
  }, [showingPicker]);
  const setBalance = (balance: number) => state.update(current => ({ ...current, balance, canRefill: balance < 10 }));
  const refill = () => {
    setError('');
    void sideApi<{ balance: number }>(sessionId, '/refill', {}).then(result => state.update(current =>
      ({ ...current, balance: result.balance, canRefill: false, refills: current.refills + 1 }))).catch(cause => setError(sideProblem(cause)));
  };
  const enabled = wallet?.enabled !== false;
  const about = <button type="button" className="side-info-button" disabled={!wallet} aria-expanded={info}
    aria-controls={info && wallet ? 'side-info' : undefined} aria-label={st('about')} title={st('about')}
    onClick={() => setInfo(!info)}><Icon size={20} name="info" /></button>;

  const body = enabled ? <div className="side-games" onKeyDown={event => {
      if (event.key === 'Escape' && picking && current) {
        event.preventDefault();
        moveFocus.current = true;
        setPicking(false);
      }
    }}>
      {withChips && wallet?.canRefill && <button type="button" className="small-button refill" onClick={refill}>{st('refill', { count: REFILL_CHIPS })}</button>}
      {info && wallet && <SideInfo wallet={wallet} tab={showingPicker ? undefined : tab} />}
      {error && <p role="alert" className="error">{error}</p>}
      {showingPicker && <SideGameList picker={picker} tabs={tabs} current={tab} icons={icons} withChips={withChips} wallet={wallet} onChallenge={onChallenge}
        onPick={key => { moveFocus.current = true; onSelect(key); setPicking(false); setInfo(false); }} />}
      {/* On a game's page the (i) takes the page (board Side_wallet); back to the game with the (i) again. */}
      {!showingPicker && current && !(info && wallet) && <div role="region" inert={paused} aria-label={st(current.label)} aria-busy={!wallet && !state.error}>
        {!wallet && (state.error ? <><p role="alert" className="error">{state.error}</p>
          <button type="button" className="small-button" onClick={state.retry}>{st('retry')}</button></> : <p className="hint" role="status">{st('openingGame')}</p>)}
        {wallet && <>
          {tab === 'slots' && <Slots sessionId={sessionId} balance={wallet.balance} onBalance={setBalance} chips={withChips} bet={slotBet} onBet={setSlotBet} onOdds={() => setRules(true)} />}
          {tab === 'blackjack' && <Blackjack sessionId={sessionId} balance={wallet.balance} onBalance={setBalance} open={wallet.blackjack} chips={withChips}
            onHand={hand => state.update(current => ({ ...current, blackjack: hand }))} />}
          {tab === 'heads-or-tails' && <SoloCoin sessionId={sessionId} balance={wallet.balance} onBalance={setBalance} forChips={withChips} />}
          {tab === 'red-or-black-roulette' && <SoloRoulette sessionId={sessionId} balance={wallet.balance} onBalance={setBalance} forChips={withChips} />}
          {tab === 'packs' && <Packs forChips={withChips} sessionId={sessionId} balance={wallet.balance} onBalance={setBalance}
            collection={new Map(wallet.collection.map(entry => [entry.itemKey, entry.count]))} sets={wallet.packSets} otherItems={wallet.otherItems}
            onCollected={items => state.update(current => {
              const counts = new Map(current.collection.map(entry => [entry.itemKey, entry.count]));
              for (const key of items) counts.set(key, (counts.get(key) ?? 0) + 1);
              return { ...current, collection: Array.from(counts, ([itemKey, count]) => ({ itemKey, count })) };
            })} />}
          {tab === 'board' && <Board sessionId={sessionId} self={selfId} />}
        </>}
      </div>}
    </div> : <p>{st('hostOff')}</p>;
  const pausedBar = paused && enabled && <p className="side-paused-bar" role="status"><Icon name="pause" size={16} />{st('pausedBar')}</p>;
  // A game that is open fills the screen (canvas page 25): Back to the list, its name, the chips and the (i) on top.
  if (enabled && !showingPicker && current) return <div className="side-page" role="dialog" aria-modal="true" aria-label={`${title}: ${st(current.label)}`}
    onKeyDown={event => { if (event.key === 'Escape' && !rules) { event.preventDefault(); event.stopPropagation(); moveFocus.current = true; setPicking(true); } }}>
    {/* Board 52: back to the list, the game's mark and name, your chips, the (i). Esc goes back to the list too. */}
    <header className="side-page-bar">
      <button ref={switcher} type="button" className="sheet-back" aria-label={`${st(current.label)}${st('chooseOther')}`} title={st('chooseOther').replace(/[()]/g, '').trim()} onClick={() => { moveFocus.current = true; setPicking(true); setInfo(false); }}>
        <Icon name="chevron-left" size={20} /></button>
      <span className="side-mark" style={{ '--tint': current.tint } as CSSProperties} aria-hidden="true"><PhoneMenuIcon action={current.icon} icons={icons} /></span>
      <h2>{st(current.label)}</h2>
      {withChips && wallet && <p className="chip-pill" title={chips(wallet.balance)}><Icon name="coins" size={17} /><span className="visually-hidden">{st('chipsLabel')}</span><strong><CountUp value={wallet.balance} format={count => count.toLocaleString()} /></strong></p>}
      {tab === 'blackjack' || tab === 'slots' ? <button type="button" className="side-info-button" disabled={!wallet} aria-haspopup="dialog" aria-label={st(tab === 'slots' ? 'theOdds' : 'howItWorks')}
        title={st(tab === 'slots' ? 'theOdds' : 'howItWorks')} onClick={() => setRules(true)}><Icon size={20} name="info" /></button> : about}
    </header>
    {pausedBar}
    <div className="side-page-body">{body}</div>
    {rules && tab === 'blackjack' && <BottomSheet title={st('nBlackjack')} onClose={() => setRules(false)}><BlackjackRules /></BottomSheet>}
    {rules && tab === 'slots' && <BottomSheet title={st('theOdds')} onClose={() => setRules(false)}><SlotOdds bet={slotBet} chips={withChips} economy={wallet?.economy} /></BottomSheet>}
  </div>;
  // The list (board 51/19): your chips stand in the sheet's title row.
  const pill = withChips && wallet && <p className="chip-pill side-sheet-chips" title={chips(wallet.balance)}><Icon name="coins" size={17} /><span className="visually-hidden">{st('chipsLabel')}</span>
    <strong><CountUp value={wallet.balance} format={count => count.toLocaleString()} /></strong>{wallet.account === 'guest' && <span className="visually-hidden">{st('roomOnly')}</span>}</p>;
  return <BottomSheet title={title} onClose={onClose} actions={enabled ? (info && wallet ? about : <>{pill}{!withChips && about}</>) : undefined}>
    {pausedBar}{body}
  </BottomSheet>;
}

// Against someone (board 51/20): each game's colour and how long a game takes.
const VERSUS: Record<HeadToHeadKey, { tint: string; length: 'lenMinute' | 'lenFew' | 'lenLong' }> = {
  rps: { tint: '#EAB308', length: 'lenMinute' }, tictactoe: { tint: '#38BDF8', length: 'lenMinute' }, chess: { tint: '#A78BFA', length: 'lenLong' },
  'creature-duel': { tint: '#FB7185', length: 'lenFew' }, 'eight-ball': { tint: '#4ADE80', length: 'lenFew' }, 'country-duel': { tint: '#2DD4BF', length: 'lenFew' },
};

/**
 * All side games (board 51/19, 20): Alone and Against someone as a switch, the games as tiles of two, each with its
 * mark, its name and one line (chips, how many pack items you found, how long a game takes). Head-to-head games open the challenges.
 */
function SideGameList({ picker, tabs, current, icons, withChips, wallet, onPick, onChallenge }: { picker: React.RefObject<HTMLUListElement | null>; tabs: readonly (typeof TABS)[number][];
  current: SideGame | undefined; icons: PhoneMenuIcons | undefined; withChips: boolean; wallet: Wallet | undefined; onPick: (game: SideGame) => void; onChallenge: ((game: HeadToHeadKey) => void) | undefined }) {
  const [versus, setVersus] = useState(false);
  const items = new Set((wallet?.packSets ?? []).flatMap(set => set.items.filter(item => !item.retired).map(item => item.key)));
  const found = (wallet?.collection ?? []).filter(entry => items.has(entry.itemKey)).length;
  const line = (key: SideGame) => key === 'packs' ? (items.size ? st('foundOf', { found, total: items.size }) : '') : key === 'board' ? st('boardLine') : withChips ? st('modeChips') : st('forFunLine');
  type Tile = { key: string; name: string; line: string; tint: string; icon: React.ReactNode; open: () => void; current?: boolean };
  const tiles: Tile[] = versus && onChallenge
    ? (Object.keys(VERSUS) as HeadToHeadKey[]).filter(game => game in HEAD_TO_HEAD_GAMES).map(game => ({ key: game, name: HEAD_TO_HEAD_GAMES[game].name, line: st(VERSUS[game].length), tint: VERSUS[game].tint,
      icon: <GameSymbol game={game} />, open: () => onChallenge(game) }))
    : tabs.map(entry => ({ key: entry.key, name: st(entry.label), line: line(entry.key), tint: entry.tint, icon: <PhoneMenuIcon action={entry.icon} icons={icons} />,
      open: () => onPick(entry.key), current: entry.key === current }));
  return <div className="side-list">
    {onChallenge && <div className="side-list-switch" role="group" aria-label={st('sideGames')}>
      <button type="button" aria-pressed={!versus} onClick={() => setVersus(false)}>{st('alone')}</button>
      <button type="button" aria-pressed={versus} onClick={() => setVersus(true)}>{st('modeVersus')}</button>
    </div>}
    <ul ref={picker} className="side-tiles" aria-label={st('sideGames')}>{tiles.map(tile => <li key={tile.key}>
      <button type="button" aria-current={tile.current ? 'true' : undefined} aria-describedby={tile.line ? `side-line-${tile.key}` : undefined} onClick={tile.open}>
        <span className="side-tile-mark" style={{ '--tint': tile.tint } as CSSProperties} aria-hidden="true">{tile.icon}</span>
        <strong>{tile.name}</strong>{tile.line && <span className="side-tile-line" aria-hidden="true">{tile.line}</span>}</button>
      {/* The line is the tile's description, not part of its name. */}
      {tile.line && <span id={`side-line-${tile.key}`} className="visually-hidden">{tile.line}</span>}</li>)}</ul>
  </div>;
}

/** The (i), board Side_wallet: your chips, then how to earn them and what things cost, one row each with an icon. */
function SideInfo({ wallet, tab }: { wallet: Wallet; tab: SideGame | undefined }) {
  const forChips = wallet.chips; const { earn, startChips } = wallet.economy;
  const prices = wallet.packSets.map(packPrice); const cheapest = prices.length ? Math.min(...prices) : null;
  const row = (icon: IconName, label: string, value: string, note?: string) => <li><Icon name={icon} size={20} />
    <span>{label}{note && <small>{note}</small>}</span><strong>{value}</strong></li>;
  return <div id="side-info" className="side-info">
    {forChips && <p className="info-wallet"><small>{st(wallet.account === 'guest' ? 'yourChipsRoom' : 'yourChips')}</small>
      <strong><Icon name="coins" size={34} /><CountUp value={wallet.balance} format={count => count.toLocaleString()} /></strong>
      {wallet.refills > 0 && <small>{st('broke', { count: wallet.refills }).replace(/^\s*·\s*/, '')}</small>}</p>}
    {tab === 'slots' && <section aria-label={st('whatPays')}><h3>{st('whatPays')}</h3><SlotPays /></section>}
    {forChips ? <>
      <section aria-label={st('earn')}><h3>{st('earn')}</h3><ul className="info-rows">
        {row('star', st('perPoint'), `+${earn.perPoint}`)}
        {row('trophy', st('firstPlace'), `+${earn.place[0]}`, st('otherPlaces', { second: earn.place[1], third: earn.place[2], played: earn.played }))}
        {row('swords', st('perWin'), `+${earn.roundWin}`)}
        {row('gamepad-2', st('perArcade'), `+${earn.arcadeWin}`)}
      </ul></section>
      <section aria-label={st('costs')}><h3>{st('costs')}</h3><ul className="info-rows costs">
        {row('coins', st('toStart'), `${startChips}`)}
        {cheapest !== null && row('gift', st(prices.length > 1 ? 'cheapest' : 'aPack'), `${cheapest}`)}
        {row('cherry', st('aSpin'), st('fromAmount', { amount: Math.min(...BETS) }))}
      </ul></section>
    </> : <p className="info-line"><Icon name="dices" size={18} /> {st('noChips')}</p>}
  </div>;
}
