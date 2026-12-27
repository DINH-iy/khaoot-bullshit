import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { isPlayable, powerWorks, QUIZ_BOARD_LIMITS, sceneMediaUrl, squareAt, surpriseOn, type QuizBoard, type QuizBoardPlace, type QuizBoardSquare } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { categoryColor } from '../../quiz-board/model.js';
import { powerName, POWERS } from '../../quiz-board/powers.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { Icon } from '../controls/icons.js';
import { Settings } from '../minigame/set-up.js';
import { useModal } from '../minigame/wall.js';
import type { Definition, Node } from '../model.js';
import { useMatches } from '../shell/bar-model.js';
import { ScenePreviewDialog } from '../scene/scene-preview.js';
import { playMode } from '../scene/fields/play-mode.js';
import { AnsweringCards, LastFields } from './answering.js';
import { addCategory, addRow, filled, lastIsOn, nextSquare, removeCategory, removeRow, swapSquares, withName, withSquare } from './board-edits.js';
import { freeName, placeName } from './names.js';
import { BoardNotes } from './notes.js';
import { PasteQuestions } from './paste.js';
import { PowerFields, powersText } from './power-fields.js';
import { AnswerTime, RowPoints, secondsText } from './points.js';
import { useBoardLook } from './preview.js';
import { kindOf } from './question-fields.js';
import { SquareFields } from './square-fields.js';
import './board.css';

type Removing = { what: 'category' | 'row'; index: number };
const same = (a: QuizBoardPlace | null, b: QuizBoardPlace) => a?.category === b.category && a.row === b.row;
const MODE = { 'game-default': 'whoGame', follow: 'whoFollow', solo: 'whoSolo', game: 'whoTeams', round: 'whoSpecial', reform: 'whoSpecial' } as const;

/**
 * Fill in the whole board (canvas page 70): every square in one window. What is typed is in the game at once, like every other
 * field of the editor, so nothing is lost when the window closes. A narrow window shows one category at a time.
 */
export function QuizBoardWindow({ definition, node, index, board, readOnly, onBoard, playFields, startAt, onClose, tryIt }: { definition: Definition; node: Node; index: number; board: QuizBoard; readOnly: boolean;
  onBoard: (board: QuizBoard, field: string) => void; playFields: ReactNode; /** The setting that is open as the window opens. */ startAt?: string | undefined; onClose: () => void; tryIt?: (() => void) | undefined }) {
  const t = useTexts('quiz-board-editor'); const model = useTexts('editor-model'); const bar = useTexts('editor-bar'); const title = useId(); const box = useModal(); const [host] = useState(() => document.querySelector('.editor') ?? document.body); const narrow = useMatches('(max-width: 760px)');
  const [open, setOpen] = useState<QuizBoardPlace | null>(null); const [pasting, setPasting] = useState(false); const [trying, setTrying] = useState(false); const [removing, setRemoving] = useState<Removing | null>(null); const [shown, setShown] = useState(0); const [said, setSaid] = useState(''); const [settingAt, setSettingAt] = useState({ key: startAt, turn: 0 });
  const closeSetting = useRef<(() => void) | null>(null); const area = useRef<HTMLDivElement>(null); const drag = useDrag(readOnly, (from, to) => { onBoard(swapSquares(board, from, to), 'swap'); setOpen(null); setSaid(t('swapped', { a: placeName(board, from), b: placeName(board, to) })); });
  const { colors } = useBoardLook(definition, node, index); const { done, all } = filled(board); const column = Math.min(shown, board.categories.length - 1); const columns = narrow ? [column] : board.categories.map((_, at) => at);
  const squareButton = (place: QuizBoardPlace) => area.current?.querySelector<HTMLElement>(`[data-square="${place.category}:${place.row}"]`);
  const show = (place: QuizBoardPlace) => { setShown(place.category); setOpen(place); };
  const close = () => { if (open) squareButton(open)?.focus(); setOpen(null); };
  // Escape closes what is open first, and only then the window.
  const leave = () => { if (box.current?.querySelector('.media-library')) return; if (removing) setRemoving(null); else if (pasting) setPasting(false); else if (closeSetting.current) closeSetting.current(); else if (open) close(); else onClose(); };
  const remove = (what: Removing) => { onBoard(what.what === 'category' ? removeCategory(board, what.index) : removeRow(board, what.index), `remove-${what.what}`); setOpen(null); setRemoving(null); };
  const askRemove = (what: Removing) => { const used = what.what === 'category' ? board.categories[what.index]!.squares.some(Boolean) : board.categories.some(category => category.squares[what.index]); if (used) setRemoving(what); else remove(what); };
  const moveSquare = (event: KeyboardEvent, place: QuizBoardPlace) => { const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]; if (!step) return;
    const to = { category: place.category + step[0]!, row: place.row + step[1]! }; if (!board.categories[to.category] || !board.rows[to.row]) return; event.preventDefault();
    if (event.altKey && !readOnly) { onBoard(swapSquares(board, place, to), 'swap'); setSaid(t('swapped', { a: placeName(board, place), b: placeName(board, to) })); }
    if (narrow) setShown(to.category); requestAnimationFrame(() => squareButton(to)?.focus()); };
  const removal = removing && (removing.what === 'category' ? { name: board.categories[removing.index]!.name, count: board.categories[removing.index]!.squares.filter(Boolean).length } : { name: t('rowN', { number: removing.index + 1 }), count: board.categories.filter(category => category.squares[removing.index]).length });
  const fullColumns = board.categories.length >= QUIZ_BOARD_LIMITS.categories; const fullRows = board.rows.length >= QUIZ_BOARD_LIMITS.rows; const { mode } = playMode(definition, node, index);

  return createPortal(<dialog ref={box} className="setup-window is-set-up qbe-window" aria-labelledby={title} style={{ ...colors, '--columns': columns.length, '--rows': board.rows.length } as CSSProperties} onKeyDown={event => event.stopPropagation()}
    onKeyDownCapture={event => { if (removing && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setRemoving(null); } }}
    onCancel={event => { if (event.target !== event.currentTarget) return; event.preventDefault(); event.stopPropagation(); leave(); }}>
    <div className="setup-set-up">
      <header className="setup-head"><span className="qbe-head-icon" aria-hidden="true"><Icon name="layout-grid" size={24} /></span><h2 id={title}>{model('tQuizBoard')}</h2><span className="qbe-count" role="status">{model('boardLine', { done, all })}</span><span className="setup-head-space" />
        {!readOnly && <button type="button" className="setup-action ui-press" aria-haspopup="dialog" onClick={() => { setOpen(null); setPasting(true); }}><Icon name="clipboard-paste" size={17} />{t('paste')}</button>}
        <button type="button" className="setup-action ui-press" disabled={!done} title={done ? undefined : t('tryEmpty')} onClick={() => { if (tryIt) tryIt(); else setTrying(true); }}><Icon name="play" size={17} />{t('tryIt')}</button>
        <button type="button" className="setup-done ui-press" onClick={onClose}>{t('done')}</button></header>
      {narrow && <nav className="qbe-switch" aria-label={t('categories')}><button type="button" className="qbe-quiet is-icon ui-press" aria-label={t('previousCategory')} disabled={column === 0} onClick={() => { setOpen(null); setShown(column - 1); }}><Icon name="chevron-left" size={20} /></button>
        <span>{t('categoryOf', { number: column + 1, count: board.categories.length })}</span><button type="button" className="qbe-quiet is-icon ui-press" aria-label={t('nextCategory')} disabled={column + 1 >= board.categories.length} onClick={() => { setOpen(null); setShown(column + 1); }}><Icon name="chevron-right" size={20} /></button></nav>}
      <fieldset className="qbe-lock" disabled={readOnly}><div className="qbe-grid" ref={area} {...drag.area}>
        <div className="qbe-sides" aria-hidden="true"><span>{t('right')}</span><span>{t('wrong')}</span></div>
        {columns.map((at, place) => <CategoryHead key={at} style={{ gridColumn: place + 2, gridRow: 1, background: categoryColor(at) }} name={board.categories[at]!.name} label={t('categoryName', { number: at + 1 })} only={board.categories.length === 1}
          onName={name => onBoard(withName(board, at, name), `name-${at}`)} standard={model('categoryN', { number: at + 1 })} onRemove={() => askRemove({ what: 'category', index: at })} remove={t('removeCategory', { name: board.categories[at]!.name })} edit={t('changeName')} />)}
        <button type="button" className="qbe-add is-category ui-press" disabled={fullColumns} aria-label={t('addCategory')} title={fullColumns ? t('mostCategories', { count: QUIZ_BOARD_LIMITS.categories }) : t('addCategory')}
          onClick={() => { onBoard(addCategory(board, freeName(board, number => model('categoryN', { number }))), 'add-category'); setShown(board.categories.length); }}>{fullColumns ? <small>{t('most', { count: QUIZ_BOARD_LIMITS.categories })}</small> : <Icon name="plus" size={20} />}</button>
        {board.rows.map((_, row) => <Fragment key={row}><div className="qbe-row-points" style={{ gridRow: row + 2 }}><RowPoints board={board} row={row} onChange={onBoard} /></div>
          {board.rows.length > 1 && <button type="button" className="qbe-remove-row ui-press" style={{ gridRow: row + 2 }} aria-label={t('removeRow', { number: row + 1 })} title={t('removeRow', { number: row + 1 })} onClick={() => askRemove({ what: 'row', index: row })}><Icon name="trash-2" size={16} /></button>}
          {columns.map((category, at) => { const place = { category, row }; const square = squareAt(board, place); const isOpen = same(open, place); const kind = kindOf(square); const power = square?.power && !surpriseOn(board) && powerWorks(board, square.power.kind) ? square.power : null; const words = square?.question || (kind === 'text' ? square?.answer || (power && powerName(power)) : t(`kind_${kind}`));
            return <button key={category} type="button" data-square={`${category}:${row}`} className={`qbe-cell${words ? '' : ' is-empty'}${square && !isPlayable(board, square) ? ' is-half' : ''}`} style={{ gridColumn: at + 2, gridRow: row + 2, '--c': categoryColor(category) } as CSSProperties}
              data-open={isOpen || undefined} data-from={same(drag.from, place) || undefined} data-over={same(drag.over, place) || undefined} aria-haspopup="dialog" aria-expanded={isOpen} aria-label={`${placeName(board, place)}: ${words || t('empty')}${power ? `, ${t('power')} ${powerName(power)}` : ''}`} aria-description={t('swapHint')}
              onKeyDown={event => moveSquare(event, place)} onClick={() => { if (!drag.moved()) show(place); }}>{kind !== 'text' ? <Shown square={square!} /> : words ? <span lang="">{words}</span>   : <Icon name="plus" size={20} />}{power && <i className="qbe-badge" aria-hidden="true"><Icon name={POWERS[power.kind].icon} size={16} /></i>}</button>; })}</Fragment>)}
        <button type="button" className="qbe-add is-row ui-press" style={{ gridRow: board.rows.length + 2 }} disabled={fullRows} aria-label={t('addRow')} title={fullRows ? t('mostRows', { count: QUIZ_BOARD_LIMITS.rows }) : t('addRow')} onClick={() => onBoard(addRow(board), 'add-row')}>{fullRows ? <small>{t('mostRows', { count: QUIZ_BOARD_LIMITS.rows })}</small> : <Icon name="plus" size={18} />}</button>
      </div></fieldset>
      <BoardNotes board={board} onPick={show} onLast={() => setSettingAt(current => ({ key: 'last', turn: current.turn + 1 }))} />
      <fieldset className="qbe-lock" disabled={readOnly}><Settings key={settingAt.turn} startAt={settingAt.key} closeOpen={closeSetting} buttons={[
        { key: 'answering', icon: 'bell-ring', name: t('answering'), value: t(board.answering ?? 'buzz'), body: <AnsweringCards board={board} definition={definition} node={node} index={index} onChange={onBoard} /> },
        { key: 'powers', icon: 'gift', name: t('powers'), value: powersText(board, t), body: <PowerFields board={board} onChange={onBoard} /> },
        { key: 'last', icon: 'flag', name: t('last'), value: t(lastIsOn(board) ? 'betOnIt' : 'off'), body: <LastFields board={board} onChange={onBoard} /> },
        { key: 'play', icon: 'users', name: t('theyPlay'), value: bar(MODE[mode]), body: playFields },
        { key: 'time', icon: 'timer', name: t('answerTime'), value: secondsText(board, t), body: <><AnswerTime board={board} onChange={onBoard} /><p className="hint">{t(board.answering === 'everybody' ? 'answerTimeEverybody' : 'answerTimeHint')}</p></> }]} /></fieldset></div>
    {open && !pasting && <SquarePopup key={narrow ? 'sheet' : 'popup'} place={open} board={board} readOnly={readOnly} beside={() => squareButton(open)} onClose={close} onBoard={onBoard} onNext={() => show(nextSquare(board, open, 1, 'down'))} />}
    {pasting && <><div className="qbe-shade" onClick={() => setPasting(false)} /><PasteQuestions board={board} onClose={() => setPasting(false)} onPut={(next, count) => { onBoard(next, 'paste'); setPasting(false); setSaid(t('putN', { count })); }} /></>}
    {removing && removal && <ConfirmDialog title={t('removeAsk', { name: removal.name })} text={t(removal.count === 1 ? 'removeTextOne' : 'removeText', { count: removal.count })} confirm={t('remove')} onConfirm={() => remove(removing)} onCancel={() => setRemoving(null)} />}
    {trying && <ScenePreviewDialog definition={definition} node={node} index={index} initialDevice="sharedScreen" onClose={() => setTrying(false)} />}
    <p className="visually-hidden" role="status">{said}</p>
  </dialog>, host);
}

/** What a square shows in place of its words: the picture, or that there is something to hear or see. */
const LINES = [12, 22, 34, 18, 40, 26, 34, 14];
function Shown({ square }: { square: QuizBoardSquare }) {
  return square.media?.kind === 'image' ? <img src={sceneMediaUrl(square.media.id)} alt="" draggable={false} loading="lazy" />
    : <span className="qbe-sound" aria-hidden="true"><svg width="14" height="18" viewBox="0 0 14 18"><path d="M1 1.5v15L13 9Z" fill="currentColor" /></svg>{square.media?.kind === 'audio' ? LINES.map((height, index) => <i key={index} style={{ height }} />) : <Icon name="video" size={30} />}</span>;
}

/** A category's coloured head: its name is a field, and while it is being changed its bin is where the pencil was. */
function CategoryHead({ name, label, standard, only, style, onName, onRemove, remove, edit }: { name: string; label: string; standard: string; only: boolean; style: CSSProperties; onName: (name: string) => void; onRemove: () => void; remove: string; edit: string }) {
  const field = useRef<HTMLInputElement>(null); const [text, setText] = useState<string | null>(null);
  return <div className="qbe-category" style={style}><input ref={field} aria-label={label} value={text ?? name} maxLength={QUIZ_BOARD_LIMITS.name} title={name} style={{ '--long': Math.max(1, name.length) } as CSSProperties} onFocus={event => event.currentTarget.select()} onChange={event => { setText(event.target.value); if (event.target.value.trim()) onName(event.target.value); }}
    onBlur={() => { if (text !== null) { const next = text.trim() || standard; if (next !== name) onName(next); setText(null); } }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
    <button type="button" className="qbe-pencil" tabIndex={-1} aria-label={edit} onClick={() => field.current?.focus()}><Icon name="pencil" size={17} /></button>
    {!only && <button type="button" className="qbe-bin" aria-label={remove} title={remove} onPointerDown={event => event.preventDefault()} onClick={onRemove}><Icon name="trash-2" size={17} /></button>}</div>;
}

/** One square's question and answer, next to it (canvas page 70: Tap a square); from below on a narrow window. */
function SquarePopup({ place, board, readOnly, beside, onClose, onBoard, onNext }: { place: QuizBoardPlace; board: QuizBoard; readOnly: boolean; beside: () => HTMLElement | null | undefined; onClose: () => void; onBoard: (board: QuizBoard, field: string) => void; onNext: () => void }) {
  const t = useTexts('quiz-board-editor'); const popup = useRef<HTMLDivElement>(null); const [spot, setSpot] = useState<CSSProperties>({ opacity: 0 });
  useLayoutEffect(() => { const element = popup.current; const frame = element?.closest('dialog'); if (!element || !frame) return;
    const put = () => { const square = beside(); if (!square) return; const area = frame.getBoundingClientRect(); const own = square.getBoundingClientRect(); const { offsetWidth: width, offsetHeight: height } = element;
      const right = own.right - area.left + 10; const left = own.left - area.left - width - 10; const x = right + width <= area.width - 16 ? right : left >= 16 ? left : Math.max(16, area.width - width - 16);
      setSpot({ '--left': `${x}px`, '--top': `${Math.max(16, Math.min(own.top - area.top + own.height / 2 - height / 2, area.height - height - 16))}px` } as CSSProperties); };
    put(); const watch = new ResizeObserver(put); watch.observe(element); watch.observe(frame); return () => watch.disconnect(); }, [place.category, place.row]);
  // A press outside closes it; one on another square opens that one instead.
  useEffect(() => { const outside = (event: globalThis.PointerEvent) => { const target = event.target as HTMLElement; if (!popup.current?.contains(target) && !target.closest('[data-square], .media-library-backdrop')) onClose(); }; window.addEventListener('pointerdown', outside); return () => window.removeEventListener('pointerdown', outside); });
  return <><div className="qbe-shade is-sheet" aria-hidden="true" /><div ref={popup} className="qbe-popup" role="dialog" aria-label={placeName(board, place)} style={spot} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } }}>
    <div className="qbe-popup-head"><b>{placeName(board, place)}</b><button type="button" className="qbe-quiet is-icon is-danger ui-press" aria-label={t('emptySquare')} title={t('emptySquare')} disabled={readOnly || !squareAt(board, place)} onClick={() => onBoard(withSquare(board, place, null), 'empty')}><Icon name="trash-2" size={18} /></button>
      <button type="button" className="qbe-quiet is-icon ui-press" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></div>
    <fieldset className="qbe-lock" disabled={readOnly}><SquareFields board={board} place={place} onChange={onBoard} onNext={onNext} start /></fieldset></div></>;
}

/** Drags a square onto another with the mouse or a pen (a finger scrolls; Alt and an arrow do it from the keyboard). */
function useDrag(off: boolean, swap: (from: QuizBoardPlace, to: QuizBoardPlace) => void) {
  const [state, setState] = useState<{ from: QuizBoardPlace; over: QuizBoardPlace | null } | null>(null); const start = useRef<{ x: number; y: number; place: QuizBoardPlace; id: number } | null>(null); const live = useRef(state); live.current = state; const moved = useRef(false);
  const at = (x: number, y: number): QuizBoardPlace | null => { const key = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-square]')?.dataset['square']?.split(':'); return key ? { category: Number(key[0]), row: Number(key[1]) } : null; };
  const stop = () => { start.current = null; setState(null); };
  return { from: state?.from ?? null, over: state?.over ?? null, moved: () => moved.current, area: {
    onPointerDown: (event: PointerEvent) => { moved.current = false; if (off || event.button !== 0 || event.pointerType === 'touch') return; const place = (event.target as HTMLElement).closest('[data-square]') ? at(event.clientX, event.clientY) : null; if (place) start.current = { x: event.clientX, y: event.clientY, place, id: event.pointerId }; },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => { const from = start.current; if (!from) return; if (!live.current && Math.hypot(event.clientX - from.x, event.clientY - from.y) < 7) return;
      if (!live.current) { moved.current = true; event.currentTarget.setPointerCapture(from.id); } const over = at(event.clientX, event.clientY); setState({ from: from.place, over: over && !same(over, from.place) ? over : null }); },
    onPointerUp: () => { const now = live.current; stop(); if (now?.over) swap(now.from, now.over); }, onPointerCancel: stop } };
}
