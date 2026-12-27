import { useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { QUIZ_BOARD_ANSWERING, type QuizBoard, type QuizBoardAnswering, type QuizBoardView, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { LookContext } from '../../presentation/look.js';
import { QuizBoardScreen } from '../../quiz-board/screen.js';
import { Icon } from '../controls/icons.js';
import type { Definition, Node } from '../model.js';
import { useScreenUnits } from '../scene/screen-units.js';
import { lastIsOn, withAnswering, withLast, withLastOn } from './board-edits.js';
import { sampleBoard, useBoardLook } from './preview.js';
import { QuestionFields } from './question-fields.js';

type Edit = (board: QuizBoard, field: string) => void;
const TEXT = { buzz: 'buzzText', everybody: 'everybodyText' } as const;
const now = (board: QuizBoard): QuizBoardAnswering => board.answering ?? 'buzz';

/** Two choices next to each other, one of them chosen. */
export function Two<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string; icon?: ReactNode }[]; onChange: (value: T) => void }) {
  return <div className="qbe-two" role="group" aria-label={label}>{options.map(option => <button key={option.value} type="button" className="ui-press" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>{option.icon}<span>{option.label}</span></button>)}</div>;
}
/** How they answer, in the panel. */
export function AnsweringSwitch({ board, onChange }: { board: QuizBoard; onChange: Edit }) {
  const t = useTexts('quiz-board-editor');
  return <Two label={t('answering')} value={now(board)} options={QUIZ_BOARD_ANSWERING.map(value => ({ value, label: t(value), icon: <Icon name={value === 'buzz' ? 'bell-ring' : 'smartphone'} size={15} /> }))} onChange={value => onChange(withAnswering(board, value), 'answering')} />;
}
/** The same with a picture of each (canvas page 70: How they answer), in the game's own look. */
export function AnsweringCards({ board, definition, node, index, onChange }: { board: QuizBoard; definition: Definition; node: Node; index: number; onChange: Edit }) {
  const t = useTexts('quiz-board-editor'); const { look, classes, style } = useBoardLook(definition, node, index);
  return <LookContext.Provider value={look}><div className="qbe-ways" role="group" aria-label={t('answering')}>{QUIZ_BOARD_ANSWERING.map(value => <button key={value} type="button" className="qbe-way ui-press" aria-pressed={now(board) === value} onClick={() => onChange(withAnswering(board, value), 'answering')}>
    <span className="qbe-way-screen" aria-hidden="true"><Sample way={value} classes={classes} style={style} /></span><b>{t(value)}</b><small>{t(TEXT[value])}</small></button>)}</div></LookContext.Provider>;
}
/** Four people in the middle of a question: somebody was first, or everybody chooses. */
function Sample({ way, classes, style }: { way: QuizBoardAnswering; classes: string; style: CSSProperties }) {
  const t = useTexts('quiz-board-editor'); const screen = useRef<HTMLDivElement>(null); useScreenUnits(screen);
  const shown = useMemo(() => { const buzz = way === 'buzz'; const place = buzz ? { category: 1, row: 2 } : { category: 0, row: 1 };
    const board: QuizBoard = { rows: [100, 200, 300, 400, 500].map(right => ({ right })), categories: t('sampleNames').split(',').map(name => ({ name: name.trim(), squares: [] })) };
    const { state, stage, view } = sampleBoard({ key: 'main', kind: 'quizboard', prompt: '' } as never, board, false, { place, answer: false }, false, t(buzz ? 'sampleBuzz' : 'sampleEverybody')); const people = state.players; const last = people[3]!.id;
    const next: QuizBoardView = { ...view, answering: way, seconds: buzz ? 5 : 20, phase: buzz ? 'answer' : 'everybody', question: { ...view.question!, clock: { leftMs: buzz ? 4000 : 14_000 }, ...(buzz ? { buzz: { playerId: last, seat: last } } : { choices: t('sampleChoices').split(',').map(text => text.trim()), answered: people.slice(0, 3).map(player => player.id) }) } };
    return { view: next, stage: { ...stage, quizBoard: next }, state: { ...state, view: { ...state.view, stage: { ...stage, quizBoard: next } } } as RoomSnapshot }; }, [t, way]);
  return <div ref={screen} className={`qbe-picture qbe-screen room room-display q-screen res-on ${classes}`} style={style} inert><div className="room-grid"><div className="room-main"><div className="results-slot"><QuizBoardScreen state={shown.state} stage={shown.stage} view={shown.view} offset={0} /></div></div></div></div>;
}

/** The last question on or off. */
export function LastSwitch({ board, onChange }: { board: QuizBoard; onChange: Edit }) {
  const t = useTexts('quiz-board-editor'); const on = lastIsOn(board);
  return <button type="button" role="switch" className="ui-switch ui-press" aria-checked={on} aria-label={t('last')} onClick={() => onChange(withLastOn(board, !on), 'last')} />;
}
/** The last question itself, in the big window. */
export function LastFields({ board, onChange }: { board: QuizBoard; onChange: Edit }) {
  const t = useTexts('quiz-board-editor'); const last = board.last ?? {};
  return <div className="qbe-last"><div className="qbe-row"><span>{t('last')}</span><LastSwitch board={board} onChange={onChange} /></div><p className="hint">{t('lastHint')}</p>
    {lastIsOn(board) && <QuestionFields asked={last} about={t('last')} field="last" onNext={() => {}} onChange={(change, field) => onChange(withLast(board, change), field)}>
      <label>{t('lastCategory')}<input maxLength={40} value={last.category ?? ''} onChange={event => onChange(withLast(board, { category: event.target.value }), 'last-category')} /></label></QuestionFields>}</div>;
}
