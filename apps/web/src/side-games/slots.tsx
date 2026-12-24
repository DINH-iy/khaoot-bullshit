import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BETS, SLOT_SYMBOLS, SlotResultSchema, TWO_CHERRIES_PAYS, slotMultiplier, slotOdds, type Economy, type SlotResult, type SlotSymbol } from '@party/contracts';
import { Icon, type IconName } from '../presentation/icons.js';
import { BetPicker } from './bet-picker.js';
import { newId } from '../room/api.js';
import { calm, sideApi, sideProblem, st } from './side-api.js';

const emoji = (key: string) => SLOT_SYMBOLS.find(symbol => symbol.key === key)?.emoji ?? '❔';
const name = (key: string) => { const index = SLOT_SYMBOLS.findIndex(symbol => symbol.key === key); return st('symbols').split('|')[index] ?? key; };

/** What the slot machine pays (shown in the side games' (i) while the slot machine is open). */
export function SlotPays() {
  return <ul className="slot-pays">{SLOT_SYMBOLS.map(symbol => <li key={symbol.key}><span aria-hidden="true">{symbol.emoji.repeat(3)}</span><span className="visually-hidden">{st('three', { symbol: name(symbol.key) })}</span><strong>×{symbol.pays}</strong></li>)}
    <li><span aria-hidden="true">🍒🍒</span><span className="visually-hidden">{st('twoCherries')}</span><strong>{TWO_CHERRIES_PAYS === 1 ? st('betBack') : `×${TWO_CHERRIES_PAYS}`}</strong></li></ul>;
}

const ODDS = slotOdds();
const oneIn = (chance: number) => st('oneIn', { count: Math.round(1 / chance).toLocaleString() });
const lineName = (line: typeof ODDS.lines[number]) => line.symbols.length === 2 ? st('twoCherries') : st('three', { symbol: name(line.symbols[0]!) });

/** The odds sheet (board 52, 03): every line with what it pays for your bet and how often it comes, then how you get chips. */
export function SlotOdds({ bet, chips: forChips, economy }: { bet: number; chips: boolean; economy: Economy | undefined }) {
  const stake = forChips ? bet : 1;
  const rows: [IconName, string, string][] = economy ? [['star', st('oddsPoint'), `+${economy.earn.perPoint}`], ['trophy', st('firstPlace'), `+${economy.earn.place[0]}`],
    ['medal', st('oddsPlaces'), `+${economy.earn.place[1]} · ${economy.earn.place[2]} · ${economy.earn.played}`], ['swords', st('oddsDuel'), `+${economy.earn.roundWin}`]] : [];
  return <div className="slot-odds">
    <table className="slot-odds-table"><thead><tr><th scope="col">{st('oddsMiddle')}</th><th scope="col">{forChips ? st('oddsPays') : st('oddsTimes')}</th><th scope="col">{st('oddsHowOften')}</th></tr></thead>
      <tbody>{[...ODDS.lines].sort((a, b) => a.pays - b.pays).map(line => <tr key={line.key}>
        <th scope="row"><span aria-hidden="true">{line.symbols.map(symbol => emoji(symbol)).join('')}</span><span className="visually-hidden">{lineName(line)}</span></th>
        <td>{forChips ? (line.pays * stake).toLocaleString() : `×${line.pays}`}</td><td>{oneIn(line.chance)}</td></tr>)}</tbody></table>
    <p className="slot-odds-note">{forChips ? `${st('oddsYourBet', { amount: bet.toLocaleString() })} ` : ''}{st('oddsNote', { count: ODDS.backOfHundred })}</p>
    {forChips && rows.length > 0 && <section aria-labelledby="slot-odds-earn"><h3 id="slot-odds-earn">{st('oddsEarn')}</h3>
      <ul className="bj-rule-rows">{rows.map(([icon, label, value]) => <li key={label}><Icon name={icon} size={20} /><span>{label}</span><strong>{value}</strong></li>)}</ul></section>}
  </div>;
}

const stopTimes = [950, 1450, 1960] as const;
const reelSymbols = SLOT_SYMBOLS.map(symbol => symbol.key);
const neighbor = (symbol: SlotSymbol, delta: number) => reelSymbols[(reelSymbols.indexOf(symbol) + delta + reelSymbols.length) % reelSymbols.length]!;

function Reel({ index, previous, target, waiting }: { index: number; previous: SlotSymbol; target: SlotSymbol | undefined; waiting: boolean }) {
  const steps = 12 + index * 6;
  const at = target ?? previous;
  const strip = target ? [neighbor(previous, -1), previous, ...Array.from({ length: steps - 1 }, (_, step) => reelSymbols[(step + index) % reelSymbols.length]!),
    target, neighbor(target, 1)]
    : waiting ? Array.from({ length: 2 * reelSymbols.length + 2 }, (_, i) => reelSymbols[(i + index) % reelSymbols.length]!)
    : [neighbor(at, -1), at, neighbor(at, 1)];
  const style = { '--reel-steps': target ? steps : reelSymbols.length, '--reel-duration': `${stopTimes[index]}ms` } as CSSProperties;
  return <span className="reel" aria-hidden="true">
    <span className={`reel-strip${target ? ' landing' : waiting ? ' rolling' : ''}`} style={style}>
      {strip.map((symbol, i) => <span className="reel-symbol" key={i}>{emoji(symbol)}</span>)}
    </span>
  </span>;
}

/** The server draws the symbols. The reel strips slow down and stop on those exact symbols. */
export function Slots({ sessionId, balance, onBalance, chips: forChips, bet, onBet, onOdds }: { sessionId: string; balance: number; onBalance: (balance: number) => void; chips: boolean;
  bet: typeof BETS[number]; onBet: (bet: typeof BETS[number]) => void; onOdds: () => void }) {
  const [result, setResult] = useState<SlotResult>();
  const [landing, setLanding] = useState<SlotResult>();
  const [spinning, setSpinning] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; clearTimeout(timer.current); };
  }, []);
  const spin = async () => {
    if (spinning) return;
    setSpinning(true);
    setError('');
    const finish = (outcome: SlotResult) => {
      if (!active.current) return;
      setResult(outcome);
      setLanding(undefined);
      setSpinning(false);
      onBalance(outcome.balance);
    };
    try {
      const outcome = SlotResultSchema.parse(await sideApi(sessionId, '/slots', { roundId: newId(), bet }));
      if (!active.current) return;
      if (calm()) finish(outcome);
      else {
        setLanding(outcome);
        timer.current = setTimeout(() => finish(outcome), stopTimes[2] + 80);
      }
    } catch (cause) {
      if (active.current) { setError(sideProblem(cause)); setSpinning(false); }
    }
  };
  const won = result && (forChips ? result.payout > 0 : slotMultiplier(result.reels) > 0);
  // Board 52 (01, 02): the reels with the middle row lit, the result under them; the odds, the bet and Spin at the bottom.
  const best = ODDS.lines.find(line => line.key === 'cherry')!;
  return <div className="side-game slots">
    <div className="side-stage">
    <div className={`reels${!spinning && won ? ' reels-win' : ''}`} role="img" aria-label={result && !spinning ? st('reelsNamed', { list: result.reels.map(name).join(', ') }) : st('reels')}>
      {[0, 1, 2].map(index => <Reel key={`${landing?.roundId ?? (spinning ? 'rolling' : 'idle')}:${index}`} index={index}
        previous={result?.reels[index] ?? (['bell', 'diamond', 'cherry'] as const)[index]!} target={landing?.reels[index]} waiting={spinning} />)}
      <span className="reels-line" aria-hidden="true" />
    </div>
    <p className={`slot-result${!spinning && won ? ' is-win' : ''}`} role="status">{spinning ? <span className="visually-hidden">{st('spinning')}</span> : !result ? st('lineUpShort') : won ? (forChips ? st('plusChips', { count: result.payout.toLocaleString() }) : st('winner', { times: slotMultiplier(result.reels) })) : st('noLuck')}</p>
    </div>
    <div className="side-controls">
    <button type="button" className="slot-odds-row" aria-haspopup="dialog" onClick={onOdds}><Icon name="trophy" size={22} />
      <span><strong>{st('theOdds')}</strong><small>{st('oddsWin', { count: ODDS.winOneIn })}</small></span>
      <span className="slot-odds-best" aria-hidden="true">{best.symbols.map(symbol => emoji(symbol)).join('')}</span><b aria-hidden="true">×{best.pays}</b><Icon name="chevron-right" size={18} /></button>
    {forChips && <BetPicker amounts={BETS} value={bet} onChange={onBet} disabled={spinning} />}
    {error && <p role="alert" className="error">{error}</p>}
    <button type="button" className="primary side-go" disabled={spinning || (forChips && balance < bet)} onClick={() => void spin()}>{spinning ? st('goodLuck') : forChips ? st('spinFor', { amount: bet.toLocaleString() }) : st('spin')}</button>
    </div>
  </div>;
}
