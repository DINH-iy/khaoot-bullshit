import { useEffect, useSyncExternalStore } from 'react';
import { placeholderRanges, type PlaceholderField } from '@party/contracts';
import { prefersReducedMotion } from '../../../ui/motion.js';
import { startNewStep } from '../../shell/history-step.js';
import type { GameScene } from './game.js';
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
  /** The placeholder tapped in the text: the menu opens on its row, and another choice replaces it. */
  edit?: string | undefined;
  tab?: FillTab | undefined;
}

let open: FillTarget | null = null;
const listeners = new Set<() => void>();
export const fillTarget = () => open;
export function setFillTarget(next: FillTarget | null) { if (next === open) return; open = next; for (const listener of listeners) listener(); }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useFillTarget = () => useSyncExternalStore(subscribe, fillTarget, () => null);

/** The game's own lists, teams and scenes, and the way to the lists (Game settings on Fields; none in the Simple editor). Kept in step by the editor. */
interface FillGame { fields: readonly PlaceholderField[]; teams: readonly string[]; scenes: readonly GameScene[]; openLists: (() => void) | null }
const NO_GAME: FillGame = { fields: [], teams: [], scenes: [], openLists: null };
let game = NO_GAME;
export const fillGame = () => game;
export function useFillGame(next: FillGame) {
  useEffect(() => { game = next; });
  useEffect(() => () => { game = NO_GAME; setFillTarget(null); }, []);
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

/** The chips a canvas text draws, and which one stands at a place in the text. */
const names = () => game.fields.map(entry => entry.name);
const chips = (field: TextField) => field.parentElement?.querySelectorAll<HTMLElement>(':scope > .canvas-text-reading .placeholder-token') ?? [];
export const chipAt = (field: TextField, start: number): HTMLElement | undefined => chips(field)[placeholderRanges(field.value, names()).findIndex(range => range.start === start)];

/** Opens the menu on the placeholder that was tapped: on its chip, or (a field without chips) with the cursor between its braces. */
export function openChip(field: TextField, x: number, y: number) {
  const at = field.selectionStart; if (at === null || at !== field.selectionEnd || field.disabled || field.readOnly) return;
  const drawn = [...chips(field)]; const ranges = placeholderRanges(field.value, names());
  const range = drawn.length === ranges.length && drawn.length ? ranges[drawn.findIndex(chip => [...chip.getClientRects()].some(box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom))]
    : ranges.find(({ start, end }) => start < at && at < end);
  if (range) setFillTarget({ field, ...range, typed: null, edit: field.value.slice(range.start, range.end) });
}

/** *New list*: Game settings opens on Fields, and closing it comes back to the text, with the menu on the lists. */
let away: FillTarget | null = null;
export function openLists(target: FillTarget) { away = { ...target, by: undefined, edit: undefined, tab: 'lists' }; setFillTarget(null); game.openLists?.(); }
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
  if (token === target.edit) { field.focus(); field.setSelectionRange(end, end); setFillTarget(null); return; }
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
  const chip = chipAt(field, start);
  if (!chip) return;
  // Letters in a line cannot scale; as a block of its own they can, only while it moves.
  chip.style.display = 'inline-block';
  const move = chip.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.3, 1.7, .5, 1)' });
  move.onfinish = move.oncancel = () => { chip.style.display = ''; };
}
