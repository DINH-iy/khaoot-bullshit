import type { IconName } from '../../presentation/icons.js';
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './menus.css';
import { popoverOrigin } from '../../ui/motion.js';
import { Icon } from './icons.js';

/**
 * One item: `icon` before it, `shortcut` (as the Help panel writes it, "Ctrl + Shift + L") after it; `problems`: how
 * many problems are behind it (a red count, and a red dot on the menu's button); `separated`: a line above it.
 */
/** `submenu`: its items open beside it (hover, click or →; ← or Escape closes them); `onSelect` is not used then. */
export interface MenuAction { label: string; onSelect: () => void; submenu?: MenuAction[]; danger?: boolean; disabled?: boolean; icon?: IconName; shortcut?: string; problems?: number; separated?: boolean }

/**
 * The list of a menu: its items, focus on the first one when it opens, arrow keys to move through them.
 * `onPick` runs before the chosen item's action (to close the menu); `onEscape` when Escape is pressed.
 */
function MenuList({ id, label, actions, intro, className = '', style, onPick, onEscape, listRef, nested = false }: { nested?: boolean; id?: string; label: string; actions: MenuAction[]; intro?: ReactNode | undefined; className?: string; style?: CSSProperties; onPick: () => void; onEscape: () => void; listRef?: React.RefObject<HTMLDivElement | null> }) {
  const own = useRef<HTMLDivElement>(null); const list = listRef ?? own;
  // The open submenu: which item, and where its list goes (beside the item).
  const [sub, setSub] = useState<{ index: number; at: { x: number; y: number; left: number } }>();
  useEffect(() => { list.current?.querySelector<HTMLElement>('[role=menuitem]:not(:disabled)')?.focus(); }, [list]);
  const openSub = (index: number, item: HTMLElement) => { const box = item.getBoundingClientRect(); setSub({ index, at: { x: box.right + 4, y: box.top - 6, left: box.left - 4 } }); };
  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.stopPropagation(); onEscape(); return; }
    const index = Number((document.activeElement as HTMLElement | null)?.dataset['index']);
    if (event.key === 'ArrowRight' && actions[index]?.submenu) { event.preventDefault(); openSub(index, document.activeElement as HTMLElement); return; }
    if (event.key === 'ArrowLeft' && nested) { event.preventDefault(); event.stopPropagation(); onEscape(); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...list.current!.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  };
  const withIcons = actions.some(action => action.icon);
  const open = sub && actions[sub.index]?.submenu;
  return <><div ref={list} id={id} className={`action-menu-list${withIcons ? ' with-icons' : ''}${className ? ` ${className}` : ''}`} style={style} role="menu" aria-label={label} onKeyDown={onKey}>
    {intro && <p className="action-menu-intro">{intro}</p>}
    {actions.map((action, index) => [
      action.separated && <hr key={`${action.label}-line`} className="action-menu-separator" role="separator" />,
      <button key={action.label} type="button" role="menuitem" disabled={action.disabled} className={action.danger ? 'danger-item' : undefined} data-index={index}
        aria-haspopup={action.submenu ? 'menu' : undefined} aria-expanded={action.submenu ? sub?.index === index : undefined}
        aria-keyshortcuts={action.shortcut ? action.shortcut.replace(/ \+ /g, '+').replace('⌘', 'Meta') : undefined}
        onPointerEnter={event => { if (event.pointerType !== 'mouse') return; if (action.submenu) openSub(index, event.currentTarget); else setSub(undefined); }}
        onClick={event => { if (action.submenu) { openSub(index, event.currentTarget); return; } onPick(); action.onSelect(); }}>
        {withIcons && <span className="action-menu-icon">{action.icon && <Icon name={action.icon} size={18} />}</span>}
        <span className="action-menu-label">{action.label}</span>
        {(action.problems ?? 0) > 0 && <span className="action-menu-problems">{action.problems}<span className="visually-hidden"> {action.problems === 1 ? 'problem' : 'problems'}</span></span>}
        {action.shortcut && <kbd className="action-menu-keys">{action.shortcut.replace(/ \+ /g, '+')}</kbd>}
        {action.submenu && <span className="action-menu-more" aria-hidden="true"><Icon name="chevron-right" size={14} /></span>}
      </button>])}
  </div>
  {open && sub && <SubMenu key={sub.index} label={actions[sub.index]!.label} actions={open} at={sub.at} onPick={onPick}
    onClose={() => { const item = list.current?.querySelector<HTMLElement>(`[data-index="${sub.index}"]`); setSub(undefined); item?.focus(); }} />}
  </>;
}

/** A submenu beside its item (or before it, when the window ends), kept inside the window; a sheet on phones. */
function SubMenu({ label, actions, at, onPick, onClose }: { label: string; actions: MenuAction[]; at: { x: number; y: number; left: number }; onPick: () => void; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null); const [spot, setSpot] = useState({ x: at.x, y: at.y });
  useLayoutEffect(() => {
    const menu = list.current; if (!menu) return;
    const x = at.x + menu.offsetWidth + 8 > window.innerWidth ? Math.max(8, at.left - menu.offsetWidth) : at.x;
    setSpot({ x, y: Math.max(8, Math.min(at.y, window.innerHeight - menu.offsetHeight - 8)) });
  }, [at]);
  return <MenuList nested listRef={list} label={label} actions={actions} className="context-menu action-submenu ui-pop-in"
    style={{ '--menu-x': `${spot.x}px`, '--menu-y': `${spot.y}px` } as CSSProperties} onPick={onPick} onEscape={onClose} />;
}

/**
 * A ☰ button that opens a short menu of actions (a scene's Start here, Duplicate,
 * Save as prefab, Delete…), so they sit in the panel's header instead of a row of
 * buttons. Escape or a click outside closes it; arrow keys move through the items.
 * With `text` the button is labelled ("Play & publish" and a caret that turns when open), with `icon` too; `align`
 * says which edge of the button the list lines up with (the end by default); `up` opens the list above the button.
 */
export function ActionMenu({ label, actions, text, icon, intro, align = 'end', up = false, dots = false }: { label: string; actions: MenuAction[]; text?: string; icon?: IconName; intro?: ReactNode | undefined; align?: 'start' | 'end'; up?: boolean; dots?: boolean }) {
  const [open, setOpen] = useState(false); const id = useId();
  const box = useRef<HTMLDivElement>(null); const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [open]);
  // The list grows out of the button's corner (an up-menu grows upwards): the shared pop-in with this origin.
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = list.current; if (!open || !element || !button.current) return;
    element.style.transformOrigin = popoverOrigin(button.current.getBoundingClientRect(), element.getBoundingClientRect());
    element.style.setProperty('--pop-direction', up ? '1' : '-1');
  }, [open, up]);
  const problems = actions.reduce((sum, action) => sum + (action.problems ?? 0), 0);
  return <div ref={box} className={`action-menu${text ? ' has-text' : ''}${align === 'start' ? ' align-start' : ''}${up ? ' opens-up' : ''}`} onKeyDown={event => { if (open && event.key === 'Escape') { event.stopPropagation(); setOpen(false); button.current?.focus(); } }}>
    {/* With `text`, a labelled button ("Play & publish" and its caret); without, the ☰ icon. */}
    <button ref={button} type="button" className={text ? `action-menu-text${icon ? ' with-icon' : ''}` : 'small-button icon-only'} aria-label={text || (problems ? `${label} (${problems} ${problems === 1 ? 'problem' : 'problems'})` : label)} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
      {text ? <>{icon && <Icon name={icon} size={18} />}<span className="action-menu-button-label">{text}</span><span className={`action-menu-caret ui-turn${open ? ' turned' : ''}`} aria-hidden="true"><Icon name="chevron-down" size={14} /></span></> : <Icon name={dots ? 'ellipsis' : 'menu'} size={dots ? 16 : 18} />}{problems > 0 && <span className="action-menu-alert" aria-hidden="true">!</span>}</button>
    {open && <MenuList listRef={list} id={id} label={label} actions={actions} intro={intro} className="ui-pop-in" onPick={() => setOpen(false)} onEscape={() => { setOpen(false); button.current?.focus(); }} />}
  </div>;
}

/**
 * A menu at a point on the screen (`at`, in client pixels): a right-click menu. It is kept inside the window,
 * and closes on a click outside it, on Escape (focus goes back to `returnFocus`), when focus leaves it, or when
 * the window scrolls, zooms or resizes. On phones it opens as a sheet at the bottom, like the other menus.
 */
export function ContextMenu({ label, actions, at, onClose, returnFocus }: { label: string; actions: MenuAction[]; at: { x: number; y: number }; onClose: () => void; returnFocus?: HTMLElement | null }) {
  const list = useRef<HTMLDivElement>(null); const [spot, setSpot] = useState(at);
  useLayoutEffect(() => {
    const menu = list.current; if (!menu) return;
    const x = Math.max(8, Math.min(at.x, window.innerWidth - menu.offsetWidth - 8)); const y = Math.max(8, Math.min(at.y, window.innerHeight - menu.offsetHeight - 8));
    setSpot({ x, y });
    // It grows out of the clicked point, which may sit inside the menu when it was moved to stay on screen.
    menu.style.transformOrigin = `${Math.round(Math.min(menu.offsetWidth, Math.max(0, at.x - x)))}px ${Math.round(Math.min(menu.offsetHeight, Math.max(0, at.y - y)))}px`;
    menu.style.setProperty('--pop-direction', at.y - y > menu.offsetHeight / 2 ? '1' : '-1');
  }, [at]);
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (event: Event) => { if (!anchor.current?.contains(event.target as Node)) onClose(); };
    document.addEventListener('pointerdown', outside, true); window.addEventListener('wheel', outside, true);
    window.addEventListener('resize', onClose); window.addEventListener('blur', onClose);
    return () => { document.removeEventListener('pointerdown', outside, true); window.removeEventListener('wheel', outside, true); window.removeEventListener('resize', onClose); window.removeEventListener('blur', onClose); };
  }, [onClose]);
  // Drawn on its own layer on the page (owner, 16 Dec 2026): inside a dialog (the mixer's clip menu) the dialog's pop-in
  // made the menu and its submenu measure from the dialog instead of the window, and the editor's menu styles did not reach it.
  return createPortal(<div ref={anchor} className="context-menu-anchor menu-layer" onBlur={event => { if (event.relatedTarget && !anchor.current?.contains(event.relatedTarget as Node)) onClose(); }}
    onContextMenu={event => { event.preventDefault(); event.stopPropagation(); }}>
    <MenuList listRef={list} label={label} actions={actions} className="context-menu ui-pop-in" style={{ '--menu-x': `${spot.x}px`, '--menu-y': `${spot.y}px` } as CSSProperties}
      onPick={onClose} onEscape={() => { onClose(); returnFocus?.focus(); }} />
  </div>, document.body);
}
