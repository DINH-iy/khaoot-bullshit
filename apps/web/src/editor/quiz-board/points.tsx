import { useState } from 'react';
import { QUIZ_BOARD_LIMITS, QUIZ_BOARD_SECONDS, wrongPoints, type QuizBoard } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Dropdown } from '../../ui/dropdown.js';
import { withPoints, withSeconds } from './board-edits.js';

/** A row's points as the boards show them: +300 in green, −300 in red. Typed freely, kept as a whole number. */
export function PointsField({ side, value, label, onChange }: { side: 'right' | 'wrong'; value: number; label: string; onChange: (value: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const sign = value === 0 ? '' : side === 'right' ? '+' : '−';
  return <input className={`qbe-points is-${side}`} inputMode="numeric" aria-label={label} value={text ?? `${sign}${value}`} maxLength={8}
    onFocus={event => event.currentTarget.select()}
    onChange={event => { const digits = event.target.value.replace(/\D/g, ''); setText(event.target.value.replace(/[^\d+−-]/g, '')); if (digits) onChange(Math.min(QUIZ_BOARD_LIMITS.points, Number(digits))); }}
    onBlur={() => setText(null)} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />;
}
/** Right and wrong of one row. */
export function RowPoints({ board, row, onChange }: { board: QuizBoard; row: number; onChange: (board: QuizBoard, field: string) => void }) {
  const t = useTexts('quiz-board-editor'); const points = board.rows[row]!;
  return <>{(['right', 'wrong'] as const).map(side => <PointsField key={side} side={side} value={side === 'right' ? points.right : wrongPoints(points)} label={t(side === 'right' ? 'rowRight' : 'rowWrong', { number: row + 1 })}
    onChange={value => onChange(withPoints(board, row, side, value), `row-${row}-${side}`)} />)}</>;
}
export const secondsText = (board: QuizBoard, t: ReturnType<typeof useTexts<'quiz-board-editor'>>) => { const seconds = board.answerSeconds ?? QUIZ_BOARD_SECONDS.standard; return seconds ? t('seconds', { count: seconds }) : t('noClock'); };
export function AnswerTime({ board, onChange }: { board: QuizBoard; onChange: (board: QuizBoard, field: string) => void }) {
  const t = useTexts('quiz-board-editor'); const now = board.answerSeconds ?? QUIZ_BOARD_SECONDS.standard; const choices = [...new Set([0, 3, 5, 8, 10, 15, 20, 30, 60, 120, now])].sort((a, b) => a - b);
  return <Dropdown label={t('answerTime')} value={String(now)} options={choices.map(value => ({ value: String(value), label: value ? t('seconds', { count: value }) : t('noClock') }))}
    onChange={value => onChange(withSeconds(board, Number(value) === QUIZ_BOARD_SECONDS.standard ? null : Number(value)), 'answer-time')} />;
}
