import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { defaultLook, defaultTeamColor } from '@party/contracts';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { useLanguage } from '../../../i18n/language.js';
import { Icon, type IconName } from '../../../presentation/icons.js';
import { Avatar } from '../../../players/avatar.js';
import { sheetCloses } from '../../../ui/motion.js';
import { usePhone } from '../../../ui/use-phone.js';
import { exampleFill } from '../../scene/placeholder-example.js';
import { CodeTab, CustomFoot, CustomTab } from './custom-tab.js';
import { isToken, newCustom, openAt, writeCustom } from './custom.js';
import { NumberRange, Stepper, WordTiles } from './controls.js';
import { chooseSpot, placeMenu, placeSheet } from './place.js';
import { FILL_TABS, fillRows, findRows, listMost, listName, type FillRow, type FillScope, type FillTab, type FillValues } from './rows.js';
import { chipAt, fillGame, fillTarget, fits, openChip, openFillMenu, openLists, putIn, setFillTarget, takesPlaceholders, useFillTarget, type FillTarget, type TextField } from './store.js';
import '../placeholders.css';
import './fill-menu.css';

const t = (key: TextKeyOf<'placeholders'>, values?: Record<string, string | number>) => translate('placeholders', key, values);
const TABS: Record<FillTab, { icon: IconName; name: TextKeyOf<'placeholders'> }> = {
  people: { icon: 'user', name: 'tabPeople' }, scores: { icon: 'trophy-outline', name: 'tabScores' }, round: { icon: 'flag', name: 'tabRound' },
  chance: { icon: 'dices', name: 'tabChance' }, lists: { icon: 'list-boxes', name: 'tabLists' }, custom: { icon: 'sliders-horizontal', name: 'tabCustom' },
};
// The menu opens where it was last in this visit.
let lastTab: FillTab = 'people'; let lastScope: FillScope = 'player';

/**
 * *Filled in by the room* (canvas page 75): one menu for a random player, who is first, a dice, a list of the game…
 * It opens by typing `{` in a text, with the { } button of a text's toolbar and with a right-click in a canvas text.
 * The cursor stays in the text: arrows choose, Enter or Tab puts it in, Escape closes. Tapping one that is already in the
 * text you write in opens it there, to change it. One for the whole editor.
 */
export function FillMenu() {
  const target = useFillTarget();
  useEffect(() => {
    // A `{` closed with Escape stays an ordinary brace.
    let left: { field: TextField; start: number } | null = null; let was: FillTarget | null = null;
    const typed = (event: Event) => {
      const field = event.target; if (!takesPlaceholders(field)) return;
      const at = field.selectionStart ?? 0; const match = /\{([\p{L}\p{N}]*)$/u.exec(field.value.slice(0, at));
      if (!match) { left = null; setFillTarget(null); return; }
      if (left?.field === field && left.start === match.index) return;
      left = null; was = { field, start: match.index, end: at, typed: match[1]! }; setFillTarget(was);
    };
    const keys = (event: KeyboardEvent) => {
      const open = fillTarget(); if (event.key !== 'Escape' || !open || event.target !== open.field) return;
      if (open.typed !== null) left = { field: open.field, start: open.start };
    };
    // A tap, not a drag or a double click, in a text that was already being written in.
    let pressed: { field: EventTarget; x: number; y: number } | null = null;
    const press = (event: PointerEvent) => { pressed = event.button === 0 && takesPlaceholders(event.target) && document.activeElement === event.target ? { field: event.target, x: event.clientX, y: event.clientY } : null; };
    const tap = (event: MouseEvent) => {
      const field = event.target; if (!takesPlaceholders(field) || pressed?.field !== field || event.detail > 1 || event.shiftKey || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 5) return;
      openChip(field, event.clientX, event.clientY);
    };
    document.addEventListener('input', typed, true); document.addEventListener('keydown', keys, true); document.addEventListener('pointerdown', press, true); document.addEventListener('click', tap);
    return () => { document.removeEventListener('input', typed, true); document.removeEventListener('keydown', keys, true); document.removeEventListener('pointerdown', press, true); document.removeEventListener('click', tap); };
  }, []);
  return target ? <Menu key={`${target.start} ${target.typed === null}`} target={target} /> : null;
}

/** The { } button of a text's toolbar. */
export function FillButton({ field }: { field: () => TextField | null }) {
  useLanguage(); const button = useRef<HTMLButtonElement>(null); const target = useFillTarget(); const open = Boolean(target?.by) && target?.by === button.current;
  return <button ref={button} type="button" className="placeholder-button" aria-label={t('insert')} title={t('insertHint')} aria-haspopup="dialog" aria-expanded={open}
    onPointerDown={event => event.preventDefault()} onClick={() => { if (open) setFillTarget(null); else openFillMenu(field(), button.current!); }}><Icon name="braces" size={15} /></button>;
}

function Menu({ target }: { target: FillTarget }) {
  useLanguage(); const phone = usePhone(700); const { fields, openLists: mayMakeLists } = fillGame();
  // One that is already in the text opens on its row, or in Custom, as it is written.
  const [at] = useState(() => target.edit ? openAt(target.edit, fields) : null);
  const [tab, setTab] = useState<FillTab>(at?.tab ?? target.tab ?? lastTab); const [scope, setScope] = useState<FillScope>(at?.scope ?? lastScope);
  const [index, setIndex] = useState(() => at?.row ? Math.max(0, fillRows(fields).filter(row => row.tab === tab && (!row.scope || row.scope === scope)).findIndex(row => row.id === at.row)) : 0);
  const [custom, setCustom] = useState(() => at?.custom ?? newCustom()); const [code, setCode] = useState(at?.code);
  const [full, setFull] = useState(false); const [direction, setDirection] = useState(0);
  const [values, setValues] = useState<FillValues>(() => ({ place: 2, teamPlace: 2, from: '1', to: '10', words: [t('word1'), t('word2'), t('word3')], counts: {}, ...at?.values }));
  const change = (patch: Partial<FillValues>) => setValues(now => ({ ...now, ...patch }));
  const panel = useRef<HTMLDivElement>(null);

  const rows = fillRows(fields); const nameOf = (row: FillRow) => 'list' in row.label ? listName(row.label.list.name) : t(row.label.key);
  const typing = Boolean(target.typed);
  const shown = typing ? findRows(rows, target.typed!, nameOf) : rows.filter(row => row.tab === tab && (!row.scope || row.scope === scope)).map(row => ({ row, lit: null }));
  const newList = !typing && tab === 'lists' && mayMakeLists ? shown.length : -1;
  const count = shown.length + (newList >= 0 ? 1 : 0); const active = Math.min(index, count - 1);
  const page = `${target.typed} ${tab} ${scope}`; const seen = useRef(page);
  useEffect(() => { if (seen.current === page) return; seen.current = page; setIndex(0); setFull(false); }, [page]);
  useEffect(() => setFull(false), [custom, code, values]);
  // The one being changed has a ring.
  useEffect(() => {
    const chip = target.edit ? chipAt(target.field, target.start) : undefined; if (!chip) return;
    chip.dataset['editing'] = ''; return () => { delete chip.dataset['editing']; };
  }, [target]);
  const making = !typing && tab === 'custom';
  // Not changed: it stays exactly as it is written (`{player:A}`, other spaces).
  const made = !making ? null : code !== undefined ? isToken(code, fields) ? code : null : custom === at?.custom ? target.edit! : writeCustom(custom, fields);

  const fill = exampleFill([], fields, { me: '', myTeam: '' });
  const goTo = (next: FillTab) => { setDirection(Math.sign(FILL_TABS.indexOf(next) - FILL_TABS.indexOf(tab))); lastTab = next; setTab(next); };
  const goScope = (next: FillScope) => { lastScope = next; setScope(next); };
  const write = (token: string | null | undefined) => { if (!token) return; if (fits(target, token)) putIn(target, token); else setFull(true); };
  const choose = (at: number) => {
    if (at === newList) { openLists(target); return; }
    write(shown[at]?.row.token(values));
  };

  // The keys, wherever the cursor is: in the text (all of them), or in a box of the menu (choosing and closing).
  const keys = (event: KeyboardEvent | ReactKeyboardEvent, inText: boolean) => {
    if ((!count && !making) || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || ('isComposing' in event && event.isComposing)) return;
    const done = () => { event.preventDefault(); event.stopPropagation(); };
    if (event.key === 'Escape') { done(); setFillTarget(null); if (!inText) target.field.focus(); }
    // Custom has buttons and fields: from the text the arrow down or Tab goes to them, and in there Tab goes on as anywhere.
    else if (making && (event.key === 'Enter' ? inText || (event.target as HTMLElement).matches('input, textarea') : inText && (event.key === 'ArrowDown' || (event.key === 'Tab' && !event.shiftKey)))) {
      done(); if (event.key === 'Enter') write(made); else panel.current?.querySelector<HTMLElement>('.fill-custom :is([aria-pressed=true], textarea)')?.focus();
    } else if (making && (!inText || event.key === 'Tab' || event.key === 'ArrowUp')) return;
    else if (event.key === 'Enter' || (event.key === 'Tab' && inText && !event.shiftKey)) { done(); choose(active); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { done(); setIndex((active + (event.key === 'ArrowDown' ? 1 : -1) + count) % count); }
    else if (inText && !typing && !event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      done(); goTo(FILL_TABS[(FILL_TABS.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + FILL_TABS.length) % FILL_TABS.length]!);
    } else if (inText && ['Home', 'End', 'PageUp', 'PageDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) setFillTarget(null);
  };
  const latest = useRef(keys); latest.current = keys;
  useEffect(() => {
    const down = (event: KeyboardEvent) => { if (event.target === target.field) latest.current(event, true); };
    // Going anywhere else closes it; the button that opened it closes it itself.
    const away = (event: Event) => { const to = event.target as Node; if (to !== target.field && !panel.current?.contains(to) && !target.by?.contains(to)) setFillTarget(null); };
    const press = (event: Event) => { if (event.target === target.field) setFillTarget(null); else away(event); };
    document.addEventListener('keydown', down, true); document.addEventListener('focusin', away, true); document.addEventListener('pointerdown', press, true);
    return () => { document.removeEventListener('keydown', down, true); document.removeEventListener('focusin', away, true); document.removeEventListener('pointerdown', press, true); };
  }, [target.field, target.by]);

  // Under the text, or a sheet on a phone; it follows when the page scrolls, the text grows or the keyboard opens.
  const [spot] = useState(() => chooseSpot(target)); const [place, setPlace] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    const put = () => {
      if (!target.field.isConnected) { setFillTarget(null); return; }
      const next = phone ? placeSheet() : placeMenu(target, spot); setPlace(now => JSON.stringify(now) === JSON.stringify(next) ? now : next);
    };
    put(); const later = requestAnimationFrame(put); const view = window.visualViewport;
    window.addEventListener('scroll', put, true); window.addEventListener('resize', put); view?.addEventListener('resize', put); view?.addEventListener('scroll', put);
    return () => { cancelAnimationFrame(later); window.removeEventListener('scroll', put, true); window.removeEventListener('resize', put); view?.removeEventListener('resize', put); view?.removeEventListener('scroll', put); };
  }, [target, phone, spot]);
  useEffect(() => { panel.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' }); }, [active, tab, scope]);

  if (!count && typing) return null;

  const becomes = (row: FillRow): ReactNode => {
    if (row.shows === 'phone') return t('onPhone');
    if (row.shows === 'dice') return t('diceRange');
    const value = row.shows ? fill[`{${row.names[0]}}`] ?? '' : ''; if (!value) return null;
    return <>{row.shows === 'player' && <Avatar look={defaultLook(value)} size={28} />}{row.shows === 'team' && <i className="fill-team" style={{ background: defaultTeamColor(value, 0) }} />}{value}</>;
  };
  const control = (row: FillRow) => { const name = nameOf(row);
    if (row.control === 'place' || row.control === 'teamPlace') { const which = row.control; return <Stepper value={values[which]} max={99} name={name} label={t('whichPlace', { name })} onChange={value => change({ [which]: value })} />; }
    if (row.control === 'count' && 'list' in row.label) { const list = row.label.list; return <Stepper value={values.counts[list.name] ?? 1} max={listMost(list)} name={name} label={t('howMany', { name })} onChange={value => change({ counts: { ...values.counts, [list.name]: value } })} />; }
    return row.control === 'number' ? <NumberRange values={values} onChange={change} /> : null;
  };
  const rowEl = ({ row, lit }: (typeof shown)[number], at: number) => {
    const name = nameOf(row); const token = row.token(values); const list = 'list' in row.label ? row.label.list : null; const side = control(row) ?? becomes(row);
    return <li key={row.id} data-tab={row.tab} data-active={at === active || undefined} style={{ '--i': Math.min(at, 8) } as CSSProperties} onPointerMove={() => { if (at !== active) setIndex(at); }}>
      <div className={`fill-row${list ? ' has-sub' : ''}`}>
        <button type="button" tabIndex={-1} className="fill-row-main" title={token ?? undefined} disabled={!token} onClick={() => choose(at)}>
          <span className="fill-icon"><Icon name={row.icon} size={20} /></span>
          <span className="fill-name"><b>{lit ? <>{name.slice(0, lit.at)}<mark>{name.slice(lit.at, lit.at + lit.length)}</mark>{name.slice(lit.at + lit.length)}</> : name}{typing && row.scope === 'team' && <small> {t('scopeTeam')}</small>}</b>
            {list && <span>{list.values.join(', ')}</span>}</span>
          <span className="visually-hidden">{token}</span>
        </button>
        {side && <span className="fill-side">{side}</span>}
        {typing && at === active && <span className="fill-enter" aria-hidden="true"><Icon name="corner-down-left" size={15} /></span>}
      </div>
      {row.control === 'words' && <WordTiles words={values.words} onChange={words => change({ words })} />}
    </li>;
  };

  const body = <>
    {!typing && <div className="fill-tabs" role="tablist" aria-label={t('insert')}>{FILL_TABS.map(key => <button key={key} type="button" role="tab" tabIndex={-1} data-tab={key} aria-selected={key === tab} onClick={() => goTo(key)}>
      <Icon name={TABS[key].icon} size={21} /><b>{t(TABS[key].name)}</b></button>)}</div>}
    <div className="fill-body">
      {!typing && tab === 'scores' && <div className="fill-scope" role="radiogroup" aria-label={t('tabScores')}>{([['player', 'user', 'scopePlayer'], ['team', 'users', 'scopeTeam']] as const).map(([key, icon, name]) =>
        <button key={key} type="button" role="radio" tabIndex={-1} aria-checked={scope === key} onClick={() => goScope(key)}><Icon name={icon} size={18} />{t(name)}</button>)}</div>}
      {making ? code !== undefined ? <CodeTab code={code} onChange={setCode} /> : <CustomTab custom={custom} fields={fields} onChange={setCustom} />
        : !typing && tab === 'lists' && !shown.length ? <div className="fill-none">
        <span className="fill-none-tiles" aria-hidden="true"><i>{t('noList1')}</i><i>{t('noList2')}</i></span><p>{t('noLists')}</p>
        {newList >= 0 && <button type="button" tabIndex={-1} className="fill-none-new" onClick={() => choose(newList)}><Icon name="plus" size={18} />{t('newList')}</button>}</div>
        : <ul key={typing ? 'typing' : `${tab} ${scope}`} className="fill-rows" style={{ '--tab-direction': direction } as CSSProperties}>{shown.map(rowEl)}
          {newList >= 0 && <li data-active={active === newList || undefined} style={{ '--i': Math.min(newList, 8) } as CSSProperties} onPointerMove={() => { if (active !== newList) setIndex(newList); }}><div className="fill-row fill-new">
            <button type="button" tabIndex={-1} className="fill-row-main" onClick={() => choose(newList)}><span className="fill-icon"><Icon name="plus" size={19} /></span><span className="fill-name"><b>{t('newList')}</b></span></button></div></li>}</ul>}
    </div>
    {making && <CustomFoot token={made} fields={fields} onInsert={() => write(made)} />}
    {full && <p className="fill-full" role="alert">{t('noRoom')}</p>}
    <span className="visually-hidden" role="status">{active === newList ? t('newList') : shown[active] ? nameOf(shown[active].row) : ''}</span>
  </>;
  return <Layer field={target.field} phone={phone}>
    <div ref={panel} className={`fill-menu${phone ? ' is-sheet' : ''}`} role="dialog" aria-label={t('insert')} style={place}
      onPointerDown={event => { event.stopPropagation(); if (!(event.target as HTMLElement).closest('input, textarea, .fill-dropdown')) event.preventDefault(); }}
      onKeyDown={event => { event.stopPropagation(); keys(event, false); }}>
      {phone && <Grabber sheet={panel} />}{body}</div></Layer>;
}

/** The menu's place above everything, also above a dialog and outside its edges; on a phone with the page behind it dimmed. */
function Layer({ field, phone, children }: { field: TextField; phone: boolean; children: ReactNode }) {
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { layer.current?.showPopover?.(); }, []);
  return createPortal(<div ref={layer} popover="manual" className="fill-layer">{phone && <div className="fill-scrim" aria-hidden="true" onPointerDown={event => { event.preventDefault(); setFillTarget(null); }} />}{children}</div>,
    field.closest('dialog[open], .ui-scrim, .editor') ?? document.body);
}

/** The sheet's grip: it follows the finger down and closes when let go far enough. */
function Grabber({ sheet }: { sheet: React.RefObject<HTMLDivElement | null> }) {
  const from = useRef<{ y: number; at: number } | null>(null);
  const move = (by: number) => { if (sheet.current) sheet.current.style.translate = by ? `0 ${by}px` : ''; };
  const end = (y: number) => {
    const start = from.current; from.current = null; if (!start) return; const by = Math.max(0, y - start.y);
    if (sheetCloses(by, sheet.current?.offsetHeight ?? 1, by / Math.max(1, performance.now() - start.at))) setFillTarget(null); else move(0);
  };
  return <span className="fill-grabber" aria-hidden="true" onPointerDown={event => { from.current = { y: event.clientY, at: performance.now() }; event.currentTarget.setPointerCapture(event.pointerId); }}
    onPointerMove={event => { if (from.current) move(Math.max(0, event.clientY - from.current.y)); }} onPointerUp={event => end(event.clientY)} onPointerCancel={() => { from.current = null; move(0); }} />;
}
