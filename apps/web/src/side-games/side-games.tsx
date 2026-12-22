import { CountUp } from '../ui/motion-hooks.js';
import { useLayoutEffect, useRef, useState } from 'react';
import { BETS, HEAD_TO_HEAD_GAMES, packPrice, REFILL_CHIPS, type HeadToHeadKey, type PhoneMenuAction, type PhoneMenuIcons, type Wallet } from '@party/contracts';
import { GameSymbol } from '../presentation/game-symbol.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import { PhoneMenuIcon } from '../room-extras/phone-menu-icon.js';
import { SlotPays, Slots } from './slots.js';
import { Blackjack } from './blackjack.js';
import { SoloRoulette } from './roulette-table.js';
import { SoloCoin } from './prediction.js';
import { Packs } from './packs.js';
import { Board } from './board.js';
import { chips, sideApi, sideProblem, st } from './side-api.js';
import type { useSideWallet } from './use-side-wallet.js';
import './side-games.css';

const TABS = [
  { key: 'slots', icon: 'slots', label: 'nSlots', short: 'tSlots' },
  { key: 'blackjack', icon: 'blackjack', label: 'nBlackjack', short: 'tBlackjack' },
  { key: 'red-or-black-roulette', icon: 'roulette', label: 'nRoulette', short: 'tRoulette' },
  { key: 'heads-or-tails', icon: 'coin', label: 'nCoin', short: 'tCoin' },
  { key: 'packs', icon: 'packs', label: 'nPacks', short: 'tPacks' },
  { key: 'board', icon: 'leaderboard', label: 'nBoard', short: 'tBoard' },
] as const satisfies readonly { key: string; icon: PhoneMenuAction; label: Parameters<typeof st>[0]; short: Parameters<typeof st>[0] }[];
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
      {showingPicker && withChips && wallet && <div className="side-top">
        
        {withChips && wallet && <p className="chip-pill" title={chips(wallet.balance)}><Icon name="coins" size={18} /> <strong><span className="visually-hidden">{st('chipsLabel')}</span><CountUp value={wallet.balance} format={count => count.toLocaleString()} /></strong>{wallet.account === 'guest' && <span className="visually-hidden">{st('roomOnly')}</span>}</p>}
      </div>}
      {withChips && wallet?.canRefill && <button type="button" className="small-button refill" onClick={refill}>{st('refill', { count: REFILL_CHIPS })}</button>}
      {info && wallet && <SideInfo wallet={wallet} tab={showingPicker ? undefined : tab} />}
      {error && <p role="alert" className="error">{error}</p>}
      {showingPicker && <SideGameList picker={picker} tabs={tabs} current={tab} icons={icons} withChips={withChips} onChallenge={onChallenge}
        onPick={key => { moveFocus.current = true; onSelect(key); setPicking(false); setInfo(false); }} />}
      {/* On a game's page the (i) takes the page (board Side_wallet); back to the game with the (i) again. */}
      {!showingPicker && current && !(info && wallet) && <div role="region" inert={paused} aria-label={st(current.label)} aria-busy={!wallet && !state.error}>
        {!wallet && (state.error ? <><p role="alert" className="error">{state.error}</p>
          <button type="button" className="small-button" onClick={state.retry}>{st('retry')}</button></> : <p className="hint" role="status">{st('openingGame')}</p>)}
        {wallet && <>
          {tab === 'slots' && <Slots sessionId={sessionId} balance={wallet.balance} onBalance={setBalance} chips={withChips} />}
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
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); moveFocus.current = true; setPicking(true); } }}>
    <header className="side-page-bar">
      <button ref={switcher} type="button" className="sheet-back" aria-label={`${st(current.label)}${st('chooseOther')}`} title={st('chooseOther').replace(/[()]/g, '').trim()} onClick={() => { moveFocus.current = true; setPicking(true); setInfo(false); }}>
        <Icon name="chevron-left" size={22} /><span hidden><PhoneMenuIcon action={current.icon} icons={icons} /></span></button>
      <h2>{st(current.label)}</h2>
      {withChips && wallet && <p className="chip-pill" title={chips(wallet.balance)}><Icon name="coins" size={16} /><strong><CountUp value={wallet.balance} format={count => count.toLocaleString()} /></strong></p>}
      {about}
      <button type="button" className="sheet-close" aria-label={st('closeGames')} onClick={onClose}><Icon name="x" size={20} /></button>
    </header>
    {pausedBar}
    <div className="side-page-body">{body}</div>
  </div>;
  return <BottomSheet title={title} onClose={onClose} resizable actions={enabled ? about : undefined}>
    {pausedBar}{body}
  </BottomSheet>;
}

type Mode = 'solo' | 'versus' | 'chips';
const MODE_TEXT = { solo: 'modeSolo', versus: 'modeVersus', chips: 'modeChips' } as const;
/** What each side game is: alone, against someone, for chips (canvas page 15, LobbyPhoneGames). */
const MODES: Record<SideGame, Mode[]> = { slots: ['solo', 'chips'], blackjack: ['solo', 'chips'], 'red-or-black-roulette': ['solo', 'chips'], 'heads-or-tails': ['solo', 'chips'], packs: ['solo'], board: [] };

/**
 * All side games as a list (canvas board LobbyPhoneGames): find a game, filter by Solo / Against someone / Chips (a coloured
 * dot and the word, never colour alone), each row with its icon, name and modes. Head-to-head games open the challenges.
 */
function SideGameList({ picker, tabs, current, icons, withChips, onPick, onChallenge }: { picker: React.RefObject<HTMLUListElement | null>; tabs: readonly (typeof TABS)[number][];
  current: SideGame | undefined; icons: PhoneMenuIcons | undefined; withChips: boolean; onPick: (game: SideGame) => void; onChallenge: ((game: HeadToHeadKey) => void) | undefined }) {
  const [query, setQuery] = useState(''); const [mode, setMode] = useState<Mode | null>(null);
  type Row = { key: string; name: string; modes: Mode[]; icon: React.ReactNode; open: () => void; current?: boolean };
  const rows: Row[] = [
    ...tabs.map(entry => ({ key: entry.key, name: st(entry.label), modes: MODES[entry.key].filter(value => value !== 'chips' || withChips), icon: <PhoneMenuIcon action={entry.icon} icons={icons} />,
      open: () => onPick(entry.key), current: entry.key === current })),
    ...(onChallenge ? (Object.keys(HEAD_TO_HEAD_GAMES) as HeadToHeadKey[]).map(game => ({ key: game, name: HEAD_TO_HEAD_GAMES[game].name, modes: ['versus' as Mode],
      icon: <GameSymbol game={game} />, open: () => onChallenge(game) })) : []),
  ];
  const needle = query.trim().toLocaleLowerCase();
  const shown = rows.filter(row => (!mode || row.modes.includes(mode)) && (!needle || row.name.toLocaleLowerCase().includes(needle)));
  const filters: Mode[] = withChips ? ['solo', 'versus', 'chips'] : ['solo', 'versus'];
  return <div className="side-list">
    <label className="side-list-search"><Icon name="search" size={16} /><input type="search" value={query} placeholder={st('findGame')} aria-label={st('findGame')} onChange={event => setQuery(event.target.value)} /></label>
    <div className="side-list-filters" role="radiogroup" aria-label={st('sideGames')}>
      <button type="button" role="radio" aria-checked={mode === null} onClick={() => setMode(null)}>{st('modeAll')}</button>
      {filters.map(value => <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(mode === value ? null : value)}>
        <span className={`mode-dot ${value}`} aria-hidden="true" />{st(MODE_TEXT[value])}</button>)}
    </div>
    <ul ref={picker} className="side-list-rows" aria-label={st('sideGames')}>{shown.map(row => <li key={row.key}>
      {/* The name is the button's name; the modes are read as its description. */}
      <button type="button" aria-current={row.current ? 'true' : undefined} aria-describedby={row.modes.length ? `side-modes-${row.key}` : undefined} onClick={row.open}>
        <span className="side-list-icon" aria-hidden="true">{row.icon}</span>
        <span className="side-list-text"><strong>{row.name}</strong>{row.modes.length > 0 && <span className="side-list-tags" aria-hidden="true">{row.modes.map(value =>
          <span key={value} className="mode-tag"><span className={`mode-dot ${value}`} />{st(MODE_TEXT[value])}</span>)}</span>}</span>
        <Icon name="chevron-right" size={18} /></button>
      {row.modes.length > 0 && <span id={`side-modes-${row.key}`} className="visually-hidden">{row.modes.map(value => st(MODE_TEXT[value])).join(', ')}</span>}</li>)}</ul>
    {shown.length === 0 && <p className="hint" role="status">{st('noGame')}</p>}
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
