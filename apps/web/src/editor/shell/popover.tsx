import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { popoverOrigin, sheetCloses } from '../../ui/motion.js';
import '../../ui/motion.css';

/**
 * A panel under the bar button that opened it (the p. menu, Problems, Rehearse, Publish, who is editing). It grows
 * from that button's corner, stays inside the window, and closes on Escape (focus back to the button), a click
 * outside or when focus leaves. With `menu` its items are a menu: focus starts on the first one and the arrow keys
 * move through them.
 */
export function Popover({ label, menu = false, align = 'end', shift = 0, width, className = '', onClose, children }: {
  label: string; menu?: boolean; align?: 'start' | 'end'; shift?: number; width: number; className?: string; onClose: () => void; children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    const box = panel.current; const trigger = box?.parentElement?.querySelector<HTMLElement>(':scope > button, :scope > a'); if (!box) return;
    // Nudged back inside the window when the button sits near an edge.
    const rect = box.getBoundingClientRect(); const over = Math.max(0, rect.right - (innerWidth - 8)) || Math.min(0, rect.left - 8);
    const placed = { left: rect.left - over, top: rect.top, width: rect.width, height: rect.height };
    setStyle({ ...(over ? { translate: `${-over}px 0` } : {}), ...(trigger ? { transformOrigin: popoverOrigin(trigger.getBoundingClientRect(), placed) } : {}) });
    if (menu) box.querySelector<HTMLElement>('[role^=menuitem]:not(:disabled)')?.focus(); else box.focus();
  }, [menu]);
  useEffect(() => {
    const outside = (event: Event) => { if (!panel.current?.parentElement?.contains(event.target as Node)) onClose(); };
    // Escape also when focus was lost (a button inside went grey after its press).
    const escape = (event: KeyboardEvent) => { if (event.key !== 'Escape' || event.defaultPrevented) return; event.preventDefault(); onClose(); panel.current?.parentElement?.querySelector<HTMLElement>(':scope > button')?.focus(); };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', escape); };
  }, [onClose]);
  const keys = (event: React.KeyboardEvent) => {
    if (!menu || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    event.preventDefault();
    const items = [...panel.current!.querySelectorAll<HTMLElement>('[role^=menuitem]:not(:disabled)')];
    items[(items.indexOf(document.activeElement as HTMLElement) + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  };
  return <div ref={panel} className={`bar-popover ui-pop-in ${align}${className ? ` ${className}` : ''}`} role={menu ? 'menu' : 'dialog'} aria-label={label} tabIndex={-1}
    style={{ '--popover-width': `${width}px`, '--popover-shift': `${shift}px`, ...style } as CSSProperties} onKeyDown={keys}>{children}</div>;
}

/**
 * A sheet that rises from the bottom of a phone (the game menu, Play & publish): grabber, then the content. The
 * scrim, Escape, or dragging it down past a third closes it; Tab stays inside and focus returns to its opener.
 */
export function Sheet({ label, className = '', onClose, children }: { label: string; className?: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null); const [drag, setDrag] = useState(0); const start = useRef<{ y: number; at: number } | null>(null);
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus();
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); onClose(); return; }
      if (event.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled)')]; const first = items[0]; const last = items.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', keys);
    return () => { window.removeEventListener('keydown', keys); opener?.focus(); };
  }, [onClose]);
  const grab = {
    onPointerDown: (event: PointerEvent) => { if (event.button !== 0) return; start.current = { y: event.clientY, at: performance.now() }; event.currentTarget.setPointerCapture(event.pointerId); },
    onPointerMove: (event: PointerEvent) => { if (start.current) setDrag(Math.max(0, event.clientY - start.current.y)); },
    onPointerUp: (event: PointerEvent) => {
      const from = start.current; start.current = null; if (!from) return; const moved = Math.max(0, event.clientY - from.y);
      if (sheetCloses(moved, panel.current?.offsetHeight ?? 1, moved / Math.max(1, performance.now() - from.at))) onClose(); else setDrag(0);
    },
    onPointerCancel: () => { start.current = null; setDrag(0); },
  };
  return createPortal(<div className="bar-sheet-scrim" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={panel} className={`bar-sheet${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
      style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}>
      <span className="bar-sheet-grabber" aria-hidden="true" {...grab} />
      {children}
    </div>
  </div>, document.body);
}
