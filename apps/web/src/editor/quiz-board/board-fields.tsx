import { useContext, useState, type ReactNode } from 'react';
import type { QuizBoard } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Dropdown } from '../../ui/dropdown.js';
import { Icon } from '../controls/icons.js';
import { updateStage, type Definition, type Node, type Stage } from '../model.js';
import { playMode, type PlayMode } from '../scene/fields/play-mode.js';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { AnsweringSwitch, LastSwitch } from './answering.js';
import { boardNotes, lastIsOn } from './board-edits.js';
import { BoardNotes } from './notes.js';
import { powersText } from './power-fields.js';
import { AnswerTime, RowPoints } from './points.js';
import { boardOf } from './preview.js';
import { BoardSpotContext } from './spot.js';
import { QuizBoardWindow } from './window.js';
import './board.css';

const PLAY_LABEL = { 'game-default': 'whoGame', follow: 'whoFollow', solo: 'whoSolo', game: 'whoTeams', round: 'whoSpecial', reform: 'whoSpecial' } as const;
/** Solo or in teams, as one list: the same choices as the Players tab. */
export function PlayDropdown({ definition, node, index, onChange }: { definition: Definition; node: Node; index: number; onChange: (next: Definition, group?: string) => void }) {
  const t = useTexts('quiz-board-editor'); const b = useTexts('editor-bar'); const { mode, modes, choose } = playMode(definition, node, index);
  return <Dropdown label={t('theyPlay')} value={mode} options={modes.map(value => ({ value, label: b(PLAY_LABEL[value]) }))} onChange={value => onChange(choose(value as PlayMode))} />;
}

/** A quiz board's own tab in the panel (canvas page 70: The scene). */
export function QuizBoardFields({ definition, node, index, readOnly, onChange, playFields }: { definition: Definition; node: Node; index: number; readOnly: boolean; onChange: (next: Definition, group?: string) => void; playFields: ReactNode }) {
  const t = useTexts('quiz-board-editor'); const spots = useContext(BoardSpotContext); const [open, setOpen] = useState(false); const [at, setAt] = useState<string>(); const phone = useMatches(PHONE); const stage = node.stages[index]!; const board = boardOf(stage);
  if (!board) return <p className="hint" role="alert">{t('broken')}</p>;
  const edit = (change: (stage: Stage) => Stage, field: string) => onChange(updateStage(definition, node.key, index, change), `${node.key}:${index}:board-${field}`);
  const setBoard = (next: QuizBoard, field: string) => edit(current => ({ ...current, board: next }), field);
  return <div className="qbe-settings">
    <button type="button" className="qbe-fill ui-press" aria-haspopup="dialog" onClick={() => { setAt(undefined); setOpen(true); }}><Icon name="pencil" size={16} />{t(readOnly ? 'seeBoard' : 'fillBoard')}</button>
    <p className="qbe-or">{t('orClick')}</p>
    <BoardNotes board={board} onLast={() => { setAt('last'); setOpen(true); }} onPick={phone || !spots ? () => setOpen(true) : place => spots.pick({ place, answer: false, focus: true })} />
    <div className="qbe-table" role="group" aria-label={t('points')}><b>{t('points')}</b><span>{t('right')}</span><span>{t('wrong')}</span>
      {board.rows.map((_, row) => <div key={row} className="qbe-table-row"><span>{t('rowN', { number: row + 1 })}</span><RowPoints board={board} row={row} onChange={setBoard} /></div>)}</div>
    <AnsweringSwitch board={board} onChange={setBoard} />
    <div className="qbe-row"><Icon name="users" size={17} /><span>{t('theyPlay')}</span><PlayDropdown definition={definition} node={node} index={index} onChange={onChange} /></div>
    <div className="qbe-row"><Icon name="timer" size={17} /><span>{t('answerTime')}</span><AnswerTime board={board} onChange={setBoard} /></div>
    <div className="qbe-row"><Icon name="gift" size={17} /><span>{t('powers')}</span><button type="button" className="qbe-quiet qbe-open ui-press" aria-haspopup="dialog" aria-label={`${t('powers')}: ${powersText(board, t)}`} onClick={() => { setAt('powers'); setOpen(true); }}>{powersText(board, t)}<Icon name="chevron-down" size={14} /></button></div>
    <div className="qbe-row"><Icon name="flag" size={17} /><span>{t('last')}</span><LastSwitch board={board} onChange={(next, field) => { setBoard(next, field); if (lastIsOn(next) && boardNotes(next).emptyLast) { setAt('last'); setOpen(true); } }} /></div>
    <label className="qbe-name">{t('nameOnScreen')}<input value={String(stage.prompt ?? '')} maxLength={80} onChange={event => edit(current => ({ ...current, prompt: event.target.value }), 'name')} /></label>
    {open && <QuizBoardWindow definition={definition} node={node} index={index} board={board} readOnly={readOnly} onBoard={setBoard} playFields={playFields} startAt={at} onClose={() => setOpen(false)} tryIt={spots?.tryIt} />}
  </div>;
}
