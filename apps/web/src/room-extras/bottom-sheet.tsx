import { Icon } from '../presentation/icons.js';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { translate, useTexts } from '../i18n/texts.js';
import './sheet.css';

/**
 * One sheet for every menu on a phone (canvas page 51): full width from the bottom, ‹ back, the title and ×. Going deeper
 * slides to the left inside the same sheet, going back to the right (`page` and `motion`). Dragging the grabber down or tapping
 * outside closes it; Esc too (‹ goes back). At most about 92% of the screen; longer pages scroll. Colours, corners and fonts from the game's style.
 */
export function BottomSheet({ title, onClose, children, onBack, actions, leadingAction, roomy = false, headless = false, page, motion = null, className }: {
  title: string; onClose: () => void; children: ReactNode; onBack?: (() => void) | undefined; actions?: ReactNode; leadingAction?: ReactNode; roomy?: boolean;
  /** No title row (the menu's own head with your name stands there): the title and × stay for screen readers and the keyboard. */
  headless?: boolean;
  /** The page on show: a new page slides in from the right (`fwd`) or the left (`bck`). */
  page?: string | undefined; motion?: 'fwd' | 'bck' | null; className?: string | undefined;
}) {
  const t = useTexts('phone-sheet');
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; at: number; moved: number } | null>(null);
  // Focus moves into the sheet, to the page's title, each time a page opens.
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [title, page]);
  useEffect(() => {
    // Esc closes the sheet, as every dialog; ‹ is the way back to the page before.
    const escape = (event: KeyboardEvent) => { if (!event.defaultPrevented && event.key === 'Escape') { event.preventDefault(); onClose(); } };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);
  const release = (close: boolean) => {
    const sheet = panel.current; drag.current = null; if (!sheet) return;
    if (close) { onClose(); return; }
    sheet.style.transition = 'transform 220ms cubic-bezier(.2, .8, .2, 1)'; sheet.style.transform = '';
    setTimeout(() => { if (panel.current) panel.current.style.transition = ''; }, 240);
  };

  return <div className={roomy ? 'sheet-backdrop sheet-backdrop-roomy' : 'sheet-backdrop'} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={panel} className={`bottom-sheet${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      {/* The grabber: drag down to close (the × and Esc do the same for the keyboard and screen readers). */}
      <div className="sheet-grip" aria-hidden="true"
        onPointerDown={event => { if (!event.isPrimary || event.button !== 0) return; drag.current = { y: event.clientY, at: event.timeStamp, moved: 0 }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => {
          const start = drag.current; if (!start || !panel.current) return;
          start.moved = Math.max(0, event.clientY - start.y); panel.current.style.transform = start.moved ? `translateY(${start.moved}px)` : '';
        }}
        onPointerUp={event => { const start = drag.current; if (!start) return; const speed = start.moved / Math.max(1, event.timeStamp - start.at); release(start.moved > 90 || (start.moved > 24 && speed > .5)); }}
        onPointerCancel={() => release(false)}><span /></div>
      <div className={headless ? 'sheet-head sheet-head-hidden' : 'sheet-head'}>
        {onBack && <button type="button" className="sheet-round sheet-back" onClick={onBack} aria-label={translate('room-extras', 'back')}><Icon name="chevron-left" size={20} /></button>}
        {leadingAction}
        <h2 id={titleId} ref={heading} tabIndex={-1}>{title}</h2>
        {actions}
        <button type="button" className="sheet-round sheet-close" onClick={onClose} aria-label={t('close')}><Icon name="x" size={20} /></button>
      </div>
      <div className="sheet-body">{page === undefined ? children : <div key={page} className={`sheet-page${motion ? ` is-${motion}` : ''}`}>{children}</div>}</div>
    </div>
  </div>;
}
