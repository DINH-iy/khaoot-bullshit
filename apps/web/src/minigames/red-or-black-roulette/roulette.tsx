import { useId, useState, type CSSProperties } from 'react';
import {
  ROULETTE_CHIPS, ROULETTE_MAX_PER_PICK, ROULETTE_ORDER, ROULETTE_POCKETS, rouletteStake, rouletteColor, roulettePays,
  type RouletteBets, type RouletteOutside, type RouletteTablePick,
} from '@party/contracts';
import { translate, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import type { Result } from '../shared/countdown.js';
import './roulette.css';

/**
 * One roulette everywhere: the hosted minigame and the arcade (stakes in points)
 * and the phone side game (stakes in play chips) share this table, this wheel
 * and the payouts in the contracts' roulette rules.
 */

const pickName = (t: (key: TextKeyOf<'roulette'>, values?: Record<string, string | number>) => string, guess: RouletteTablePick) =>
  typeof guess === 'number' ? String(guess) : t(guess);
/** The bets in words: "Red 10 · 17 5", or just the picks when they were free. */
export function betSummary(bets: RouletteBets): string {
  const t = (key: TextKeyOf<'roulette'>, values?: Record<string, string | number>) => translate('roulette', key, values);
  return bets.map(entry => entry.bet ? `${pickName(t, entry.guess)} ${entry.bet}` : pickName(t, entry.guess)).join(' · ');
}

const pocketAngle = 360 / ROULETTE_POCKETS;
const segments = ROULETTE_ORDER.map((pocket, index) => (
  `var(--roulette-${rouletteColor(pocket)}) ${index * pocketAngle}deg ${(index + 1) * pocketAngle}deg`
));
const wheelColors = `conic-gradient(from ${-pocketAngle / 2}deg, ${segments.join(', ')})`;

/**
 * The wheel turns one way while the ball rolls the other way around the rim,
 * drops, bounces and settles in the winning pocket, then rides it until the
 * wheel stops. With less motion the wheel shows its final position at once.
 */
export function RouletteReveal({ pocket, animate }: { pocket: number; animate: boolean }) {
  const t = useTexts('roulette');
  const color = rouletteColor(pocket);
  const index = ROULETTE_ORDER.findIndex(value => value === pocket);
  const style = { '--roulette-stop': `${-index * pocketAngle}deg`, '--roulette-pocket': `${index * pocketAngle}deg`, '--roulette-pockets': wheelColors } as CSSProperties;
  return <div className={`roulette-reveal${animate ? ' roulette-animated' : ''}`}>
    {animate && <div className="roulette-display" style={style} aria-hidden="true">
      <div className="roulette-wheel">
        {ROULETTE_ORDER.map((value, at) =>
          <span key={value} className="roulette-wheel-number" style={{ '--pocket-angle': `${at * pocketAngle}deg` } as CSSProperties}>{value}</span>)}
        <span className="roulette-ball-seat"><span className="roulette-ball" /></span>
        <span className="roulette-turret" />
      </div>
      <span className="roulette-ball-orbit"><span className="roulette-ball" /></span>
    </div>}
    <p className={`roulette-result ${color}`} role="status">{pocket} · {t(color)}</p>
  </div>;
}

const NUMBERS = { left: Array.from({ length: 18 }, (_, at) => at + 1), right: Array.from({ length: 18 }, (_, at) => at + 19) };
const OUTSIDE_ROWS: RouletteOutside[][] = [['dozen1', 'dozen2', 'dozen3', 'column1', 'column2', 'column3'], ['low', 'even', 'red', 'black', 'odd', 'high']];
// On the table, columns carry a short label; their full name is what assistive technology reads.
const shortLabel = (guess: RouletteOutside) => guess === 'column1' ? 'column1Short' : guess === 'column2' ? 'column2Short' : guess === 'column3' ? 'column3Short' : guess;

/**
 * The betting table. With stakes, players pick a chip and tap squares to stack
 * it (up to `limit` in all); without, one tap picks one free bet. The table
 * keeps the bets until `onSubmit`; remount it (a new key) to clear it.
 */
export function RouletteBoard({ stakes, limit, disabled, action, onSubmit }: {
  stakes: boolean; limit: number; disabled: boolean; action: string; onSubmit: (bets: RouletteBets) => void;
}) {
  const t = useTexts('roulette');
  const group = useId();
  const chips = stakes ? ROULETTE_CHIPS.filter(amount => amount <= limit) : [];
  const [chip, setChip] = useState<number>(chips[0] ?? 0);
  const [placed, setPlaced] = useState<{ guess: RouletteTablePick; bet: number }[]>([]);
  const stake = rouletteStake(placed);
  const totals = new Map<RouletteTablePick, number>();
  for (const { guess, bet } of placed) totals.set(guess, (totals.get(guess) ?? 0) + bet);
  const bets: RouletteBets = [...totals].map(([guess, bet]) => ({ guess, bet }));

  const square = (guess: RouletteTablePick, extra = '') => {
    const color = typeof guess === 'number' ? rouletteColor(guess) : guess === 'red' || guess === 'black' ? guess : 'outside';
    const amount = totals.get(guess);
    const name = typeof guess === 'number' ? t('boardNumber', { number: guess, color: t(rouletteColor(guess)) }) : t(guess);
    const title = `${name}, ${roulettePays(guess)}:1`;
    const full = chip > 0 && (stake + chip > limit || (amount ?? 0) + chip > ROULETTE_MAX_PER_PICK);
    return <button key={guess} className={`roulette-square ${color}${extra}`} type="button" aria-pressed={amount !== undefined}
      aria-label={amount ? `${title}, ${amount}` : title} disabled={disabled || full}
      onClick={() => setPlaced(entries => chip === 0 ? [{ guess, bet: 0 }] : [...entries.filter(entry => entry.bet > 0), { guess, bet: chip }])}>
      <span>{typeof guess === 'number' ? guess : t(shortLabel(guess))}</span>{Boolean(amount) && <span className="roulette-chip">{amount}</span>}
    </button>;
  };

  return <div className="roulette-table">
    {chips.length > 0 && <fieldset className="roulette-chips" disabled={disabled}><legend className="visually-hidden">{t('chip')}</legend>
      {[0, ...chips].map(amount => <label key={amount} className={chip === amount ? 'chosen' : ''}>
        <input type="radio" name={group} checked={chip === amount} onChange={() => {
          // A free pick and staked chips do not mix on one spin.
          if ((amount === 0) !== (chip === 0)) setPlaced([]);
          setChip(amount);
        }} />{amount === 0 ? t('free') : amount}</label>)}
    </fieldset>}
    <p className="roulette-hint">{t(chip ? 'place' : 'freeHint')}</p>
    <div className="roulette-board" role="group" aria-label={t('board')}>
      {square(0, ' zero')}
      <div className="roulette-numbers">{NUMBERS.left.map(value => square(value))}</div>
      <div className="roulette-numbers">{NUMBERS.right.map(value => square(value))}</div>
      {OUTSIDE_ROWS.map(row => <div key={row[0]} className="roulette-outside">{row.map(guess => square(guess))}</div>)}
    </div>
    <div className="roulette-controls">
      <span className="roulette-stake">{chip ? t('stake', { amount: stake, limit }) : t('freeStake')}</span>
      <button type="button" className="ghost small-button roulette-undo" aria-label={t('undo')} title={t('undo')} disabled={disabled || placed.length === 0}
        onClick={() => setPlaced(entries => entries.slice(0, -1))}><span aria-hidden="true">↶</span></button>
      <button type="button" className="primary" disabled={disabled || bets.length === 0} onClick={() => onSubmit(bets)}>{action}</button>
    </div>
  </div>;
}

/** The hosted round and the arcade: bet points (up to `limit`) on the one shared spin. */
export function RoulettePhone({ limit, disabled, onResult }: { limit: number; disabled: boolean; onResult: (result: Result) => void }) {
  const t = useTexts('roulette');
  return <RouletteBoard stakes={limit > 0} limit={limit} disabled={disabled} action={t('lockIn')}
    onSubmit={bets => onResult({ value: rouletteStake(bets), bets })} />;
}
