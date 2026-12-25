import type { CSSProperties } from 'react';
import { ROULETTE_ORDER, ROULETTE_POCKETS, rouletteColor, rouletteStake, type RouletteBets, type RouletteTablePick } from '@party/contracts';
import { translate } from '../../i18n/texts.js';
import { currentLanguage } from '../../i18n/language.js';
import { arrival, FEW, fitFaces } from '../measure.js';
import { at, Crown, f, Face, More, Points, Small, u, when } from '../parts.js';
import { decimal, resultText } from '../words.js';
import type { Entrant } from '../model.js';

/** How long the wheel turns before it says who won (as roulette.css). */
export const SPIN_SECONDS = 4.2;
const FILL = { red: '#B3243B', black: '#1c1b24', green: '#1F7A4F' } as const;
const pickName = (guess: RouletteTablePick) => { const name = typeof guess === 'number' ? String(guess) : translate('roulette', guess); return currentLanguage() === 'de' ? name : name.toLocaleLowerCase(currentLanguage()); };
/** “25 on red”, “43 on six bets”, or just the pick when it was free. */
export function betLine(bets: RouletteBets): string {
  const stake = rouletteStake(bets); if (!stake) return bets.map(bet => pickName(bet.guess)).join(' · ');
  return bets.length === 1 ? resultText('labelBetOn', { amount: decimal(stake), pick: pickName(bets[0]!.guess) }) : resultText('labelBetsOn', { amount: decimal(stake), bets: bets.length <= 9 ? resultText(`number${bets.length}` as 'number2') : bets.length });
}

/** The wheel with the ball on `pocket`; `waiting`: it still turns, without a ball to read anything from. */
export function Wheel({ pocket = 0, waiting = false, box = [80, 176, 560, 560] }: { pocket?: number; waiting?: boolean; box?: readonly [number, number, number, number] }) {
  const step = 360 / ROULETTE_POCKETS; const stop = ROULETTE_ORDER.findIndex(value => value === pocket); const point = (degrees: number) => { const turn = (degrees - 90) * Math.PI / 180; return `${(250 * Math.cos(turn)).toFixed(1)} ${(250 * Math.sin(turn)).toFixed(1)}`; };
  return <svg className="res-wheel" viewBox="-280 -280 560 560" aria-hidden="true" style={{ ...at(...box), '--spin': `${SPIN_SECONDS}s` } as CSSProperties}>
    <circle r="276" fill="#6B4226" /><circle r="262" fill="#C89B4F" />
    <g className={waiting ? 'be-turn' : 'res-wheel-turn'}>{ROULETTE_ORDER.map((value, index) => { const middle = (index - stop) * step; return <g key={value}><path d={`M0 0L${point(middle - step / 2)}A250 250 0 0 1 ${point(middle + step / 2)}z`} fill={FILL[rouletteColor(value)]} />
      <text transform={`rotate(${middle.toFixed(2)}) translate(0 -222)`} textAnchor="middle">{value}</text></g>; })}
      <circle r="156" fill="#C89B4F" /><circle r="148" fill="#2B1B12" /><circle r="30" fill="#C89B4F" /></g>
    {!waiting && <g className="res-wheel-ball"><circle cy="-178" r="14" fill="#fff" /></g>}</svg>;
}

/** Roulette: the wheel, the number, and what everybody's bets made. With many the best three, then who won and who lost. */
export function RouletteResult({ entrants: given, pocket, title }: { entrants: readonly Entrant[]; pocket: number; title: string }) {
  const entrants = [...given].sort((a, b) => Number(b.milli ?? 0) - Number(a.milli ?? 0)); const many = entrants.length > FEW.roulette; const winners = entrants.filter(entrant => entrant.winner);
  const rows = many ? (winners.length ? winners : entrants).slice(0, 3) : entrants; const height = many ? 78 : 104; const face = many ? 62 : 82; const rest = many ? entrants.filter(entrant => !rows.includes(entrant)) : [];
  const groups = [{ key: 'labelWon' as const, color: 'var(--ok)', people: rest.filter(entrant => entrant.winner) }, { key: 'labelLost' as const, color: 'var(--bad)', people: rest.filter(entrant => !entrant.winner) }].filter(group => group.people.length);
  const tall = 206 + (3 - rows.length) * 90; const share = (tall - 16 * (groups.length - 1)) / Math.max(1, groups.reduce((sum, group) => sum + Math.ceil(group.people.length / 11), 0));
  return <>
    <Wheel pocket={pocket} />
    <div className="res-in" style={{ ...at(720, 120, 656, 130), display: 'flex', alignItems: 'center', gap: u(28), ...when(0) }}><b style={{ display: 'grid', placeItems: 'center', flex: 'none', width: u(112), height: u(112), borderRadius: `min(${u(26)}, var(--r))`, background: FILL[rouletteColor(pocket)], color: '#fff', fontSize: u(62), fontWeight: 800 }}>{pocket}</b>
      <h2 className="res-head" data-fit="title" style={{ flex: 1, minWidth: 0, color: 'var(--t)', fontSize: 'calc(74 * var(--qu) * var(--fit, 1))' }}>{title}</h2></div>
    <div className="res-bets" style={{ ...at(720, many ? 268 : 276, 656), gap: u(many ? 12 : 14) }}>{rows.map((entrant, index) => <div key={entrant.key} className={`res-card res-in${entrant.winner && index === 0 ? ' is-won' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: u(many ? 18 : 20), height: u(height), padding: many ? `0 ${u(22)} 0 ${u(16)}` : `0 ${u(24)} 0 ${u(18)}`, ...when(arrival(index, rows.length, .3)) }}>
      <span className="res-small"><Face entrant={entrant} size={face} />{!many && entrant.winner && index === 0 && <Crown size={38} style={{ position: 'absolute', left: u(22), top: u(-26) }} />}</span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', ...(many ? { alignItems: 'baseline', gap: u(14) } : { flexDirection: 'column', gap: u(2) }) }}><b className="res-cut" style={{ fontSize: f(many ? 28 : 30), lineHeight: 1.15 }}>{entrant.name}</b><span className="res-value res-cut" style={{ fontSize: f(many ? 22 : 24) }}>{betLine(entrant.entry.bets ?? [])}</span></span>
      <Points milli={entrant.milli} size={many ? 28 : 30} /></div>)}</div>
    {groups.length > 0 && <div className="res-bets" style={{ ...at(720, 758 - tall, 656, tall), justifyContent: 'center', gap: u(16) }}>{groups.map(group => { const fit = fitFaces(group.people.length, 566, Math.max(44, share * Math.ceil(group.people.length / 11)), { largest: 44, gap: 4 });
      return <div key={group.key} style={{ display: 'flex', alignItems: 'center', gap: u(16) }}><b style={{ flex: 'none', width: u(74), color: group.color, fontSize: f(24) }}>{resultText(group.key)}</b>
        <span className="res-faces" style={{ justifyContent: 'flex-start', gap: u(4), flex: 1 }}>{group.people.slice(0, fit.shown).map((entrant, index) => <Small key={entrant.key} entrant={{ ...entrant, winner: false }} size={fit.size} delay={arrival(index, fit.shown, .3)} />)}<More count={fit.more} /></span></div>; })}</div>}
  </>;
}
