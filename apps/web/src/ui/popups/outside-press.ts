/** A popup: a modal dialog of the browser, one of our own over a scrim, or a panel over its layer (`data-popup`). */
export const POPUP = 'dialog:modal, [aria-modal="true"], [data-popup]';
/** Layers that lie right before their popup and close it when pressed. */
const LAYER = '.panel-outside, .game-settings-outside, .terr-q-outside, .qbe-shade';

export type Point = { x: number; y: number };

const inside = (popup: Element, { x, y }: Point) => {
  const box = popup.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
};

/**
 * The popup a press at `point` on `target` falls outside of: its backdrop, its scrim, the layer before it, or a part of
 * the popup marked `data-popup-backdrop` (one that fills the screen). Null for a press in a popup or in the app itself.
 * A popup that fills the screen has no outside, so what the game shows over everything (a break, the pool table) stays.
 */
export function popupOutside(target: Element, point: Point): Element | null {
  if (target.matches('[data-popup-backdrop]')) return target.closest(POPUP);
  const popup = target.matches('dialog:modal') ? target
    : target.matches(LAYER) ? target.nextElementSibling
      : target.matches('[aria-modal="true"]') ? null
        : [...target.children].find(child => child.matches('[aria-modal="true"]')) ?? null;
  return popup && !inside(popup, point) ? popup : null;
}

/**
 * Something in it would be lost by closing (`data-unsaved`). While a smaller part is open in a browser
 * dialog (`data-popup-step`, the colour picker) its `cancel` only shuts that part, so nothing is lost yet.
 */
export const holdsUnsaved = (popup: Element): boolean => (popup.matches('[data-unsaved]') || popup.querySelector('[data-unsaved]') !== null)
  && !(popup.matches('dialog') && popup.querySelector('[data-popup-step], .color-pop') !== null);
