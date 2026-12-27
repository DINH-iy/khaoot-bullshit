import { type QuizBoard, type QuizBoardPlace } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../controls/icons.js';
import { boardNotes } from './board-edits.js';
import { placeName, smallNames } from './names.js';

/** What the author may want to know. None of these stops the game; a click goes to the first square it is about. */
export function BoardNotes({ board, onPick, onLast }: { board: QuizBoard; onLast?: (() => void) | undefined; onPick?: ((place: QuizBoardPlace) => void) | undefined }) {
  const t = useTexts('quiz-board-editor'); const notes = boardNotes(board); const small = smallNames(board);
  const rows = [...([['noAnswer', 'notesNoAnswer', notes.noAnswer], ['noQuestion', 'notesNoQuestion', notes.noQuestion]] as const).flatMap(([key, text, places]) => places.length ? [{ key, text: t(places.length === 1 ? `${text}One` : text, { count: places.length }), place: places[0]! }] : []),
    ...small.map(name => ({ key: name, text: t('nameSmall', { name }), place: undefined }))];
  return rows.length || notes.emptyLast ? <ul className="qbe-notes">{rows.map(row => <li key={row.key}><Icon name="info" size={15} />{row.place && onPick ? <button type="button" className="ui-press" title={placeName(board, row.place)} onClick={() => onPick(row.place!)}>{row.text}</button> : <span>{row.text}</span>}</li>)}
    {notes.emptyLast && <li><Icon name="info" size={15} />{onLast ? <button type="button" className="ui-press" onClick={onLast}>{t('notesLast')}</button> : <span>{t('notesLast')}</span>}</li>}</ul> : null;
}
