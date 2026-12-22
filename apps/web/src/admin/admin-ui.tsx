import { CountUp, useSlidingChoice } from '../ui/motion-hooks.js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { faceColour, initial } from '../ui/faces.js';
import { Icon } from '../presentation/icons.js';
import './admin-ui.css';

// Small parts the admin pages share (boards Adm_*): tabs and filters, letter faces, number tiles, a search field.

/** A row of tabs (`tabs`: one is selected) or filters (`filter`: one is pressed), 28 high on a soft track. */
export function AdminSeg<T extends string>({ options, value, onChange, label, mode = 'tabs' }: {
  options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void; label: string; mode?: 'tabs' | 'filter';
}) {
  const row = useRef<HTMLDivElement>(null);
  useSlidingChoice(row, value);
  return <div ref={row} className="aui-seg" role={mode === 'tabs' ? 'tablist' : 'group'} aria-label={label}>
    {options.map(option => <button key={option.value} type="button" className="ui-press" onClick={() => onChange(option.value)}
      {...(mode === 'tabs' ? { role: 'tab', 'aria-selected': option.value === value } : { 'aria-pressed': option.value === value })}>{option.label}</button>)}
  </div>;
}

/** A person's letter face in their own colour (the same name, the same colour everywhere). */
export function Face({ name, size = 26 }: { name: string; size?: number }) {
  return <span className="aui-face" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * .42), background: faceColour(name) }}>{initial(name)}</span>;
}

/** A number at a glance (board Adm_people's four tiles). */
export function Tile({ label, value }: { label: string; value: ReactNode }) {
  return <div className="aui-card aui-tile"><span className="aui-sub">{label}</span><span className="aui-tile-value">{typeof value === 'number' ? <CountUp value={value} format={count => count.toLocaleString()} /> : value}</span></div>;
}

/** The search field of a list: 32 high, a magnifier inside. */
export function SearchField({ value, onChange, placeholder, width }: { value: string; onChange: (value: string) => void; placeholder: string; width?: number }) {
  return <label className="aui-search" style={width ? { width } : undefined}><Icon name="search" size={14} />
    <input type="search" value={value} maxLength={40} placeholder={placeholder} aria-label={placeholder} onChange={event => onChange(event.target.value)} /></label>;
}

/** A tick box drawn like the boards' (16 × 16, the accent when ticked). */
export function Tick({ on }: { on: boolean }) {
  return <span className={`aui-tick${on ? ' on' : ''}`} aria-hidden="true">{on && <Icon name="check" size={11} />}</span>;
}

/** A ⋯ button with a short menu (a role's Rename / Delete): grows from the button's corner; Esc or a click outside closes it. */
export function MoreMenu({ label, items }: { label: string; items: readonly { label: string; danger?: boolean; disabled?: boolean; title?: string | undefined; run: () => void }[] }) {
  const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[role=menuitem]:not(:disabled)')?.focus();
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); box.current?.querySelector<HTMLElement>('button')?.focus(); return; }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault(); const all = [...box.current!.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)')];
      all[(all.indexOf(document.activeElement as HTMLElement) + (event.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', keys); };
  }, [open]);
  return <div ref={box} className="aui-more">
    <button type="button" className="aui-more-button ui-press" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="ellipsis" size={16} /></button>
    {open && <div className="aui-more-menu ui-pop-in" role="menu" aria-label={label}>{items.map(item =>
      <button key={item.label} type="button" role="menuitem" className={item.danger ? 'danger' : undefined} disabled={item.disabled} title={item.title}
        onClick={() => { setOpen(false); item.run(); }}>{item.label}</button>)}</div>}
  </div>;
}
