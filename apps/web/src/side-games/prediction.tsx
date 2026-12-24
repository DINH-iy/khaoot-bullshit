import { useState } from 'react';
import { BETS, COIN_SIDES, CoinResultSchema, NetworkErrorCodeSchema, type CoinResult, type CoinSide } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { CoinFace } from '../minigames/heads-or-tails/coin.js';
import { Icon } from '../presentation/icons.js';
import { BetPicker } from './bet-picker.js';
import { newId } from '../room/api.js';
import { sideApi, sideProblem, st } from './side-api.js';

const stakes = [0, ...BETS] as const;
type FlipRequest = { roundId: string; bet: typeof stakes[number]; guess: CoinSide };

export function SoloCoin({ sessionId, balance, onBalance, forChips }: {
  sessionId: string; balance: number; onBalance: (balance: number) => void; forChips: boolean;
}) {
  const t = useTexts('coin');
  const [bet, setBet] = useState<FlipRequest['bet']>(0);
  const [result, setResult] = useState<CoinResult>();
  const [retry, setRetry] = useState<FlipRequest>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function flip(request: FlipRequest) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const next = CoinResultSchema.parse(await sideApi(sessionId, '/heads-or-tails', request));
      setResult(next);
      onBalance(next.balance);
      setRetry(undefined);
    } catch (cause) {
      const code = NetworkErrorCodeSchema.safeParse(cause instanceof Error ? cause.message : null);
      // When delivery is uncertain, retry the same flip and stake.
      setRetry(!code.success || code.data === 'GAME_UNAVAILABLE' ? request : undefined);
      setError(sideProblem(cause));
    } finally {
      setBusy(false);
    }
  }

  const pick = (guess: CoinSide) => void flip({ roundId: newId(), guess, bet: forChips ? bet : 0 });
  const won = result && result.guess === result.coin;
  const line = !result ? (forChips && bet ? st('winChips', { count: bet.toLocaleString() }) : st('forFunLine'))
    : result.bet ? (won ? st('plusChips', { count: result.bet.toLocaleString() }) : st('minusChips', { count: result.bet.toLocaleString() })) : t(won ? 'right' : 'wrong');
  const locked = busy || Boolean(retry) || (forChips && bet > balance);
  // Board 52 (04, 05): the coin in the middle, the question or where it landed under it; the bet and Heads · Tails at the bottom.
  return <div className="side-game solo-coin">
    <div className="side-stage">
      {/* The coin turns over and lands on its side (no turning with reduced motion). */}
      <span key={result?.roundId ?? 'idle'} className={result ? 'coin-flip' : undefined}><CoinFace side={result?.coin ?? 'heads'} /></span>
      <div className="coin-line" role="status"><b>{result ? st(result.coin === 'heads' ? 'coinHeads' : 'coinTails') : t('ask')}</b>
        <span key={result?.roundId} className={won && result.bet ? 'is-win' : ''}>{line}</span></div>
    </div>
    <div className="side-controls">
    {forChips && <BetPicker amounts={stakes} value={bet} onChange={setBet} disabled={busy || Boolean(retry)} max={balance} label={amount => amount === 0 ? t('noStake') : String(amount)} />}
    <div className="coin-buttons">{COIN_SIDES.map(side => <button key={side} type="button" className="primary" disabled={locked} onClick={() => pick(side)}>
      <Icon name={side === 'heads' ? 'crown' : 'star'} size={20} />{t(side)}</button>)}</div>
    {error && <p role="alert" className="error">{error}</p>}
    {retry && <button type="button" className="primary side-go" disabled={busy} onClick={() => void flip(retry)}>{t('retry')}</button>}
    </div>
  </div>;
}
