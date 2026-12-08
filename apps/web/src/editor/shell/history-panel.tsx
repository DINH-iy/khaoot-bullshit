import { useCornerPanel } from './corner-panels.js';
import { Icon } from '../controls/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { SHELL_TEXTS } from './shell.text.js';
import { BAR_TEXTS } from './bar.text.js';

const KEY = 'party.editor.historyOpen';
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

interface Entry { label: string; at: number }

/**
 * Your edits in this browser (board Ed_history): a clock button in the bottom-left bar; open, a panel over that
 * corner with the edits newest on top. The one you are at is marked "now"; undone ones are above it, greyed. Click
 * one to go back to just after it, or forward again to it; "When you opened the game" undoes everything. The same
 * as pressing Undo or Redo that many times, so other people's changes stay.
 */
export function HistoryPanel({ steps, disabled, keys, onRestore }: { steps: { undo: Entry[]; redo: Entry[] }; disabled: boolean; keys: string; onRestore: (kind: 'undo' | 'redo', count: number) => void }) {
  const [open, setOpen] = useCornerPanel('history', KEY); const t = useTexts(SHELL_TEXTS); const b = useTexts(BAR_TEXTS);
  const { undo, redo } = steps; const total = undo.length + redo.length;
  const row = (entry: Entry, kind: 'undo' | 'redo', count: number, undone: boolean) => {
    const now = !undone && count === 0;
    return <li key={`${kind}-${count}`} className={undone ? 'undone' : now ? 'now' : undefined} aria-current={now ? 'step' : undefined}>
      <button type="button" disabled={disabled || now} onClick={() => onRestore(kind, count)} title={t(now ? 'youAreHere' : undone ? 'redoToHere' : 'undoToHere')}>
        <span className="history-dot" aria-hidden="true" /><span className="history-label">{entry.label}{now && <> · {b('historyNow')}</>}</span><time>{clock.format(entry.at)}</time></button></li>;
  };
  return <section className={`history-panel${open ? ' open' : ''}`} aria-label={t('history')}>
    <button type="button" className="history-toggle ui-press" aria-label={t('history')} title={t('history')} aria-expanded={open} onClick={() => setOpen(!open)}>
      <Icon name="history" size={15} />{undo.length > 0 && <span className="history-count" aria-hidden="true" data-count={undo.length} />}</button>
    {open && <div className="history-list ui-pop-in">
      <header><Icon name="history" size={16} /><strong>{t('history')}</strong><span>{b('historyWhere')}</span>
        <button type="button" className="history-fold ui-press" aria-label={b('historyFold')} title={b('historyFold')} onClick={() => setOpen(false)}><Icon name="chevron-down" size={16} /></button></header>
      {!total && <p className="history-empty">{t('historyEmpty')}</p>}
      {total > 0 && <ol>
        {/* Undone steps, the furthest first: clicking one redoes up to it. */}
        {redo.map((entry, index) => row(entry, 'redo', redo.length - index, true))}
        {/* Done steps, newest first: clicking one undoes back to just after it. */}
        {[...undo].reverse().map((entry, index) => row(entry, 'undo', index, false))}
        <li className={undo.length ? undefined : 'now'}><button type="button" disabled={disabled || !undo.length} onClick={() => onRestore('undo', undo.length)} title={t('undoAll')}>
          <span className="history-dot" aria-hidden="true" /><span className="history-label">{b('historyOpened')}{!undo.length && <> · {b('historyNow')}</>}</span></button></li>
      </ol>}
      {/* Gone back by accident? One click redoes everything up to the latest edit. */}
      <footer><button type="button" className="history-latest ui-press" disabled={disabled || !redo.length} onClick={() => onRestore('redo', redo.length)} title={t('redoAll')}>{t('backToLatest')}</button><kbd>{keys}</kbd></footer>
    </div>}
  </section>;
}
