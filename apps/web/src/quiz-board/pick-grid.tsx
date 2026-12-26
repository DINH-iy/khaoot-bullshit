import { type CSSProperties } from 'react';
import type { QuizBoardPlace, QuizBoardView } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { categoryColor } from './model.js';
import './phone.css';

/** The board to tap on a phone: every category with its squares. The player who picks has it, and the host. */
export function PickGrid({ view, disabled, onPick }: { view: QuizBoardView; disabled: boolean; onPick: (place: QuizBoardPlace) => void }) {
  const t = useTexts('quiz-board'); const rows = view.rows.length;
  return <div className="qbp-grid" style={{ '--across': rows <= 5 ? 5 : 4 } as CSSProperties}>{view.categories.map((category, index) => {
    const squares = view.rows.map((_, row) => view.squares.find(square => square.category === index && square.row === row));
    if (!squares.some(Boolean)) return null;
    return <section key={index} aria-label={category} style={{ '--c': categoryColor(index) } as CSSProperties}><h3>{category}</h3><div>{squares.map((square, row) => {
      const points = view.rows[row]!.right;
      return square?.state === 'free' ? <button key={row} type="button" disabled={disabled} data-long={String(points).length > 4 || undefined} aria-label={t('pickSquare', { category, points })} onClick={() => onPick({ category: index, row })}>{points}</button>
        : <span key={row} className={square ? 'is-done' : ''} />;
    })}</div></section>;
  })}</div>;
}
