import { holdsUnsaved, popupOutside, POPUP } from './outside-press.js';

type Press = Pick<PointerEvent, 'target' | 'clientX' | 'clientY'> & Pick<Event, 'stopImmediatePropagation'>;
type Click = Press & Pick<MouseEvent, 'detail' | 'preventDefault'>;
type Key = Pick<KeyboardEvent, 'target' | 'key' | 'defaultPrevented' | 'preventDefault' | 'stopImmediatePropagation'>;

/** The question's own dialog, and the feedback form's *Point at something*, which needs every press itself. */
export const ASK_CLASS = 'unsaved-ask';
const PICKING = '.feedback-picker-bar';
/** An Escape here belongs to the open list or menu, not to the popup it is in. */
const OWN_ESCAPE = '[aria-expanded="true"], [role="listbox"], [role="menu"], .color-pop';

const element = (target: EventTarget | null) => target && 'matches' in target ? target as Element : null;
const isNative = (popup: Element) => popup.matches('dialog');

/** Closes a popup the way it closes itself: a browser dialog through its `cancel`, others with their `data-popup-close` button. */
export function closePopup(popup: Element): void {
  if (isNative(popup)) { if (popup.dispatchEvent(new Event('cancel', { cancelable: true }))) (popup as HTMLDialogElement).close(); return; }
  popup.querySelector<HTMLElement>('[data-popup-close]')?.click();
}

/**
 * One rule for every popup: a press outside closes it and does nothing else. With unsaved work in it, that press and
 * Escape call `ask` first. A press that starts in the popup and ends outside (selecting text) closes nothing.
 */
export function popupGuard(page: Pick<Document, 'querySelector' | 'querySelectorAll'>, ask: (popup: Element) => void) {
  // The press going on: the popup it started outside of, or null when it started anywhere else.
  let press: { outside: Element | null } | null = null;
  let leaving = false;
  const stop = (event: Click | Key) => { event.preventDefault(); event.stopImmediatePropagation(); };
  const outsideOf = (event: Press) => { const target = element(event.target); return target && popupOutside(target, { x: event.clientX, y: event.clientY }); };
  const paused = () => leaving || page.querySelector(PICKING) !== null;

  return {
    pointerdown(event: Press) {
      if (paused()) { press = null; return; }
      const popup = outsideOf(event); press = { outside: popup };
      // The click decides; a popup's own handler may only answer the press when nothing is lost and it closes itself.
      if (popup && (isNative(popup) || holdsUnsaved(popup))) event.stopImmediatePropagation();
    },
    pointercancel() { press = null; },
    click(event: Click) {
      if (paused()) return;
      // A click from the keyboard or from code has no press before it.
      const started = event.detail === 0 ? null : press; press = null;
      const popup = outsideOf(event);
      if (started && started.outside !== popup) { stop(event); return; }
      if (!popup) return;
      if (holdsUnsaved(popup)) { stop(event); ask(popup); return; }
      // Our own scrims and layers close their popup themselves.
      if (isNative(popup) || element(event.target)?.matches('[data-popup-backdrop]')) { stop(event); closePopup(popup); }
    },
    keydown(event: Key) {
      const target = element(event.target); const open = page.querySelector(`.${ASK_CLASS}`);
      // While it asks, no key reaches the popup or the app's shortcuts; the question's own buttons still work.
      if (open) { event.stopImmediatePropagation(); if (event.key === 'Escape') { event.preventDefault(); closePopup(open); } return; }
      if (event.key !== 'Escape' || event.defaultPrevented || paused() || target?.closest(OWN_ESCAPE)) return;
      const popup = target?.closest(POPUP) ?? [...page.querySelectorAll(POPUP)].at(-1);
      if (popup && holdsUnsaved(popup)) { stop(event); ask(popup); }
    },
    /** The browser's own request to close a dialog (Back on a phone). A file field sends a `cancel` too: not ours. */
    cancel(event: Pick<Event, 'target' | 'preventDefault' | 'stopImmediatePropagation' | 'isTrusted'>) {
      const popup = element(event.target);
      if (!event.isTrusted || paused() || !popup || !isNative(popup) || popup.matches(`.${ASK_CLASS}`) || !holdsUnsaved(popup)) return;
      event.preventDefault(); event.stopImmediatePropagation(); ask(popup);
    },
    /** Closes without asking: *Don't save* was chosen. */
    leave(popup: Element) { leaving = true; try { closePopup(popup); } finally { leaving = false; } },
  };
}
