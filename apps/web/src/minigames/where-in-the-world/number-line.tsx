import type { GeoAsk, GeoScale } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { countRange, formatCount, shortCount } from './count.js';

interface Said { id: string; color: string; label: string; said?: number | undefined }

/**
 * Where & how many on the shared screen's reveal (page 44, board 32): the number line with everyone's guess as their
 * face and the real number in gold above it, then where the number comes from.
 */
export function NumberLine({ view, rows, question }: { view: { value: number; source?: string | undefined; scale: GeoScale; ask: GeoAsk }; rows: Said[]; question: string }) {
  const g = useTexts('where-in-the-world');
  const range = countRange(view.ask, view.scale); const log = view.scale === 'log';
  const position = (value: number) => { const at = log ? (Math.log10(Math.max(range.min, value)) - Math.log10(range.min)) / (Math.log10(range.max) - Math.log10(range.min)) : (value - range.min) / (range.max - range.min); return Math.max(0, Math.min(1, at)) * 100; };
  const ticks = log ? Array.from({ length: Math.round(Math.log10(range.max / range.min)) + 1 }, (_, index) => range.min * 10 ** index).filter((_, index, all) => all.length <= 6 || index % 2 === 0)
    : view.scale === 'degrees' ? [-40, -20, 0, 20, 40] : [0, 360, 720, 1080, 1439];
  const guesses = rows.filter(row => row.said !== undefined);
  return <div className="geo-number-line">
    <p className="geo-number-line-head"><b>{g('numberLabel')}</b>{question}</p>
    <div className="geo-number-line-track">
      <span className="geo-number-line-real" style={{ left: `${position(view.value)}%` }}>{log ? shortCount(Number(view.value.toPrecision(3))) : formatCount(view.value, view.scale, view.ask)}</span>
      {guesses.map((row, index) => <span key={row.id} className="geo-number-line-face" style={{ left: `${position(row.said!)}%`, top: index % 2 ? '62%' : '14%', background: row.color }}>{row.label}</span>)}
      {ticks.map(tick => <span key={tick} className="geo-number-line-tick" style={{ left: `${position(tick)}%` }}>{log ? shortCount(tick) : formatCount(tick, view.scale, view.ask)}</span>)}
    </div>
    {view.source && <p className="geo-number-line-source">{g('numberSource', { source: view.source })}</p>}
  </div>;
}
