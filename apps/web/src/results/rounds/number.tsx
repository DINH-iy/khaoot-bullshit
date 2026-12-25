import { formatGuess as grouped } from '../../room/number-input.js';
import { NobodyResult } from '../cases.js';
import { LineResult } from '../games/line.js';
import { PilesResult } from '../games/rows.js';
import { FEW, scaleFor } from '../measure.js';
import type { Entrant, Stage } from '../model.js';
import { f } from '../parts.js';
import { counted, resultText as t } from '../words.js';
import { everyone, RoundScreen, seat, type RoundProps } from './shared.js';

/** A number under ten thousand without a gap in it: most are years (“1969”). */
export const formatGuess = (value: number, unit?: string) => Math.abs(value) < 10_000 ? grouped(value, unit).replace(/^(-?\d)\s(?=\d{3})/, '$1') : grouped(value, unit);

type NumberAnswer = Extract<NonNullable<NonNullable<Stage['reveal']>['answer']>, { kind: 'number' }>;
/** Guess the number: everyone on the line at what they guessed, the closest with the crown; without a right number nobody wins. */
export function NumberResult({ state, stage, answer }: RoundProps & { answer: NumberAnswer }) {
  const right = answer.answer; const guesses = answer.guesses ?? answer.closest; const unit = stage.input?.kind === 'number' ? stage.input.unit : undefined; const off = (value: number) => right === null ? 0 : Math.abs(value - right); const values = new Map<string, number>();
  const entrants = guesses.map((guess): Entrant => { const place = right === null ? null : guesses.findIndex(other => off(other.value) === off(guess.value)) + 1; const entrant = seat(state, stage, guess, { place, winner: place === 1 }); values.set(entrant.key, guess.value); return entrant; });
  const winners = entrants.filter(entrant => entrant.winner); const label = (entrant: Entrant) => formatGuess(values.get(entrant.key) ?? 0, unit); const all = guesses.map(guess => guess.value); const low = Math.min(...all); const high = Math.max(...all);
  if (!entrants.length) return <RoundScreen state={state} stage={stage} kind="number" title={t('dotsNone')} look={{ top: 110, size: 92 }} entrants={[]} facts={right === null ? undefined : formatGuess(right, unit)}><NobodyResult people={everyone(state, stage)} icon="hash" word={right === null ? undefined : formatGuess(right, unit)} sentence={t('noneLine')} tilted={false} /></RoundScreen>;
  const exact = right !== null && off(all[0]!) === 0;
  const title = right === null ? low === high ? t('numberSame', { a: formatGuess(low, unit) }) : t('numberRange', { a: formatGuess(low), b: formatGuess(high, unit) }) : winners.length === 1 ? t(exact ? 'spotOn' : 'closest', { name: winners[0]!.name }) : winners.length === 2 ? t('tie') : counted(exact ? 'spotOnMany' : 'tieMany', { count: winners.length });
  const floor = stage.input?.kind === 'number' ? stage.input.min : -Infinity;
  return <RoundScreen state={state} stage={stage} kind="number" title={title} entrants={entrants} value={label} facts={right === null ? undefined : formatGuess(right, unit)}>
    {right === null && entrants.length > FEW.line ? <PilesResult list={ranges(entrants, values, low, high, unit)} />
      : <LineResult entrants={entrants} spec={{ target: right ?? low, targetLabel: right === null ? '' : formatGuess(right, unit), spot: entrant => values.get(entrant.key) ?? 0, label, scale: scaleFor(all, right ?? (low + high) / 2, floor) }} />}
  </RoundScreen>;
}
/** Many guesses without a right number: equal steps from the lowest to the highest, everyone on theirs. */
function ranges(entrants: readonly Entrant[], values: ReadonlyMap<string, number>, low: number, high: number, unit: string | undefined) {
  const whole = [...values.values()].every(Number.isInteger); const span = high - low; const count = whole ? Math.min(6, span + 1) : span ? 6 : 1; const step = whole ? Math.ceil((span + 1) / count) : span / count || 1;
  return Array.from({ length: count }, (_, index) => { const from = low + index * step; const to = Math.min(high, whole ? from + step - 1 : from + step); const inside = entrants.filter(entrant => { const value = values.get(entrant.key) ?? 0; return value >= from && (whole || index === count - 1 ? value <= to : value < to); });
    return { from, key: String(from), entrants: inside, won: false, label: <b className="res-head" data-fit="range" style={{ fontSize: f(30) }}>{from === to ? formatGuess(from, unit) : `${formatGuess(from)}–${formatGuess(to)}`}</b> }; }).filter(pile => pile.from <= high);
}
