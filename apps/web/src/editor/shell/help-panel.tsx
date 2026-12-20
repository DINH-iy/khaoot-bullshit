import { Dropdown } from '../../ui/dropdown.js';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../controls/icons.js';
import { hasText, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { marked } from '../../i18n/rich.js';
import { PHONE, useMatches } from './bar-model.js';
import { GuideChapters, Guides, type GuidePlace } from '../guides/guides.js';
import { arrangementKeys, defaultZoomShortcuts, editingActions, editingLabel, shortcutDigits, zoomKeys, type ZoomShortcuts } from '../flow/zoom-shortcuts.js';

// ⌘ on a Mac, Ctrl elsewhere: the key the shortcuts are written with.
const mod = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
const Keys = ({ keys }: { keys: string }) => <span className="help-keys">{keys.split(' + ').map((key, index) => <span key={index}>{index > 0 && ' + '}<kbd>{key}</kbd></span>)}</span>;
const Row = ({ keys, children }: { keys: string; children: ReactNode }) => <tr><th scope="row"><Keys keys={keys} /></th><td>{children}</td></tr>;
type Key = TextKeyOf<'editor-help'>;
// The map's gestures (their names are translated) and the keyboard shortcuts (key combinations stay as on the keyboard,
// except named keys such as Delete and the arrow keys). Each row: what to press, what it does.
const MAP: [Key | '+', Key][] = [['kScroll', 'dScroll'], ['kShiftScroll', 'dShiftScroll'], ['kClick', 'dClick'], ['kShiftClick', 'dShiftClick'], ['kShiftDrag', 'dShiftDrag'], ['kAltClick', 'dAltClick'], ['kGroup', 'dGroup'], ['kUngroup', 'dUngroup'], ['kDrag', 'dDrag'],
  ['kDouble', 'dDouble'], ['kDragPort', 'dDragPort'], ['+', 'dPlus'], ['kRight', 'dRight'], ['kRightScene', 'dRightScene'], ['kArrow', 'dArrow'], ['kBend', 'dBend'], ['kBendPoint', 'dBendPoint']];
const KEYS: [string | Key, Key][] = [['kArrows', 'dArrows'], ['Tab', 'dTab'], ['Esc', 'dEsc'], ['kSave', 'dSave']];
const EDIT_ACTION_TEXT = { undo: 'dUndo', redo: 'dRedo', selectAll: 'dAll', copy: 'dCopy', paste: 'dPaste', duplicate: 'dDuplicate', remove: 'dDelete', help: 'dHelp' } as const;

type Part = 'around' | 'keys' | 'mouse' | 'menus' | 'guides';
// Help opens where it was left (a part, a guide), also after Show me's *Back to the guide*.
const remembered: { part: Part; place: GuidePlace } = { part: 'keys', place: {} };

/**
 * Help & shortcuts: how the editor works and every key and gesture, in one place.
 * Opened from the ☰ menu, the map's Tips or the ? key. Keep it in step with the editor:
 * a new shortcut or gesture belongs here too (group `editor-help` in i18n/texts.json).
 */
export function HelpPanel({ onClose, zoomShortcuts, onZoomShortcuts, onShowMe }: { onClose: () => void; zoomShortcuts: ZoomShortcuts; onZoomShortcuts: (value: ZoomShortcuts) => void; onShowMe: (topic: string, step: number) => void }) {
  const box = useRef<HTMLDivElement>(null); const id = useId(); const t = useTexts('editor-help');
  const arrangements = { tidy: 'dTidy', row: 'dRow', column: 'dColumn' } as const;
  const arrangementActions = ['tidy', 'row', 'column'] as const;
  const arrangementLabel = (action: typeof arrangementActions[number], key: string) => `${action === 'tidy' ? mod : 'Alt'} + Shift + ${key}`;
  const text = (key: Key) => marked(t(key, { mod }));
  const keysOf = (keys: string) => hasText('editor-help', keys) ? t(keys, { mod }) : keys;
  useEffect(() => { const previous = document.activeElement as HTMLElement | null; box.current?.querySelector<HTMLElement>('h2')?.focus(); return () => previous?.focus?.(); }, []);
  // Board DlgHelp: the parts on the left, a search over every key and gesture, and the rows of the chosen part. The fifth
  // part is the Guides (board GD_home): its chapters under it, and the search looks through the guides there.
  const [part, setPartState] = useState<Part>(remembered.part); const [query, setQuery] = useState(''); const [binding, setBinding] = useState(false);
  const [place, setPlaceState] = useState<GuidePlace>(remembered.place);
  const setPart = (next: Part) => { remembered.part = next; setPartState(next); };
  const setPlace = (next: GuidePlace) => { remembered.place = next; setPlaceState(next); setQuery(''); box.current?.querySelector('.help-body')?.scrollTo(0, 0); };
  const g = useTexts('guides-ui'); const phone = useMatches(PHONE);
  const SHORT = { around: 'shortAround', keys: 'shortKeys', mouse: 'shortMouse', menus: 'shortMenus', guides: 'shortGuides' } as const satisfies Record<Part, Key>;
  const parts: [Part, Key, IconName][] = [['around', 'around', 'flow'], ['keys', 'navKeys', 'word'], ['mouse', 'navMouse', 'free'], ['menus', 'navMenus', 'order'], ['guides', 'navGuides', 'book-open']];
  const guiding = part === 'guides';
  const plain = (key: Key) => t(key, { mod }).replaceAll('*', '');
  const everywhere: { keys: string; what: Key }[] = [...KEYS.map(([keys, what]) => ({ keys: keysOf(keys), what })),
    ...(['undo', 'redo', 'help'] as const).map(action => ({ keys: editingLabel(action, zoomShortcuts.edits[action]), what: EDIT_ACTION_TEXT[action] as Key }))];
  const flow: { keys: string; what: Key }[] = [...editingActions.filter(action => !['undo', 'redo', 'help'].includes(action)).map(action => ({ keys: editingLabel(action, zoomShortcuts.edits[action]), what: EDIT_ACTION_TEXT[action] as Key })),
    ...arrangementActions.map(action => ({ keys: arrangementLabel(action, zoomShortcuts[action]), what: arrangements[action] as Key })),
    { keys: `Shift + ${zoomShortcuts.all}`, what: 'dWhole' }, { keys: `Shift + ${zoomShortcuts.selection}`, what: 'dZoomSel' }];
  const mouse: { keys: string; what: Key }[] = MAP.map(([keys, what]) => ({ keys: keys === '+' ? '+' : keysOf(keys), what }));
  const words = query.trim().toLowerCase();
  const found = words && !guiding ? [...everywhere, ...flow, ...mouse].filter(row => `${row.keys} ${plain(row.what)}`.toLowerCase().includes(words)) : [];
  const table = (rows: { keys: string; what: Key }[]) => <table className="help-table"><tbody>{rows.map(row => <Row key={row.what} keys={row.keys}>{text(row.what)}</Row>)}</tbody></table>;
  return <div className="ed-dialog-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={box} className="ed-dialog help-panel help-two" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
      <nav className="help-nav" aria-label={t('helpParts')}><div className="help-nav-title"><h2 id={`${id}-title`} tabIndex={-1}>{t('title')}</h2>
        {/* On a phone the sheet's × sits next to its title (board GD_phone); on a laptop it is next to the search. */}
        <button type="button" className="help-close help-close-phone ui-press" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></div>
        <div role="tablist" aria-orientation="vertical" aria-label={t('helpParts')}>{parts.map(([key, name, icon]) => <button key={key} type="button" role="tab" id={`${id}-tab-${key}`} aria-selected={(guiding || !words) && part === key} aria-controls={`${id}-body`}
          onClick={() => { setPart(key); setQuery(''); if (key === 'guides' && part === 'guides') setPlace({}); }}><Icon name={icon} size={15} /><span className="help-tab-long">{t(name)}</span>
          {/* On a phone the five parts sit side by side with short names (boards DlgPhoneHelp, GD_phone). */}
          <span className="help-tab-short">{t(SHORT[key])}</span></button>)}</div>
        {guiding && <GuideChapters place={place} onPlace={setPlace} />}</nav>
      <div className="help-main">
        <div className="help-head"><label className="help-search"><Icon name="search" size={15} /><input type="search" value={query} placeholder={guiding ? g(phone ? 'searchShort' : 'search') : t('findShortcut')} aria-label={guiding ? g('searchShort') : t('findShortcut')} onChange={event => setQuery(event.target.value)} /></label>
          {!guiding && <button type="button" className="help-change ui-press" aria-pressed={binding} onClick={() => { setBinding(!binding); setPart('keys'); setQuery(''); }}>{t('changeShortcuts')}</button>}
          <button type="button" className="help-close help-close-desk ui-press" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={16} /></button></div>
        <div className="help-body" id={`${id}-body`} role="tabpanel" aria-labelledby={words && !guiding ? undefined : `${id}-tab-${part}`} aria-label={words && !guiding ? t('gFound') : undefined} tabIndex={0}>
          {guiding ? <Guides place={place} onPlace={setPlace} query={query} onShowMe={onShowMe} />
          : words ? (found.length ? <section><h3>{t('gFound')}</h3>{table(found)}</section> : <p className="hint">{t('nothingFound', { query: query.trim() })}</p>)
          : part === 'around' ? <section aria-labelledby={`${id}-around`}><h3 id={`${id}-around`}>{t('around')}</h3>
            <ul>{(['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'] as const).map(key => <li key={key}>{text(key)}</li>)}</ul></section>
          : part === 'mouse' ? <section aria-labelledby={`${id}-map`}><h3 id={`${id}-map`}>{t('map')}</h3>{table(mouse)}</section>
          : part === 'menus' ? <section aria-labelledby={`${id}-menus`}><h3 id={`${id}-menus`}>{t('menus')}</h3>
            <ul>{(['m1', 'm2', 'm3'] as const).map(key => <li key={key}>{text(key)}</li>)}</ul></section>
          : <>
            {binding && <section className="help-bindings" aria-labelledby={`${id}-binding`}><h3 id={`${id}-binding`}>{t('zoomBindings')}</h3>
        <div className="zoom-bindings">
          {(['all', 'selection'] as const).map(action => <label key={action}>{t(action === 'all' ? 'dWhole' : 'dZoomSel')}
            <Dropdown value={zoomShortcuts[action]} onChange={value => {
              const key = zoomKeys.find(option => option === value);
              if (key) onZoomShortcuts({ ...zoomShortcuts, [action]: key });
            }} options={zoomKeys.map(key => ({ value: key, label: `Shift + ${key}`, disabled: key === zoomShortcuts[action === 'all' ? 'selection' : 'all'] }))} />
          </label>)}
          {arrangementActions.map(action => <label key={action}>{t(action)}
            <Dropdown value={zoomShortcuts[action]} onChange={value => {
              const key = arrangementKeys.find(option => option === value);
              if (key) onZoomShortcuts({ ...zoomShortcuts, [action]: key });
            }} options={arrangementKeys.map(key => ({
              value: key, label: arrangementLabel(action, key),
              disabled: (action === 'row' && key === zoomShortcuts.column) || (action === 'column' && key === zoomShortcuts.row),
            }))} />
          </label>)}
          {editingActions.map(action => <label key={action}>{t(EDIT_ACTION_TEXT[action], { mod }).replaceAll('*', '')}
            <Dropdown value={zoomShortcuts.edits[action] ?? ''} onChange={value => {
              const edits = { ...zoomShortcuts.edits };
              const digit = shortcutDigits.find(option => option === value);
              if (digit) edits[action] = digit; else delete edits[action];
              onZoomShortcuts({ ...zoomShortcuts, edits });
            }} options={[
              { value: '', label: editingLabel(action) },
              ...shortcutDigits.map(digit => ({ value: digit, label: editingLabel(action, digit), disabled: editingActions.some(other => other !== action && zoomShortcuts.edits[other] === digit) })),
            ]} />
          </label>)}
          <button type="button" onClick={() => onZoomShortcuts(defaultZoomShortcuts)}>{t('resetBindings')}</button>
        </div>
      </section>}
            <section aria-labelledby={`${id}-everywhere`}><h3 id={`${id}-everywhere`}>{t('gEverywhere')}</h3>{table(everywhere)}</section>
            <section aria-labelledby={`${id}-flow`}><h3 id={`${id}-flow`}>{t('gFlow')}</h3>{table(flow)}</section>
          </>}
        </div>
      </div>
    </div>
  </div>;
}
