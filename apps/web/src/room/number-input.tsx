import { useEffect, useRef, useState } from 'react';
import { snapGuess, type NumberInput as NumberRound, type RoomSnapshot } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { translate } from '../i18n/texts.js';
import { QUESTION_TEXTS } from './question.text.js';
import './number-input.css';

const q = (key: keyof typeof QUESTION_TEXTS.en, values?: Record<string, string | number>) => translate(QUESTION_TEXTS, key, values);

/** A number as the boards write it: groups of three with a thin space (1 000), never more decimals than it has. */
export function formatGuess(value: number, unit?: string): string {
  const text = new Intl.NumberFormat('en', { maximumFractionDigits: 6 }).format(value).replace(/,/g, ' ');
  return unit ? `${text} ${unit}` : text;
}
/** Where a new guess starts: the middle of the range, on a step. */
export const startGuess = (input: NumberRound) => snapGuess(input, (input.min + input.max) / 2);

/**
 * Guess the number on a phone (boards QPhone_number, QPhone_numberClean): the guess big in a card (tap it to type),
 * a slider in the game's accent with the ends and the middle under it, and four nudges (one step and ten steps).
 */
export function NumberGuess({ input, value, onChange, locked = false }: { input: NumberRound; value: number; onChange: (value: number) => void; locked?: boolean }) {
  const step = input.step ?? 1; const [typing, setTyping] = useState(false); const [typed, setTyped] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { if (typing) field.current?.select(); }, [typing]);
  const set = (next: number) => onChange(snapGuess(input, next));
  const finish = () => { const number = Number(typed.replace(/[\s ]/g, '').replace(',', '.')); if (typed.trim() && Number.isFinite(number)) set(number); setTyping(false); };
  const nudges = [-10 * step, -step, step, 10 * step];
  const middle = snapGuess(input, (input.min + input.max) / 2);
  const share = (value - input.min) / (input.max - input.min);
  return <fieldset className="q-number" disabled={locked}><legend>{q('yourGuess')}</legend>
    <div className="q-number-card">
      <span className="q-number-label" aria-hidden="true">{q('yourGuess')}</span>
      {typing ? <input ref={field} className="q-number-value q-number-type" inputMode="decimal" aria-label={q('typeGuess')} value={typed}
          onChange={event => setTyped(event.target.value)} onBlur={finish} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); finish(); } if (event.key === 'Escape') setTyping(false); }} />
        : <button type="button" className="q-number-value" aria-label={`${q('typeGuess')}: ${formatGuess(value, input.unit)}`} onClick={() => { setTyped(String(value)); setTyping(true); }}>{formatGuess(value)}</button>}
      {input.unit && <span className="q-number-unit" aria-hidden="true">{input.unit}</span>}
    </div>
    <div className="q-number-slider">
      <input type="range" min={input.min} max={input.max} step={step} value={value} aria-label={q('guessSlider')} aria-valuetext={formatGuess(value, input.unit)}
        style={{ '--q-fill': `${share * 100}%` } as React.CSSProperties} onChange={event => set(Number(event.target.value))} />
      <span className="q-number-ends" aria-hidden="true"><span>{formatGuess(input.min)}</span><span>{formatGuess(middle)}</span><span>{formatGuess(input.max)}</span></span>
    </div>
    <div className="q-number-nudges">{nudges.map(amount => <button type="button" key={amount} disabled={locked || (amount < 0 ? value <= input.min : value >= input.max)}
      onClick={() => set(value + amount)}>{amount < 0 ? `−${formatGuess(-amount)}` : `+${formatGuess(amount)}`}</button>)}</div>
    <p className="q-number-tip">{q('typeTip')}</p>
  </fieldset>;
}

/** The shared screen while players guess (board QTv_number): the range as a bar with its ends and middle. */
export function NumberScreen({ input }: { input: NumberRound }) {
  return <div className="q-number-screen" role="img" aria-label={`${formatGuess(input.min, input.unit)} – ${formatGuess(input.max, input.unit)}`}>
    <span className="q-number-screen-bar" />
    <span className="q-number-screen-ends"><span>{formatGuess(input.min, input.unit)}</span><span>{formatGuess(snapGuess(input, (input.min + input.max) / 2), input.unit)}</span><span>{formatGuess(input.max, input.unit)}</span></span>
  </div>;
}

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type NumberAnswer = Extract<NonNullable<NonNullable<Stage['reveal']>['answer']>, { kind: 'number' }>;

/**
 * Guess the number, revealed: the right number big, where it lies on the range, and the closest guesses with how far
 * off they were. On a phone your own guess comes first. (No board of its own: built from QTv_number and RTv_reveal.)
 */
export function NumberReveal({ state, stage, answer, board }: { state: RoomSnapshot; stage: Stage; answer: NumberAnswer; board: boolean }) {
  const input = stage.input?.kind === 'number' ? stage.input : null;
  if (!input || answer.answer === null) return null;
  const right = answer.answer; const unit = input.unit;
  const at = (value: number) => `${Math.max(0, Math.min(1, (value - input.min) / (input.max - input.min))) * 100}%`;
  const own = state.role === 'player' && state.view.ownSubmission?.value.kind === 'number' ? state.view.ownSubmission.value.value : null;
  const who = (entry: NumberAnswer['closest'][number]) => entry.teamId ? stage.teams?.teams.find(team => team.teamId === entry.teamId)?.name ?? '…'
    : state.players.find(player => player.id === entry.playerId)?.displayName ?? '…';
  const off = (value: number) => value === right ? q('spotOn') : q('offBy', { amount: formatGuess(Math.abs(value - right), unit) });
  return <div className={`q-number-reveal${board ? ' is-board' : ''}`}>
    <p className="q-number-reveal-label">{q('rightNumber')}</p>
    <p className="q-number-reveal-value">{formatGuess(right, unit)}</p>
    {own !== null && <p className="q-number-reveal-own" role="status">{q('yourGuessWas', { value: formatGuess(own, unit) })} · {off(own)}</p>}
    <div className="q-number-reveal-range" aria-hidden="true">
      <span className="q-number-screen-bar" />
      {answer.closest.slice(0, 3).map((entry, index) => <span key={index} className="q-number-reveal-guess" style={{ left: at(entry.value) }} />)}
      <span className="q-number-reveal-mark" style={{ left: at(right) }}><Icon name="check" size={board ? 18 : 12} /></span>
    </div>
    {answer.closest.length ? <ol className="q-number-reveal-list" aria-label={q('closestWas', { names: answer.closest.map(who).join(', ') })}>
      {answer.closest.map((entry, index) => { const player = entry.playerId ? state.players.find(row => row.id === entry.playerId) : undefined;
        return <li key={index} data-closest={entry.value === answer.closest[0]!.value || undefined}>
          {player ? <Avatar look={player.look} size={board ? 44 : 30} /> : <span className="q-number-reveal-team" aria-hidden="true" />}
          <span className="q-number-reveal-name">{who(entry)}</span><span className="q-number-reveal-guessed">{formatGuess(entry.value, unit)}</span><span className="q-number-reveal-off">{off(entry.value)}</span></li>; })}
    </ol> : <p className="q-number-reveal-none">{q('noGuesses')}</p>}
  </div>;
}
