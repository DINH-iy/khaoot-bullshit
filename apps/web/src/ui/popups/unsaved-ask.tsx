import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../button.js';
import { ASK_CLASS, popupGuard } from './popup-guard.js';
import './popups.css';

/** Mounted once, in main.tsx: closes the popup on top when pressed outside, and asks first when that would lose work. */
export function PopupGuard() {
  const [asking, setAsking] = useState<Element | null>(null);
  const [guard] = useState(() => popupGuard(document, setAsking));
  useEffect(() => {
    // On window and before the page's own handlers, so a press outside a popup never reaches the app behind it.
    const options = { capture: true } as const;
    window.addEventListener('pointerdown', guard.pointerdown, options); window.addEventListener('pointercancel', guard.pointercancel, options);
    window.addEventListener('click', guard.click, options); window.addEventListener('keydown', guard.keydown, options); window.addEventListener('cancel', guard.cancel, options);
    return () => {
      window.removeEventListener('pointerdown', guard.pointerdown, options); window.removeEventListener('pointercancel', guard.pointercancel, options);
      window.removeEventListener('click', guard.click, options); window.removeEventListener('keydown', guard.keydown, options); window.removeEventListener('cancel', guard.cancel, options);
    };
  }, [guard]);
  // The question is gone before the popup saves or closes, so focus and a form's own messages land there.
  const close = () => flushSync(() => setAsking(null));
  if (!asking) return null;
  return <UnsavedAsk canSave={saveOf(asking) !== null}
    onKeep={() => setAsking(null)} onSave={() => { const button = saveOf(asking); close(); button?.click(); }} onLeave={() => { close(); guard.leave(asking); }} />;
}

const saveOf = (popup: Element) => popup.querySelector<HTMLElement>('[data-popup-save]:not(:disabled)');

/** *Save your changes?* over the popup: keep editing, leave without saving, or save with the popup's own button. */
function UnsavedAsk({ canSave, onKeep, onSave, onLeave }: { canSave: boolean; onSave: () => void; onKeep: () => void; onLeave: () => void }) {
  const t = useTexts('ui-components'); const id = useId(); const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  return <dialog ref={dialog} className={`${ASK_CLASS} ui-dialog`} role="alertdialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`}
    onCancel={event => { event.preventDefault(); onKeep(); }}>
    <div className="ui-dialog-head"><div className="ui-dialog-titles"><h2 id={`${id}-title`}>{t(canSave ? 'unsavedTitle' : 'unsavedTitleNoSave')}</h2><p id={`${id}-text`}>{t('unsavedText')}</p></div></div>
    <div className="ui-dialog-foot">
      <Button kind="ghost" label={t('unsavedKeep')} onClick={onKeep} />
      <Button kind={canSave ? 'secondary' : 'danger'} label={t('unsavedLeave')} onClick={onLeave} />
      {canSave && <Button label={t('unsavedSave')} onClick={onSave} />}
    </div>
  </dialog>;
}
