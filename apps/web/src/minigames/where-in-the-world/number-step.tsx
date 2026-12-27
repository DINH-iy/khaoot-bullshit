import { useId, type CSSProperties } from 'react';
import type { GameLanguage, GeoCount } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { countRange, formatCount, roundSize, shortCount } from './count.js';

/** What a screen gets of the number's question while it is played (never the number). */
export interface CountView { question: string; scale: 'log' | 'degrees' | 'clock'; step: 2 | 10; source?: string | undefined; missing?: boolean | undefined }

/**
 * Where & how many, step 2 on the phone (page 44, board 31): the pin is in, now the number. One slider: sizes on a ×10
 * scale (you only need the right size), degrees in whole °C, the clock in quarters of an hour. The big number shows
 * the guess as it will be read on the reveal.
 */
export function NumberSheet({ count, view, question, value, onChange, disabled, language }: { count: GeoCount; view: CountView; question: string; value: number; onChange: (value: number) => void; disabled?: boolean; language: GameLanguage }) {
  const g = useTexts('where-in-the-world'); const id = useId();
  const range = countRange(count.ask, view.scale);
  const log = view.scale === 'log';
  const position = log ? Math.log10(Math.max(range.min, value)) : value;
  const min = log ? Math.log10(range.min) : range.min; const max = log ? Math.log10(range.max) : range.max;
  const fill = ((position - min) / (max - min)) * 100;
  const ticks = log ? Array.from({ length: Math.round(max - min) + 1 }, (_, index) => 10 ** (min + index)).filter((_, index, all) => all.length <= 6 || index % 2 === 0)
    : view.scale === 'degrees' ? [-40, -20, 0, 20, 40] : [0, 360, 720, 1080, 1439];
  const shown = formatCount(value, view.scale, count.ask, language);
  const live = count.ask === 'temperature' || count.ask === 'time' || count.ask === 'bikes';
  const kicker = count.ask === 'own' ? g('numKickerOwn') : view.source ? g(live ? 'numKickerLive' : 'numKicker', { source: view.source }) : null;
  const hint = view.scale === 'degrees' ? g('numHintDegrees') : view.scale === 'clock' ? g('numHintClock') : g(view.step === 10 ? 'numHint10' : 'numHint2');
  const read = (raw: number) => log ? roundSize(10 ** raw, view.step) : view.scale === 'clock' ? Math.round(raw / 15) * 15 % 1440 : Math.round(raw);
  return <div className="geo-number" role="group" aria-labelledby={`${id}-q`}>
    <strong id={`${id}-q`} className="visually-hidden">{g('numStep', { n: 2, count: 2 })}: {question}</strong>
    <output className="geo-number-big" style={{ '--chars': shown.length } as CSSProperties} htmlFor={id} aria-live="polite">{shown}</output>
    <div className="geo-number-track" style={{ '--fill': `${fill}%` } as React.CSSProperties}>
      <input id={id} type="range" min={min} max={max} step={log ? 0.01 : 1} value={position} disabled={disabled} aria-label={question}
        aria-valuetext={formatCount(value, view.scale, count.ask, language)} onChange={event => onChange(read(Number(event.target.value)))} />
    </div>
    <div className="geo-number-ticks" aria-hidden="true">
      {ticks.map(tick => <span key={tick} style={{ left: `${(((log ? Math.log10(tick) : tick) - min) / (max - min)) * 100}%` }}>{log ? shortCount(tick) : formatCount(tick, view.scale, count.ask, language)}</span>)}
    </div>
    {kicker && <p className="geo-number-kicker">{kicker}</p>}
    <p className="visually-hidden">{hint}</p>
  </div>;
}

/** Where the slider starts: the middle of its scale (a size in the middle of its decades, 15 °C, noon). */
export function startCount(count: GeoCount, view: CountView): number {
  if (view.scale === 'degrees') return 15;
  if (view.scale === 'clock') return 720;
  const range = countRange(count.ask, view.scale);
  return roundSize(10 ** ((Math.log10(range.min) + Math.log10(range.max)) / 2), view.step);
}
