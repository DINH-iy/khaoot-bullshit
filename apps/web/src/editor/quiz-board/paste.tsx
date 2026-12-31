import { useEffect, useMemo, useRef, useState } from 'react';
import { everybodyAnswers, hasQuestion, placeQuizBoardText, putOnBoard, QUIZ_BOARD_LIMITS, readQuizBoardText, squareAt, type PlacedQuestion, type QuizBoard } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../controls/icons.js';
import { isUnnamed } from './names.js';
import { kindOf } from './question-fields.js';

/** What an AI is asked: this board's own form, its named categories and its points. */
export const aiPrompt = (board: QuizBoard, t: ReturnType<typeof useTexts<'quiz-board-editor'>>): string => { const named = board.categories.map(category => category.name).filter(name => !isUnnamed(name));
  return [t('ai1', { categories: board.categories.length, rows: board.rows.length }), t('aiSubject'), ...(named.length ? [t('aiCategories', { names: named.join(', ') })] : []), t('aiPoints', { points: board.rows.map(row => row.right).join(', ') }), t('aiRules'), '', t('aiForm'), ...(everybodyAnswers(board) ? [t('aiWrong')] : []), '', t('aiExample')].join('\n'); };

/** Paste questions (canvas page 70: Paste them all at once): shows what it found first, and replaces only what is ticked. */
export function PasteQuestions({ board, onPut, onClose }: { board: QuizBoard; onPut: (board: QuizBoard, count: number) => void; onClose: () => void }) {
  const t = useTexts('quiz-board-editor'); const [text, setText] = useState(''); const [agreed, setAgreed] = useState<ReadonlySet<string>>(new Set()); const [copied, setCopied] = useState<'yes' | 'no' | null>(null); const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { field.current?.focus(); }, []); useEffect(() => { if (!copied) return; const wait = setTimeout(() => setCopied(null), 2500); return () => clearTimeout(wait); }, [copied]);
  const read = useMemo(() => readQuizBoardText(text), [text]); const plan = useMemo(() => placeQuizBoardText(board, read.questions, isUnnamed), [board, read]);
  // Agreed for this question in this square: another text has to be agreed to again.
  const id = (entry: PlacedQuestion) => `${entry.place?.category}/${entry.place?.row}/${entry.question.question}`; const wanted = (entry: PlacedQuestion) => entry.result === 'new' || (entry.result === 'replaces' && agreed.has(id(entry)));
  const replacing = plan.placed.filter(entry => entry.result === 'replaces'); const count = plan.placed.filter(wanted).length; const all = replacing.length > 0 && replacing.every(wanted);
  const copy = () => { navigator.clipboard.writeText(aiPrompt(board, t)).then(() => setCopied('yes'), () => setCopied('no')); };
  return <div className="qbe-popup is-paste" data-unsaved={Boolean(text.trim()) || undefined} role="dialog" aria-modal="true" aria-label={t('paste')}>
    <div className="qbe-popup-head"><b>{t('paste')}</b><button type="button" className="qbe-quiet is-icon ui-press" data-popup-close aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></div>
    <textarea ref={field} aria-label={t('pasteHere')} aria-describedby="qbe-paste-form" placeholder={t('aiExample')} value={text} rows={6} spellCheck={false} onChange={event => setText(event.target.value)} />
    <p id="qbe-paste-form" className="qbe-paste-form">{t('pasteForm')}{everybodyAnswers(board) ? ` ${t('pasteWrong')}` : ''}</p>
    {(plan.placed.length > 0 || read.problems.length > 0) && <div className="qbe-found" role="group" aria-label={t('found')}>
      {replacing.length > 1 && <label className="qbe-all"><input type="checkbox" checked={all} onChange={() => setAgreed(all ? new Set() : new Set(replacing.map(id)))} />{t('replaceAll', { count: replacing.length })}</label>}
      <ul>{plan.placed.map((entry, index) => { const square = entry.place && entry.result === 'replaces' ? squareAt(plan.board, entry.place) : null; const old = square?.question || (hasQuestion(square) ? t(`kind_${kindOf(square)}`) : undefined);
        return <li key={index} data-result={entry.result}><div className="qbe-found-row"><b title={entry.question.category}>{entry.question.category}</b><b>{entry.question.points}</b><span title={entry.question.question}>{entry.question.question}</span><b title={entry.question.answer}>{entry.question.answer}</b>
          {entry.result === 'new' ? <Icon name="check" size={17} /> : entry.result !== 'replaces' && <Icon name="triangle-alert" size={16} />}</div>
          {old && <label className="qbe-old"><input type="checkbox" checked={wanted(entry)} onChange={event => { const next = new Set(agreed); if (event.target.checked) next.add(id(entry)); else next.delete(id(entry)); setAgreed(next); }} />{t('replace', { question: old })}</label>}
          {entry.result === 'noRoom' && <p>{t('noRoom', { categories: QUIZ_BOARD_LIMITS.categories, rows: QUIZ_BOARD_LIMITS.rows })}</p>}{entry.result === 'double' && <p>{t('double')}</p>}</li>; })}
        {read.problems.map(problem => <li key={`line${problem.line}`} data-result="problem"><p><Icon name="triangle-alert" size={16} />{t('lineN', { number: problem.line })} {t(`why_${problem.why}`)}</p></li>)}</ul></div>}
    <div className="qbe-popup-foot"><button type="button" className="setup-action ui-press" onClick={copy}><Icon name={copied === 'yes' ? 'check' : 'copy'} size={17} />{t(copied === 'yes' ? 'copied' : copied === 'no' ? 'copyFailed' : 'copyPrompt')}</button>
      <button type="button" className="setup-done ui-press" data-popup-save disabled={!count} onClick={() => onPut(putOnBoard(plan, wanted), count)}>{t('putOnBoard')}</button></div>
    <p className="visually-hidden" role="status">{text ? t('foundN', { count: plan.placed.length }) : ''}</p></div>;
}
