import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent } from 'react';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '../presentation/icons.js';
import { popoverOrigin } from './motion.js';
import { usePhone } from './use-phone.js';
import { rankMatch } from './dropdown-search.js';
import './motion.css';
import './dropdown.css';
const t = (key: TextKeyOf<'editor-controls'>, values?: Record<string, string | number>) => translate('editor-controls', key, values);

/**
 * After an option is clicked the list closes at once, and whatever was under it is exposed: a
 * double click (or a quick second click) would land there, such as on a style card that replaces
 * the whole look. The rest of that multi-click (detail above 1) is dropped; a new single click is not.
 */
function swallowStrayClick() {
  const stop = (event: MouseEvent) => { if (event.detail > 1) { event.preventDefault(); event.stopPropagation(); } };
  document.addEventListener('click', stop, true); document.addEventListener('dblclick', stop, true);
  setTimeout(() => { document.removeEventListener('click', stop, true); document.removeEventListener('dblclick', stop, true); }, 400);
}

/**
 * One choice. Everything after `label` is optional (page 55, “One family”):
 * - `badge`: a short tag after the label (“Own look”), in the list and on the field. `short`: what the field shows instead of the label (“EN”).
 * - `icon`: a picture before the name, also on the field. `sample`: a small swatch (a background, a colour, a style).
 * - `sub`: a line under the name, for when the name alone isn't clear.
 * - `count`: a number on the right (“2,438”), with `spoken` for screen readers (“2,438 places”); `warn` makes it yellow. With a number the
 *   chosen row has its colour and no tick.
 * - `action`: a small round button on the right that does something without choosing (▶ Listen).
 * - `keywords`: other names search finds it by (the name in other languages); the one found shows after the name. `rank`: 1 puts it after
 *   the others that match as well (territories after countries).
 * - `wide`: in a grid (`columns`), the tile takes the whole row.
 * - `tile`: the choice is a tile with a picture (a small map) in a grid of three above the rest; search leaves tiles out.
 * - `flag`: a flag (24 × 16, 21 × 14 on the field): the style that places it (see where-in-the-world/flags.ts); `{}` is a plain box.
 */
export interface DropdownOption {
  value: string; label: string; group?: string | undefined; disabled?: boolean | undefined; lang?: string | undefined; style?: CSSProperties | undefined; badge?: string | undefined; short?: string | undefined;
  icon?: IconName | undefined; sample?: CSSProperties | undefined; sub?: string | undefined;
  count?: { text: string; spoken?: string | undefined; warn?: boolean | undefined } | undefined;
  action?: { icon: IconName; label: string; run: () => void } | undefined;
  keywords?: readonly string[] | undefined; rank?: number | undefined; wide?: boolean | undefined;
  tile?: CSSProperties | undefined; flag?: CSSProperties | undefined;
}

/** A row under the list that does something else (“Upload a sound”). Reached with the arrows like the choices; it closes the list. */
export interface DropdownFooter { label: string; icon?: IconName | undefined; run: () => void }

/**
 * Where a fixed element's (0, 0) really is on screen: the window's corner, or that of a parent that became its frame.
 * Measured with an empty probe next to it, so the list's own pop-in animation (a scale) doesn't skew it.
 */
function frameOrigin(node: HTMLElement | null): { left: number; top: number } {
  const parent = node?.parentElement; if (!parent) return { left: 0, top: 0 };
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none';
  parent.appendChild(probe); const corner = probe.getBoundingClientRect(); probe.remove();
  return { left: corner.left, top: corner.top };
}

/** The highest a list grows: a list with search keeps this height while you type, so nothing jumps. */
const LIST_MAX = 400; const SEARCH_MAX = 420;

/**
 * The app's one dropdown (DESIGN.md §8: never the browser's own list). It follows the standard "select-only
 * combobox" pattern so it works like a real one: put it inside a <label> for its name; arrows, Home/End and
 * Page Up/Down move, Enter/Space choose, Escape closes, typing jumps to a matching option; Tab chooses the
 * highlighted option and moves on. The list is drawn over the page (not clipped by a scrolling panel), opens
 * upwards when there is more room above, and never leaves the window.
 *
 * - More than 12 choices get a search field (`search` turns it on or off). Then the cursor sits in the field
 *   (a combobox with a list): the arrows move the highlight, Enter chooses, Esc closes, the number found is read out.
 * - `columns`: the choices as tiles next to each other (times and numbers), so nothing scrolls.
 * - On a phone (`usePhone`) the list is a sheet from the bottom with its title (`label`), × or a tap outside closes it;
 *   the search field there doesn't open the keyboard by itself.
 * - `locked`: the field shows the choice with a lock and can't be opened (`title` says why). `invalid`: something is wrong.
 * - `icon`: the field's picture while nothing is chosen (or when the choice has none).
 * - `footer`: a row under the list that does something else.
 */
export function Dropdown({ id: buttonId, value, options, onChange, placeholder = t('choose'), className, disabled, label, title, icon, search, columns, footer, locked, invalid, searchLabel, nothingFound, startOpen = false, surface, listSize, plainField = false }: {
  id?: string | undefined; value: string; options: DropdownOption[]; onChange: (value: string) => void; placeholder?: string | undefined; className?: string | undefined; disabled?: boolean | undefined; label?: string | undefined; title?: string | undefined;
  icon?: IconName | undefined; search?: boolean | undefined; columns?: number | undefined; footer?: DropdownFooter | undefined; locked?: boolean | undefined; invalid?: boolean | undefined;
  searchLabel?: string | undefined; nothingFound?: ((query: string) => string) | undefined;
  /** Opens at once (the components page shows the lists open side by side). */
  startOpen?: boolean | undefined;
  /** `list` or `sheet` whatever the window's size (the components page shows a style's list in a narrow panel). */
  surface?: 'list' | 'sheet' | undefined;
  /** The list's own width and (with search) height, when it needs more room than the field (Area: 400 × 500). */
  listSize?: { width?: number; height?: number } | undefined;
  /** The field shows only the choice's name; its icon stays in the list (Places' Pack, board 55/04). */
  plainField?: boolean | undefined;
}) {
  const id = useId(); const triggerId = buttonId ?? `${id}-trigger`; const button = useRef<HTMLButtonElement>(null); const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null); const sheetRef = useRef<HTMLDivElement>(null);
  const narrow = usePhone(); const phone = surface ? surface === 'sheet' : narrow;
  const [open, setOpen] = useState(false); const [active, setActive] = useState(-1);
  const [place, setPlace] = useState<CSSProperties>({});
  const [query, setQuery] = useState('');
  const typed = useRef({ text: '', at: 0 });
  const searching = !columns && (search ?? options.length > 12);
  const FOOTER = options.length;
  const selected = options.findIndex(option => option.value === value);
  const chosen = selected >= 0 ? options[selected]! : undefined;

  // What the list shows: every choice in its order, or (while searching) the ones that match, the best first.
  const found = useMemo(() => {
    if (!searching || !query.trim()) return null;
    const hits = options.flatMap((option, index) => { if (option.tile) return []; const hit = rankMatch([option.label, ...(option.keywords ?? [])], query); return hit ? [{ index, hit, order: hit.weight * 2 + (option.rank ?? 0) }] : []; });
    return hits.sort((a, b) => a.order - b.order);
  }, [searching, query, options]);
  const shown = found ? found.map(entry => entry.index) : options.map((_, index) => index);
  const enabled = (index: number) => index === FOOTER ? !!footer : index >= 0 && index < options.length && !options[index]!.disabled;
  // The order the arrows go through: the choices shown, then the row at the bottom.
  const order = [...shown.filter(enabled), ...(footer ? [FOOTER] : [])];
  const step = (from: number, by: number) => { if (!order.length) return -1; const at = order.indexOf(from); return order[Math.max(0, Math.min(order.length - 1, at < 0 ? (by > 0 ? 0 : order.length - 1) : at + by))]!; };
  const first = () => order[0] ?? -1;
  const last = () => order.at(-1) ?? -1;

  const show = (at = selected >= 0 && enabled(selected) ? selected : first()) => { if (locked) return; setQuery(''); setActive(at); setOpen(true); };
  const close = (refocus = false) => { setOpen(false); setQuery(''); if (refocus) button.current?.focus({ preventScroll: true }); };
  const choose = (index: number) => {
    if (index === FOOTER && footer) { close(true); footer.run(); return; }
    if (enabled(index) && options[index]!.value !== value) onChange(options[index]!.value);
    close(searching || phone);
  };

  // Opened from the start: once the field is there, so the list lands in the field's own frame (a room, a dialog).
  useEffect(() => { if (startOpen) show(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Place the list under the button (or above it when there is more room), and keep it there while scrolling.
  useLayoutEffect(() => {
    if (!open || phone) return;
    let kept = 0;
    const position = () => {
      const box = button.current?.getBoundingClientRect(); if (!box) return;
      const viewport = window.visualViewport;
      const topEdge = viewport?.offsetTop ?? 0;
      const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight);
      const below = bottomEdge - box.bottom - 8; const above = box.top - topEdge - 8;
      const cap = searching ? listSize?.height ?? SEARCH_MAX : LIST_MAX;
      // Above the field when the list doesn't fit under it and there is more room above.
      const need = Math.min(cap, searching ? cap : list.current?.scrollHeight ?? 0); const up = need > below && above > below;
      const width = Math.min(window.innerWidth - 16, Math.max(box.width, listSize?.width ?? (columns ? 220 : 200)));
      // A "fixed" list is placed against the window, unless a parent (a dialog with a transform, filter or backdrop
      // filter, now or mid-animation) becomes its frame: then it lands off by that parent's position. Measure where
      // the frame's corner really is and correct for it, so the list always opens right at its button.
      const origin = frameOrigin(list.current);
      const left = Math.max(8, Math.min(box.left, window.innerWidth - width - 8)) - origin.left;
      const room = Math.max(0, up ? above : below);
      // With search the list keeps the height it opened with, so typing never makes it jump.
      if (searching && !kept) kept = listSize?.height ?? Math.min(list.current?.scrollHeight ?? 0, SEARCH_MAX);
      const maxHeight = Math.min(cap, room);
      // The list grows out of the button's corner: down from under it, up from above it (ui/motion.ts).
      const height = searching ? Math.min(kept, maxHeight) : Math.min(list.current?.scrollHeight ?? 0, maxHeight);
      const grows = popoverOrigin(box, { left: left + origin.left, top: up ? box.top - 6 - height : box.bottom + 6, width, height });
      const style: Record<string, string | number> = { left, width, maxHeight, transformOrigin: grows, '--pop-direction': up ? 1 : -1,
        ...(searching ? { height } : {}),
        ...(up ? { top: box.top - 6 - origin.top, transform: 'translateY(-100%)' } : { top: box.bottom + 6 - origin.top }) };
      setPlace(style as CSSProperties);
    };
    position();
    window.addEventListener('resize', position); window.addEventListener('scroll', position, true);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', position); viewport?.addEventListener('scroll', position);
    return () => {
      window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true);
      viewport?.removeEventListener('resize', position); viewport?.removeEventListener('scroll', position);
    };
  }, [open, phone, searching, columns, listSize?.width, listSize?.height]);
  // With search on a computer the cursor goes into the field; a phone's sheet takes the focus itself, without the keyboard.
  useEffect(() => {
    if (!open) return;
    if (phone) list.current?.focus({ preventScroll: true });
    else if (searching) field.current?.focus({ preventScroll: true });
  }, [open, phone, searching]);
  // The highlighted option stays in view.
  useEffect(() => { if (open && active >= 0) document.getElementById(active === FOOTER ? `${id}-footer` : `${id}-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [open, active, id, FOOTER]);
  // Typing moves the highlight to the best match.
  useEffect(() => { if (open && found) setActive(found.find(entry => enabled(entry.index))?.index ?? -1); }, [found]); // eslint-disable-line react-hooks/exhaustive-deps
  // A click anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { const target = event.target as Node; if (!button.current?.contains(target) && !list.current?.contains(target) && !sheetRef.current?.contains(target)) close(); };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving the field, the list or the search for somewhere else closes it.
  const blurred = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    if (next && (button.current?.contains(next) || list.current?.contains(next) || sheetRef.current?.contains(next))) return;
    close();
  };

  // Type to find: letters typed quickly after each other build up one search.
  const find = (key: string) => {
    const now = Date.now(); typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : '') + key.toLowerCase(), at: now };
    const start = open ? active : selected; const text = typed.current.text;
    const ring = [...options.keys()].map(offset => (Math.max(0, start) + (text.length === 1 ? 1 : 0) + offset) % options.length);
    return ring.find(index => enabled(index) && options[index]!.label.toLowerCase().startsWith(text)) ?? -1;
  };
  const onKey = (event: KeyboardEvent<HTMLElement>, inField = false) => {
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) { event.preventDefault(); show(); }
      else if (key === 'Home') { event.preventDefault(); show(first()); }
      else if (key === 'End') { event.preventDefault(); show(last()); }
      else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) { const hit = find(key); if (hit >= 0) show(hit); }
      return;
    }
    const across = columns && active !== FOOTER ? columns : 1;
    if (key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); }
    else if (key === 'ArrowDown') { event.preventDefault(); if (event.altKey) choose(active); else setActive(step(active, across)); }
    else if (key === 'ArrowUp') { event.preventDefault(); if (event.altKey) choose(active); else setActive(step(active, -across)); }
    else if (columns && key === 'ArrowRight') { event.preventDefault(); setActive(step(active, 1)); }
    else if (columns && key === 'ArrowLeft') { event.preventDefault(); setActive(step(active, -1)); }
    else if (key === 'Home' && !inField) { event.preventDefault(); setActive(first()); }
    else if (key === 'End' && !inField) { event.preventDefault(); setActive(last()); }
    else if (key === 'PageDown') { event.preventDefault(); setActive(step(active, 10)); }
    else if (key === 'PageUp') { event.preventDefault(); setActive(step(active, -10)); }
    else if (key === 'Enter' || (key === ' ' && !inField)) { event.preventDefault(); if (active >= 0) choose(active); }
    else if (key === 'Tab') { if (inField || phone) { event.preventDefault(); if (active >= 0 && active !== FOOTER) choose(active); else close(true); } else if (active !== FOOTER) choose(active); }
    else if (!inField && key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      // In a list with search, a letter typed while the focus is elsewhere starts the search.
      if (searching) { event.preventDefault(); setQuery(query + key); field.current?.focus({ preventScroll: true }); }
      else { const hit = find(key); if (hit >= 0) setActive(hit); }
    }
  };

  // Options in their groups, in order (while searching: one list, the best match first).
  const groups: { name: string | undefined; items: number[] }[] = [];
  if (found) groups.push({ name: undefined, items: shown });
  else options.forEach((option, index) => { const lastGroup = groups.at(-1); if (lastGroup && lastGroup.name === option.group) lastGroup.items.push(index); else groups.push({ name: option.group, items: [index] }); });
  const hits = new Map(found?.map(entry => [entry.index, entry.hit]));

  const picture = (option: DropdownOption | undefined, fallback?: IconName) => option?.flag ? <span className="ed-dropdown-flag" style={option.flag} aria-hidden="true" />
    : option?.sample ? <span className="ed-dropdown-sample" style={option.sample} aria-hidden="true" />
    : option?.icon ?? fallback ? <Icon name={(option?.icon ?? fallback)!} size={18} className="ed-dropdown-icon" /> : null;
  const name = (option: DropdownOption, index: number) => {
    const hit = hits.get(index);
    if (!hit) return option.label;
    // The letters typed are lit in the name; a match in another name (“Duitsland”) shows that name after it.
    if (hit.name > 0) return <>{option.label}<span className="ed-dropdown-also"> {option.keywords![hit.name - 1]}</span></>;
    return <>{option.label.slice(0, hit.at)}<span className="ed-dropdown-hit">{option.label.slice(hit.at, hit.at + hit.length)}</span>{option.label.slice(hit.at + hit.length)}</>;
  };
  const optionEl = (index: number) => {
    const option = options[index]!; const isChosen = index === selected;
    const trail = option.count ? <span className={`ed-dropdown-count${option.count.warn ? ' warn' : ''}`}><span aria-hidden="true">{option.count.text}</span>{option.count.spoken && <span className="visually-hidden">, {option.count.spoken}</span>}</span>
      : option.action ? <span className="ed-dropdown-action" role="button" aria-label={option.action.label} title={option.action.label}
        onPointerDown={event => { event.preventDefault(); event.stopPropagation(); }} onClick={event => { event.stopPropagation(); option.action!.run(); }}><Icon name={option.action.icon} size={13} /></span>
      : isChosen && !columns ? <Icon name="check" size={17} className="ed-dropdown-check" /> : null;
    return <div key={index} id={`${id}-${index}`} role="option" data-value={option.value} lang={option.lang} aria-selected={isChosen} aria-disabled={option.disabled || undefined}
      className={`ed-dropdown-option${index === active ? ' active' : ''}${option.sub ? ' has-sub' : ''}${option.wide ? ' wide' : ''}`} style={option.style}
      onPointerMove={() => { if (enabled(index) && index !== active) setActive(index); }} onPointerDown={event => event.preventDefault()} onClick={() => { if (!enabled(index)) return; choose(index); swallowStrayClick(); }}>
      {!columns && picture(option)}
      {columns ? option.label : <span className="ed-dropdown-name"><span className="ed-dropdown-label">{name(option, index)}{option.badge && <span className="ed-dropdown-badge"> {option.badge}</span>}</span>
        {option.sub && <span className="ed-dropdown-sub">{option.sub}</span>}</span>}
      {trail}
    </div>;
  };

  // A tile (Area's World, Europe…): a small map with the name and its number under it.
  const tileEl = (index: number) => {
    const option = options[index]!;
    return <div key={index} id={`${id}-${index}`} role="option" data-value={option.value} aria-selected={index === selected} aria-disabled={option.disabled || undefined}
      className={`ed-dropdown-tile${index === active ? ' active' : ''}`} onPointerMove={() => { if (enabled(index) && index !== active) setActive(index); }}
      onPointerDown={event => event.preventDefault()} onClick={() => { if (!enabled(index)) return; choose(index); swallowStrayClick(); }}>
      <span className="ed-dropdown-tile-map" style={option.tile} aria-hidden="true" />
      <span className="ed-dropdown-tile-line"><span className="ed-dropdown-label">{option.label}</span>{option.count && <span className="ed-dropdown-count"><span aria-hidden="true">{option.count.text}</span>{option.count.spoken && <span className="visually-hidden">, {option.count.spoken}</span>}</span>}</span>
    </div>;
  };

  const listId = `${id}-list`; const activeId = open && active >= 0 ? (active === FOOTER ? `${id}-footer` : `${id}-${active}`) : undefined;
  const matches = found ? found.length : options.length;
  const searchBox = searching && <label className="ed-dropdown-search">
    <Icon name="search" size={17} />
    <input ref={field} type="text" role="combobox" aria-label={searchLabel ?? t('dropdownSearch')} placeholder={searchLabel ?? t('dropdownSearch')} autoComplete="off" spellCheck={false}
      aria-expanded="true" aria-controls={listId} aria-autocomplete="list" aria-activedescendant={activeId} value={query}
      onChange={event => setQuery(event.currentTarget.value)} onKeyDown={event => onKey(event, true)} onBlur={blurred} />
  </label>;
  const listBody = <>
    {found && !found.length && <div className="ed-dropdown-none"><Icon name="search" size={30} /><span>{(nothingFound ?? (q => t('dropdownNothing', { query: q })))(query.trim())}</span></div>}
    {groups.map((group, position) => group.items.every(index => options[index]!.tile) ? <div key={position} className="ed-dropdown-tiles" role="group" aria-label={group.name}>{group.items.map(tileEl)}</div>
      : group.name ? <div key={position} role="group" aria-label={group.name}><div className="ed-dropdown-group" aria-hidden="true">{group.name}</div>{group.items.map(optionEl)}</div> : <Fragment key={position}>{group.items.map(optionEl)}</Fragment>)}
  </>;
  const footerEl = footer && <div id={`${id}-footer`} role="option" aria-selected={false} className={`ed-dropdown-footer${active === FOOTER ? ' active' : ''}`}
    onPointerMove={() => { if (active !== FOOTER) setActive(FOOTER); }} onPointerDown={event => event.preventDefault()} onClick={() => choose(FOOTER)}>
    {footer.icon && <Icon name={footer.icon} size={17} />}{footer.label}</div>;
  const announce = searching && open && <span className="visually-hidden" role="status">{query.trim() ? matches === 1 ? t('dropdownResultOne') : t('dropdownResults', { count: matches }) : ''}</span>;

  const root = (button.current?.closest('dialog[open], [role=dialog], .app-menu, .editor, .room') as HTMLElement | null) ?? document.body;
  const listProps = { id: listId, role: 'listbox', 'aria-labelledby': triggerId } as const;

  const popover = <div ref={list} className={`ed-dropdown-list ui-pop-in${columns ? ' is-grid' : ''}${searching ? ' has-search' : ''}${listSize ? ' is-sized' : ''}`} style={place} onPointerDown={event => { if (!(event.target as HTMLElement).closest('input')) event.preventDefault(); }}>
    {searchBox}
    <div {...listProps} className="ed-dropdown-rows" tabIndex={-1} style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}>{listBody}{footerEl}</div>
    {announce}
  </div>;
  // The sheet's title: the field's own name, or the text of the <label> it sits in (Places: Pack, Level, Area).
  const named = button.current?.closest('label')?.firstElementChild;
  const heading = label ?? ((named && !named.contains(button.current) ? named.textContent : '') || title || chosen?.label);
  const sheet = <div className="ed-dropdown-layer">
    <div className="ed-dropdown-scrim" aria-hidden="true" onClick={() => close(true)} />
    <div ref={sheetRef} className={`ed-dropdown-sheet${searching ? ' has-search' : ''}`} role="dialog" aria-modal="true" aria-label={heading}>
      <span className="ed-dropdown-grabber" aria-hidden="true" />
      <div className="ed-dropdown-sheet-head"><b>{heading}</b>
        <button type="button" className="ed-dropdown-close" aria-label={translate('ui-components', 'close')} onClick={() => close(true)}><Icon name="x" size={20} /></button></div>
      {searchBox}
      <div ref={list} {...listProps} className={`ed-dropdown-rows${columns ? ' is-grid' : ''}`} tabIndex={0} aria-activedescendant={searching ? undefined : activeId}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined} onKeyDown={event => onKey(event)} onBlur={blurred}>{listBody}{footerEl}</div>
      {announce}
    </div>
  </div>;

  const lead = invalid ? <Icon name="circle-alert" size={17} className="ed-dropdown-alert" /> : plainField ? null : picture(chosen, icon);
  return <>
    <button ref={button} id={triggerId} type="button" role="combobox" value={value} aria-label={label} title={title} disabled={disabled} aria-disabled={locked || undefined} aria-invalid={invalid || undefined}
      className={`ed-dropdown${lead ? ' has-lead' : ''}${locked ? ' is-locked' : ''}${invalid ? ' is-invalid' : ''}${className ? ` ${className}` : ''}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open && !searching && !phone ? activeId : undefined} onKeyDown={event => onKey(event)}
      onClick={event => { event.preventDefault(); if (open) close(); else show(); }} onBlur={event => { if (!searching && !phone) blurred(event); }}>
      {lead}
      <span lang={chosen?.lang} className={chosen ? 'ed-dropdown-value' : 'ed-dropdown-value ed-dropdown-placeholder'} style={chosen?.style}>{chosen ? chosen.short ?? chosen.label : placeholder}{chosen?.badge && <span className="ed-dropdown-badge"> {chosen.badge}</span>}</span>
      {locked ? <Icon name="lock" size={14} className="ed-dropdown-lock" label={t('dropdownLocked')} />
        : <svg className="ed-dropdown-chevron" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </button>
    {open && createPortal(phone ? sheet : popover, root)}
  </>;
}
