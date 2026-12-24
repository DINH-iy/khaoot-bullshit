import { useState } from 'react';
import {
  NetworkErrorCodeSchema, RouletteTableResultSchema, rouletteColor, rouletteStake, type RouletteBets, type RouletteTableResult, type RouletteTableSpin,
} from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { RouletteBoard, RouletteReveal } from '../minigames/red-or-black-roulette/roulette.js';
import { newId } from '../room/api.js';
import { sideApi, sideProblem, st } from './side-api.js';

/**
 * Roulette on the phone, between rounds (board 52, 13 and 14), in two screens: your bets on the same table as the hosted
 * round, then the wheel with where it landed, your last numbers, and New bets or Same again. Play chips are the stakes.
 */
export function SoloRoulette({ sessionId, balance, onBalance, forChips }: {
  sessionId: string; balance: number; onBalance: (balance: number) => void; forChips: boolean;
}) {
  const wheel = useTexts('roulette');
  const [result, setResult] = useState<RouletteTableResult>();
  const [spinning, setSpinning] = useState<RouletteTableSpin>();
  const [retry, setRetry] = useState<RouletteTableSpin>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [table, setTable] = useState(0);

  async function spin(request: RouletteTableSpin) {
    if (busy) return;
    setBusy(true); setError(''); setSpinning(request);
    try {
      const next = RouletteTableResultSchema.parse(await sideApi(sessionId, '/roulette', request));
      setResult(next); onBalance(next.balance); setRetry(undefined);
    } catch (cause) {
      const code = NetworkErrorCodeSchema.safeParse(cause instanceof Error ? cause.message : null);
      setRetry(!code.success || code.data === 'GAME_UNAVAILABLE' ? request : undefined);
      setError(sideProblem(cause));
    } finally { setBusy(false); }
  }
  const again = (bets: RouletteBets) => void spin({ roundId: newId(), bets });

  // The bets: a fresh table each time.
  if (!spinning) return <div className="side-game roulette-side">
    <RouletteBoard key={table} stakes={forChips} unit="chips" limit={balance} disabled={busy} action={st('spin')} onSubmit={again} />
    {error && <p role="alert" className="error">{error}</p>}
    <small className="hint">{wheel('rules')}</small>
  </div>;

  const shown = result?.roundId === spinning.roundId ? result : undefined;
  const net = shown ? shown.payout - rouletteStake(shown.bets) : 0;
  const stake = rouletteStake(spinning.bets);
  return <div className="side-game roulette-side roulette-spin">
    <div className="side-stage">
      {shown ? <>
        <RouletteReveal key={shown.roundId} pocket={shown.roulette} animate />
        <p className={`roulette-net${net > 0 ? ' is-win' : ''}`}>{!forChips || !stake ? '' : net > 0 ? st('plusChips', { count: net.toLocaleString() }) : net < 0 ? st('minusChips', { count: (-net).toLocaleString() }) : st('bjBetBack')}</p>
        {shown.recent && shown.recent.length > 0 && <div className="roulette-recent"><p>{st('beforeThis')}</p>
          <ol aria-label={st('beforeThis')}>{shown.recent.map((pocket, index) => <li key={index} className={rouletteColor(pocket)}>
            <span aria-hidden="true">{pocket}</span><span className="visually-hidden">{wheel('boardNumber', { number: pocket, color: wheel(rouletteColor(pocket)) })}</span></li>)}</ol></div>}
      </> : <p className="roulette-wait" role="status">{wheel('noMoreBets')}</p>}
    </div>
    <div className="side-controls">
      {error && <p role="alert" className="error">{error}</p>}
      {retry ? <button type="button" className="primary side-go" disabled={busy} onClick={() => void spin(retry)}>{wheel('retry')}</button>
        : <div className="roulette-next">
          <button type="button" className="roulette-new" disabled={busy} onClick={() => { setSpinning(undefined); setTable(table + 1); }}>{st('newBets')}</button>
          <button type="button" className="primary" disabled={busy || !shown || (forChips && stake > balance)} onClick={() => again(spinning.bets)}><Icon name="rotate-ccw" size={20} />{st('sameAgain')}</button>
        </div>}
    </div>
  </div>;
}
