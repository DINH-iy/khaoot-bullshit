import { useEffect, useSyncExternalStore } from 'react';
import { placeholderRanges, type PlaceholderField } from '@party/contracts';
import { prefersReducedMotion } from '../../../ui/motion.js';
import { startNewStep } from '../../shell/history-step.js';
import type { FillTab } from './rows.js';

/** Where the menu *Filled in by the room* is open, for whatever opens it (typing `{`, the { } button, a right-click). */
export type TextField = HTMLTextAreaElement | HTMLInputElement;
export interface FillTarget {
  field: TextField;
  /** What the choice replaces: the `{` and the letters after it, the selected words, or nothing (the cursor). */
  start: number; end: number;
  /** The letters after `{`; null when it was not opened by typing. */
  typed: string | null;
  /** The button that opened it: the menu then stands at the button. */
  by?: HTMLElement | undefined;
  tab?: FillTab | undefined;
}

let open: FillTarget | null = null;
const listeners = new Set<() => void>();
export const fillTarget = () => open;
export function setFillTarget(next: FillTarget | null) { if (next === open) return; open = next; for (const listener of listeners) listener(); }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useFillTarget = () => useSyncExternalStore(subscribe, fillTarget, () => null);

/** The game's own lists, and the way to them (Game settings on Fields; none in the Simple editor). Kept in step by the editor. */
let game: { fields: readonly PlaceholderField[]; openLists: (() => void) | null } = { fields: [], openLists: null };
export const fillGame = () => game;
export function useFillGame(fields: readonly PlaceholderField[], openLists: (() => void) | null) {
  useEffect(() => { game = { fields, openLists }; });
  useEffect(() => () => { game = { fields: [], openLists: null }; setFillTarget(null); }, []);
}

/** A field whose text the room fills in (marked `data-placeholders`): scene texts, answers, wheel entries, intros, notes. */
export const takesPlaceholders = (target: EventTarget | null): target is TextField =>
  (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) && target.matches('[data-placeholders]');

/** Opens the menu for a text, at its cursor (the end when it was never in it) or over its selected words. */
export function openFillMenu(field: TextField | null, by?: HTMLElement) {
  if (!field?.isConnected || field.disabled || field.readOnly) return;
  field.focus();
  const start = field.selectionStart ?? field.value.length;
  setFillTarget({ field, start, end: field.selectionEnd ?? start, typed: null, by });
}

/** *New list*: Game settings opens on Fields, and closing it comes back to the text, with the menu on the lists. */
let away: FillTarget | null = null;
export function openLists(target: FillTarget) { away = { ...target, by: undefined, tab: 'lists' }; setFillTarget(null); game.openLists?.(); }
export function backToText() {
  const target = away; away = null; if (!target) return;
  requestAnimationFrame(() => {
    if (!target.field.isConnected || target.end > target.field.value.length) return;
    target.field.focus(); target.field.setSelectionRange(target.end, target.end); setFillTarget(target);
  });
}

/** Whether a placeholder still fits in the text (each text has a longest length the server accepts). */
export const fits = ({ field, start, end }: FillTarget, token: string) => field.maxLength < 0 || field.value.length - (end - start) + token.length <= field.maxLength;

/** Puts a placeholder in the text as if typed, so the field saves it: one step to undo, in the text and in the editor. */
export function putIn(target: FillTarget, token: string) {
  const { field, start, end } = target;
  if (!field.isConnected || field.disabled || field.readOnly) { setFillTarget(null); return; }
  field.focus(); field.setSelectionRange(start, end);
  startNewStep();
  // The browser's own typing keeps Ctrl+Z in the text working; setRangeText would clear it.
  if (!document.execCommand('insertText', false, token)) { field.setRangeText(token, start, end, 'end'); field.dispatchEvent(new Event('input', { bubbles: true })); }
  startNewStep();
  setFillTarget(null);
  requestAnimationFrame(() => popChip(field, start));
}

/** What was just put in pops in once in its chip (canvas texts draw one). */
function popChip(field: TextField, start: number) {
  if (prefersReducedMotion()) return;
  const chips = field.parentElement?.querySelectorAll<HTMLElement>('.canvas-text-reading .placeholder-token');
  const chip = chips?.[placeholderRanges(field.value, game.fields.map(entry => entry.name)).findIndex(range => range.start === start)];
  if (!chip) return;
  // Letters in a line cannot scale; as a block of its own they can, only while it moves.
  chip.style.display = 'inline-block';
  const move = chip.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.3, 1.7, .5, 1)' });
  move.onfinish = move.oncancel = () => { chip.style.display = ''; };
}
