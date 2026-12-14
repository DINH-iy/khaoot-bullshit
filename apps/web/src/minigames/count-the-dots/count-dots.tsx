import { useState, type CSSProperties, type ReactNode } from 'react';
import { DOT_HEIGHT, DOT_WIDTH, dotRadius, DotGuessSchema, MAX_DOT_GUESS, type DotPattern } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useServerNow } from '../shared/clock.js';
import type { Result } from '../shared/countdown.js';
import './count-the-dots.css';

// Mixed sizes (board MgTv_dots, owner 14 Dec 2026), up to the pattern's largest dot (dotRadius), so dots never touch. A dot's size comes
// from its place, not chance, so every screen in the room draws the same picture and a redraw never changes it.
const SCALES = [.4, .55, .7, .85, 1] as const;
const dotScale = (x: number, y: number) => SCALES[(x * 31 + y * 17) % SCALES.length]!;

/** The dots; `total`: the whole pattern's count while a reveal shows part of it (the dots' size comes from it). */
export function DotBoard({ pattern, total = pattern.length, highlight = false, children }: { pattern: DotPattern; total?: number; highlight?: boolean; children?: ReactNode }) {
  const t = useTexts('controls'); const radius = dotRadius(total);
  return <div className={`mg-dot-board${highlight ? ' is-counting' : ''}`} role="img" aria-label={t('dotPattern')}>
    {pattern.map(([x, y]) => <span key={`${x}:${y}`} aria-hidden="true" style={{
      left: `${100 * x / DOT_WIDTH}%`, top: `${100 * y / DOT_HEIGHT}%`, '--dot-w': `${200 * radius / DOT_WIDTH}%`, '--dot-h': 2 * radius / DOT_HEIGHT, '--dot-s': dotScale(x, y),
    } as CSSProperties} />)}
    {children}
  </div>;
}

/** Board Mg_dots: how long the dots showed, the guess big between − and +, steps of 1 and 10, and *Lock in 47* at the bottom. */
export function DotGuessForm({ disabled, onResult, viewSeconds }: { disabled: boolean; onResult: (result: Result) => void; viewSeconds?: number | undefined }) {
  const t = useTexts('controls'); const k = useTexts('minigame-kit');
  const [answer, setAnswer] = useState('');
  const value = answer ? DotGuessSchema.safeParse(Number(answer)).data : undefined;
  const step = (by: number) => setAnswer(current => String(Math.max(0, Math.min(MAX_DOT_GUESS, (Number(current) || 0) + by))));
  return <form className="mg-field mg-dot-form" onSubmit={event => {
    event.preventDefault();
    if (!disabled && value !== undefined) onResult({ value });
  }}>
    <div className="mg-field-area">
      <div className="mg-field-target">
        {viewSeconds !== undefined && <p className="mg-field-label">{k('dotsShown', { seconds: viewSeconds })}</p>}
        <p className="mg-field-title">{k('dotsHowMany')}</p>
      </div>
      <div className="dot-stepper">
        <button type="button" className="dot-step-big" aria-label={k('oneLess')} disabled={disabled} onClick={() => step(-1)}>−</button>
        <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" placeholder="—" aria-label={t('dotGuess')}
          value={answer} disabled={disabled} onChange={event => setAnswer(event.currentTarget.value.replace(/[^0-9]/g, '').slice(0, String(MAX_DOT_GUESS).length))} />
        <button type="button" className="dot-step-big" aria-label={k('oneMore')} disabled={disabled} onClick={() => step(1)}>+</button>
      </div>
      <div className="dot-steps">{[-10, -1, 1, 10].map(by => <button key={by} type="button" disabled={disabled} onClick={() => step(by)}>{by > 0 ? `+${by}` : `−${-by}`}</button>)}</div>
    </div>
    <button type="submit" className="mg-field-action" disabled={disabled || value === undefined}>{value === undefined ? t('dotSubmit') : k('lockInValue', { value })}</button>
  </form>;
}

/** The guess on a phone. With no screen watching, the phone also gets the dots to count, shown until guessing starts. */
export function DotPhone({ pattern, guessAt, viewSeconds, offset, disabled, onResult }: { pattern?: DotPattern | undefined; guessAt?: string | undefined; viewSeconds?: number | undefined; offset: number; disabled: boolean; onResult: (result: Result) => void }) {
  const viewing = Boolean(pattern && guessAt);
  const now = useServerNow(offset, viewing);
  return <>
    {pattern && guessAt && now < Date.parse(guessAt) && <div className="mg-dot-phone"><DotBoard pattern={pattern} /></div>}
    <DotGuessForm disabled={disabled} onResult={onResult} viewSeconds={viewSeconds} />
  </>;
}

export function DotPhoneResult({ count, guess, points, label }: { count: number; guess?: number | undefined; points?: string | undefined; label: string }) {
  const t = useTexts('controls');
  const difference = guess === undefined ? undefined : Math.abs(count - guess);
  return <div className="dot-result" role="region" aria-label={label}>
    <dl>
      <div><dt>{t('dotActual')}</dt><dd>{count}</dd></div>
      <div><dt>{t('dotYours')}</dt><dd>{guess ?? '—'}</dd></div>
    </dl>
    <p role="status">{difference === undefined ? t('dotNoGuess') : difference === 0 ? t('dotExact') : t('dotOff', { value: difference })}
      {points && <strong>{t('dotPoints', { points })}</strong>}</p>
  </div>;
}
