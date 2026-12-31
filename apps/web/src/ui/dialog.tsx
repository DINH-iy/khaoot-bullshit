import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { Button, type ButtonKind } from './button.js';
import { openerOrigin, sheetCloses } from './motion.js';
import './components.css';
import './motion.css';

type Action = { label: string; onClick: () => void; kind?: ButtonKind; busy?: boolean; disabled?: boolean; kbd?: string };

/**
 * The dialog shell: title, optional sub and tabs, the body, and up to two actions. On desktop a centred card; on
 * phones (`surface="phone"`) a bottom sheet with a grabber and full-width buttons. Esc, ✕ and the scrim close it;
 * focus moves to the title on open and back to what opened it on close; Tab stays inside.
 */
export function Dialog({ title, sub, tabs, tab, onTab, children, primary, secondary, onClose, surface = 'desktop', width = 520, danger = false, icon, footNote, className, unsaved = false }: {
  /** Something typed or changed that only the primary action saves: a press outside and Escape ask first. */
  unsaved?: boolean | undefined;
  /** An extra class on the panel, for a dialog with its own layout (the mixer). */
  className?: string | undefined;
  /** A small drawing before the title (the boards' dialogs: the prefab's box, the course's flag…). */
  icon?: IconName | undefined;
  /** A short line at the start of the footer, before the buttons (board SceneMediaSave: “Uses 2.1 MB of your 1.7 GB left”). */
  footNote?: string | undefined;
  title: string; sub?: string; tabs?: readonly { value: string; label: string }[]; tab?: string; onTab?: (tab: string) => void; children: ReactNode;
  primary?: Action; secondary?: Action; onClose: () => void; surface?: 'desktop' | 'phone'; width?: number; danger?: boolean;
}) {
  const t = useTexts('ui-components');
  const titleId = useId(); const subId = useId();
  const panel = useRef<HTMLDivElement>(null); const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [origin, setOrigin] = useState<string>();
  // The dialog grows out of the button that opened it (or from the centre); focus goes back there on close.
  useLayoutEffect(() => {
    opener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    if (panel.current) setOrigin(openerOrigin(opener.current?.getBoundingClientRect() ?? null, panel.current.getBoundingClientRect()));
  }, []);
  useEffect(() => {
    heading.current?.focus();
    const back = opener.current;
    return () => { back?.focus(); };
  }, []);
  // Tab content crossfades with a small shift in the direction moved.
  const tabIndex = tabs?.findIndex(entry => entry.value === tab) ?? -1;
  const [lastTab, setLastTab] = useState(tabIndex); const [direction, setDirection] = useState(1);
  if (tabIndex !== lastTab) { setDirection(tabIndex > lastTab ? 1 : -1); setLastTab(tabIndex); }
  // A phone sheet follows the finger down from its top; let go past a third (or flick) and it closes.
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<{ y: number; at: number } | null>(null);
  const grab = {
    onPointerDown: (event: PointerEvent) => { if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return; dragStart.current = { y: event.clientY, at: performance.now() }; event.currentTarget.setPointerCapture(event.pointerId); },
    onPointerMove: (event: PointerEvent) => { if (dragStart.current) setDrag(Math.max(0, event.clientY - dragStart.current.y)); },
    onPointerUp: (event: PointerEvent) => {
      const start = dragStart.current; dragStart.current = null; if (!start) return;
      const moved = Math.max(0, event.clientY - start.y);
      if (sheetCloses(moved, panel.current?.offsetHeight ?? 1, moved / Math.max(1, performance.now() - start.at))) onClose(); else setDrag(0);
    },
    onPointerCancel: () => { dragStart.current = null; setDrag(0); },
  };
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      // Only the dialog on top answers Esc and keeps Tab inside (a library picker opened over the mixer).
      const scrims = document.querySelectorAll('.ui-scrim');
      if (panel.current && scrims.length > 1 && scrims[scrims.length - 1] !== panel.current.parentElement) return;
      if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); onClose(); return; }
      if (event.key !== 'Tab' || !panel.current) return;
      const focusable = [...panel.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])')];
      const first = focusable[0]; const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [onClose]);
  const phone = surface === 'phone';
  return createPortal(<div className={`ui-scrim${phone ? ' phone' : ''}`} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={panel} className={className ? `ui-dialog ${className}` : 'ui-dialog'} role="dialog" aria-modal="true" data-unsaved={unsaved || undefined} aria-labelledby={titleId} aria-describedby={sub ? subId : undefined}
      style={{ '--dialog-width': `${width}px`, ...(origin && !phone ? { transformOrigin: origin } : {}), ...(drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : {}) } as CSSProperties}>
      {phone && <span className="ui-grabber" aria-hidden="true" title={t('closeSheet')} {...grab} />}
      <div className="ui-dialog-head" {...(phone ? grab : {})}>
        {icon && <span className="ui-dialog-icon" aria-hidden="true"><Icon name={icon} size={18} /></span>}
        <div className="ui-dialog-titles"><h2 id={titleId} ref={heading} tabIndex={-1} className="ui-ell">{title}</h2>{sub && <p id={subId}>{sub}</p>}</div>
        <button type="button" className="ui-dialog-close ui-press" data-popup-close aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button>
      </div>
      {tabs && tabs.length > 0 && <div className="ui-dialog-tabs" role="tablist" aria-label={title}>
        {tabs.map(entry => <button key={entry.value} type="button" role="tab" className="ui-press ui-ell" title={entry.label} aria-selected={entry.value === tab}
          onClick={() => onTab?.(entry.value)}>{entry.label}</button>)}
      </div>}
      <div key={tabs?.length ? tab : undefined} className={tabs?.length ? 'ui-dialog-body ui-tab-in' : 'ui-dialog-body'} role={tabs?.length ? 'tabpanel' : undefined}
        style={{ '--tab-direction': direction } as CSSProperties}>{children}</div>
      {(primary || secondary) && <div className="ui-dialog-foot">
        {footNote && <small className="ui-dialog-foot-note">{footNote}</small>}
        {secondary && <Button kind={secondary.kind ?? 'secondary'} size={phone ? 'lg' : 'md'} full={phone} label={secondary.label} onClick={secondary.onClick}
          {...(secondary.busy === undefined ? {} : { busy: secondary.busy })} {...(secondary.disabled === undefined ? {} : { disabled: secondary.disabled })} />}
        {primary && <Button savesPopup={unsaved} kind={primary.kind ?? (danger ? 'danger' : 'primary')} solid={danger} size={phone ? 'lg' : 'md'} full={phone} label={primary.label} onClick={primary.onClick}
          {...(primary.busy === undefined ? {} : { busy: primary.busy })} {...(primary.disabled === undefined ? {} : { disabled: primary.disabled })}
          {...(phone || !primary.kbd ? {} : { kbd: primary.kbd })} />}
      </div>}
    </div>
  </div>, document.body);
}
