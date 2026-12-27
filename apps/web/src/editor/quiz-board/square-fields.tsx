import type { CSSProperties } from 'react';
import { everybodyAnswers, squareAt, type QuizBoard, type QuizBoardPlace } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { categoryColor } from '../../quiz-board/model.js';
import { Icon } from '../controls/icons.js';
import { nextSquare, withSquare } from './board-edits.js';
import { placeName } from './names.js';
import { SquarePower } from './power-fields.js';
import { QuestionFields } from './question-fields.js';
import type { BoardSpots } from './spot.js';
import './board.css';

type Edit = (board: QuizBoard, field: string) => void;
/** A square's question and answer, and what lies under it. */
export function SquareFields({ board, place, onChange, onNext, start = false, onAnswer }: { board: QuizBoard; place: QuizBoardPlace; onChange: Edit; onNext: () => void; /** The question has the focus as it opens. */ start?: boolean; onAnswer?: ((on: boolean) => void) | undefined }) {
  return <><QuestionFields asked={squareAt(board, place)} about={placeName(board, place)} field={`square-${place.category}-${place.row}`} choices={everybodyAnswers(board)} start={start} onNext={onNext} onAnswer={onAnswer} onChange={(change, field) => onChange(withSquare(board, place, change), field)} /><SquarePower board={board} place={place} onChange={onChange} /></>;
}

/** The panel while one square is open on the canvas (board: Click a square). */
export function SquarePanel({ board, spots, onChange, colors }: { board: QuizBoard; spots: BoardSpots; onChange: Edit; colors: CSSProperties }) {
  const t = useTexts('quiz-board-editor'); const { place } = spots.spot!; const go = (next: QuizBoardPlace, focus = false) => spots.pick({ place: next, answer: false, focus });
  return <div className="qbe-panel" style={colors}><div className="qbe-panel-head">
    <button type="button" className="qbe-quiet ui-press" onClick={() => spots.pick(null)}><Icon name="chevron-left" size={16} />{t('board')}</button><span />
    <button type="button" className="qbe-quiet is-icon ui-press" aria-label={t('previous')} title={t('previous')} onClick={() => go(nextSquare(board, place, -1))}><Icon name="chevron-left" size={16} /></button>
    <button type="button" className="qbe-quiet is-icon ui-press" aria-label={t('next')} title={t('next')} onClick={() => go(nextSquare(board, place, 1))}><Icon name="chevron-right" size={16} /></button>
    <button type="button" className="qbe-quiet is-icon is-danger ui-press" aria-label={t('emptySquare')} title={t('emptySquare')} disabled={spots.readOnly || !squareAt(board, place)} onClick={() => onChange(withSquare(board, place, null), 'empty')}><Icon name="trash-2" size={16} /></button></div>
    <h2 className="qbe-title"><span style={{ background: categoryColor(place.category) }}>{board.categories[place.category]!.name}</span><b>{board.rows[place.row]!.right}</b></h2>
    <fieldset className="view-lock" disabled={spots.readOnly}><SquareFields key={`${place.category}:${place.row}`} board={board} place={place} onChange={onChange} start={spots.spot!.focus === true} onNext={() => go(nextSquare(board, place, 1, 'down'), true)}
      onAnswer={on => { if (on !== spots.spot?.answer) spots.pick({ place, answer: on }); }} /></fieldset></div>;
}
