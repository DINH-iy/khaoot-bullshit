import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { FEEDBACK_UI } from './describe-element.js';
import { onOpenFeedback } from './open-feedback.js';
import { Icon } from '../presentation/icons.js';
import { translate } from '../i18n/texts.js';
import './feedback.css';

// The form loads only when someone opens it, so phones do not download it up front.
const FeedbackPanel = lazy(() => import('./feedback-panel.js').then(module => ({ default: module.FeedbackPanel })));

/**
 * The Feedback button at the bottom left of every screen of the test version (boards FbButton, FbPhoneButton):
 * a dark pill on a laptop, a round icon on a phone. Pages with the owner bar, the editor, the shared screen and
 * phones in a room hide it (feedback.css) and open the form from their bar or menu instead.
 */
export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  // Pressing Feedback again after a report was sent starts a fresh, empty form (a new panel);
  // while a report is still being written it stays as it is.
  const [round, setRound] = useState(0); const sent = useRef(false);
  const close = useCallback(() => { setOpen(false); sent.current = false; }, []);
  useEffect(() => onOpenFeedback(() => {
    if (sent.current) { sent.current = false; setRound(current => current + 1); }
    setOpen(true);
  }), []);
  // Inside a frame (the test bench's phones and host screen) the page around it has the tab already.
  if (typeof window !== 'undefined' && window.top !== window.self) return null;
  return <>
    {!open && <button type="button" className="feedback-tab" aria-label={translate('feedback-panel', 'button')} {...{ [FEEDBACK_UI]: '' }} onClick={() => setOpen(true)}>
      <Icon name="message-square" size={15} /><span>{translate('feedback-panel', 'button')}</span></button>}
    {open && <Suspense fallback={null}><FeedbackPanel key={round} onClose={close} onSent={value => { sent.current = value; }} /></Suspense>}
  </>;
}
