import { useId, useState, type CSSProperties } from 'react';
import {
  ROULETTE_CHIPS, ROULETTE_MAX_PER_PICK, ROULETTE_ORDER, ROULETTE_POCKETS, rouletteStake, rouletteColor, roulettePays,
  type RouletteBets, type RouletteOutside, type RouletteTablePick,
} from '@party/contracts';
import { translate, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { currentLanguage } from '../../i18n/language.js';
import { Icon } from '../../presentation/icons.js';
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

// The numbers in six rows of six, in order (page 68); red, the 0 and black under them, then the other bets.
const NUMBERS = Array.from({ length: 36 }, (_, index) => index + 1);
const OUTSIDE_ROWS: RouletteOutside[][] = [['dozen1', 'dozen2', 'dozen3', 'column1', 'column2', 'column3'], ['low', 'even', 'odd', 'high']];
// On the table, columns carry a short label; their full name is what assistive technology reads.
const shortLabel = (guess: RouletteOutside) => guess === 'column1' ? 'column1Short' : guess === 'column2' ? 'column2Short' : guess === 'column3' ? 'column3Short' : guess;
const amount = (value: number) => value.toLocaleString(currentLanguage());

// The player's own chip (✎, board Mg_rouletteCustom): any amount up to their balance, kept on this device for the next tables.
const OWN_CHIP_KEY = 'party.roulette.ownChip';
const readOwnChip = () => { try { const value = Number(localStorage.getItem(OWN_CHIP_KEY)); return Number.isInteger(value) && value > 0 ? value : null; } catch { return null; } };
const saveOwnChip = (value: number) => { try { localStorage.setItem(OWN_CHIP_KEY, String(value)); } catch { /* private mode: the chip lasts this table */ } };

/**
 * The betting table, the same everywhere (the hosted round, the arcade, the side game, the editor's practice). With stakes,
 * players pick a chip (or type their own) and tap squares to stack it (up to `limit` in all); without, one tap picks one
 * free bet. `unit` names what `limit` counts. The table keeps the bets until `onSubmit`; remount it (a new key) to clear it.
 */
export function RouletteBoard({ stakes, limit, disabled, action, actionFor, onSubmit, unit = 'points' }: {
  stakes: boolean; limit: number; disabled: boolean; action: string; /** What the button says once there is a stake (“Lock in 10”). */ actionFor?: (stake: string) => string; onSubmit: (bets: RouletteBets) => void; unit?: 'points' | 'chips';
}) {
  const t = useTexts('roulette');
  const group = useId();
  const most = Math.min(limit, ROULETTE_MAX_PER_PICK);
  const chips = stakes ? ROULETTE_CHIPS.filter(value => value <= limit) : [];
  const [own, setOwn] = useState<number | null>(() => stakes ? readOwnChip() : null);
  const ownChip = own === null ? null : Math.min(own, most);
  const [chip, setChip] = useState<number | 'own'>(chips[0] ?? 0);
  const [editing, setEditing] = useState(false); const [draft, setDraft] = useState('');
  const value = chip === 'own' ? ownChip ?? 0 : chip;
  const [placed, setPlaced] = useState<{ guess: RouletteTablePick; bet: number }[]>([]);
  const stake = rouletteStake(placed);
  const totals = new Map<RouletteTablePick, number>();
  for (const { guess, bet } of placed) totals.set(guess, (totals.get(guess) ?? 0) + bet);
  const bets: RouletteBets = [...totals].map(([guess, bet]) => ({ guess, bet }));
  const typed = Number(draft); const validOwn = Number.isInteger(typed) && typed >= 1 && typed <= most;

  const pick = (next: number | 'own') => {
    // A free pick and staked chips do not mix on one spin (the own chip is always a staked chip, even before it has an amount).
    if ((next === 0) !== (chip === 0)) setPlaced([]);
    setChip(next);
  };
  const square = (guess: RouletteTablePick, extra = '') => {
    const color = typeof guess === 'number' ? rouletteColor(guess) : guess === 'red' || guess === 'black' ? guess : 'outside';
    const on = totals.get(guess);
    const name = typeof guess === 'number' ? t('boardNumber', { number: guess, color: t(rouletteColor(guess)) }) : t(guess);
    const title = `${name}, ${roulettePays(guess)}:1`;
    const full = value > 0 && (stake + value > limit || (on ?? 0) + value > ROULETTE_MAX_PER_PICK);
    return <button key={guess} className={`roulette-square ${color}${extra}`} type="button" aria-pressed={on !== undefined}
      aria-label={on ? `${title}, ${on}` : title} disabled={disabled || full || (chip === 'own' && ownChip === null)}
      onClick={() => setPlaced(entries => value === 0 ? [{ guess, bet: 0 }] : [...entries.filter(entry => entry.bet > 0), { guess, bet: value }])}>
      <span>{typeof guess === 'number' ? guess : t(shortLabel(guess))}</span>{Boolean(on) && <span className="roulette-chip">{amount(on!)}</span>}
    </button>;
  };

  return <div className="roulette-table">
    {stakes && <p className="roulette-head"><span>{t(unit === 'chips' ? 'yourChips' : 'yourPoints')} <strong>{amount(limit)}</strong></span><strong className="roulette-stake">{value || stake ? t('stake', { amount: amount(stake), limit: amount(limit) }) : t('freeStake')}</strong></p>}
    {chips.length > 0 && <fieldset className="roulette-chips" disabled={disabled}><legend className="visually-hidden">{t('chip')}</legend>
      {[0, ...chips].map(option => <label key={option} className={chip === option ? 'chosen' : ''}>
        <input type="radio" name={group} checked={chip === option} onChange={() => { pick(option); setEditing(false); }} /><span>{option === 0 ? t('free') : amount(option)}</span></label>)}
      {/* The own chip: ✎ until it has an amount; tapped when chosen (or without an amount) it opens the amount field. */}
      <label className={`roulette-own-chip${chip === 'own' ? ' chosen' : ''}`} title={t('ownChip')}>
        <input type="radio" name={group} checked={chip === 'own'} aria-label={ownChip === null ? t('ownChip') : t('ownChipAmount', { amount: amount(ownChip) })}
          onChange={() => { pick('own'); if (ownChip === null) { setDraft(''); setEditing(true); } }}
          onClick={() => { if (chip === 'own' && ownChip !== null) { setDraft(String(ownChip)); setEditing(open => !open); } }} />
        <span>{ownChip === null ? <Icon name="pencil" size={18} /> : amount(ownChip)}</span></label>
    </fieldset>}
    {editing && <form className="roulette-own" onSubmit={event => { event.preventDefault(); if (!validOwn) return; setOwn(typed); saveOwnChip(typed); setEditing(false); }}>
      <label><span>{t('yourChip')}</span><input inputMode="numeric" autoFocus value={draft} onChange={event => setDraft(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
      <button type="submit" className="primary" disabled={!validOwn}>{t('useChip')}</button>
    </form>}
    {editing && <small className="roulette-own-hint">{t(unit === 'chips' ? 'ownHintChips' : 'ownHintPoints', { amount: amount(most) })}</small>}
    {!editing && <p className="visually-hidden">{t(value ? 'place' : 'freeHint')}</p>}
    <div className="roulette-board" role="group" aria-label={t('board')}>
      {NUMBERS.map(number => square(number))}
      <div className="roulette-colours">{square('red', ' is-wide')}{square(0, ' is-wide')}{square('black', ' is-wide')}</div>
      {OUTSIDE_ROWS.map(row => <div key={row[0]} className={`roulette-outside of-${row.length}`}>{row.map(guess => square(guess, ' outside-bet'))}</div>)}
    </div>
    <div className="roulette-controls">
      <button type="button" className="play-second roulette-undo" aria-label={t('undo')} title={t('undo')} disabled={disabled || placed.length === 0}
        onClick={() => setPlaced(entries => entries.slice(0, -1))}><Icon name="undo-2" size={26} /></button>
      <button type="button" className="mg-field-action" disabled={disabled || bets.length === 0} onClick={() => onSubmit(bets)}>{stake > 0 && actionFor ? actionFor(amount(stake)) : action}</button>
    </div>
  </div>;
}

/** The hosted round and the arcade: bet points (up to `limit`) on the one shared spin. */
export function RoulettePhone({ limit, disabled, onResult }: { limit: number; disabled: boolean; onResult: (result: Result) => void }) {
  const t = useTexts('roulette'); const k = useTexts('minigame-kit');
  return <RouletteBoard stakes={limit > 0} limit={limit} disabled={disabled} action={t('lockIn')} actionFor={stake => k('lockInValue', { value: stake })}
    onSubmit={bets => onResult({ value: rouletteStake(bets), bets })} />;
}
