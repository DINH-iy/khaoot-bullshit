import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { ContextMenu, type MenuAction } from './action-menu.js';
import { Icon } from './icons.js';
import './placeholders.css';

/**
 * Placeholders ({player}, {team}, {dice}…) for scene texts: a { } button and a right-click menu that put one in the text
 * being written, at its cursor. The room fills them in when the scene opens (packages/contracts/src/placeholders.ts).
 */
const t = (key: TextKeyOf<'placeholders'>) => translate('placeholders', key);
const GROUPS: [TextKeyOf<'placeholders'>, [string, TextKeyOf<'placeholders'>][]][] = [
  ['people', [['{player}', 'player'], ['{player2}', 'player2'], ['{team}', 'team'], ['{team2}', 'team2'], ['{captain}', 'captain']]],
  ['scores', [['{leader}', 'leader'], ['{last}', 'last'], ['{place:2}', 'place'], ['{leaderTeam}', 'leaderTeam'], ['{lastTeam}', 'lastTeam'], ['{teamPlace:2}', 'teamPlace'], ['{winner}', 'winner'], ['{loser}', 'loser']]],
  ['room', [['{round}', 'round'], ['{roundName}', 'roundName'], ['{players}', 'players'], ['{me}', 'me'], ['{myTeam}', 'myTeam']]],
  ['chance', [['{dice}', 'dice'], ['{number:1-10}', 'number'], ['{pick:a|b|c}', 'pick']]],
  ['lists', [['{player:A}', 'playerA'], ['{everyone:A}', 'everyoneA'], ['{players | startsWith:A | list}', 'chainList'], ['{players | team:Red | pick:2 | list}', 'chainTeam'], ['{players | contains:an | count}', 'chainCount'], ['{players | points>=10 | list}', 'chainPoints'], ['{teams | place<=3 | list}', 'chainPlace'], ['{players | won:last}', 'chainWon'], ['{players | lost:Karaoke | list}', 'chainLost']]],
];

// The game's own fields (Game settings → Fields), kept in step by the editor (useGameFields).
let gameFields: readonly string[] = [];
/** Keeps the menu and suggestions in step with the game's own fields. */
export function useGameFields(names: readonly string[]) {
  const key = names.join('\n');
  useEffect(() => { gameFields = key ? key.split('\n') : []; }, [key]);
}
/** Every group with its entries (token and what it fills in), the game's fields first when it has any. */
function groups(): { label: string; entries: { token: string; label: string }[] }[] {
  const own = gameFields.length ? [{ label: t('gameFields'), entries: [
    ...gameFields.map(name => ({ token: `{${name}}`, label: translate('placeholders', 'field', { name }) })),
    { token: `{${gameFields[0]} | pick:2 | list}`, label: t('chainField') }] }] : [];
  return [...own, ...GROUPS.map(([group, entries]) => ({ label: t(group), entries: entries.map(([token, key]) => ({ token, label: t(key) })) }))];
}

/** A field whose text the room fills in (marked `data-placeholders`): scene texts, answers, wheel entries, intros, notes. */
const takesPlaceholders = (target: EventTarget | null): target is HTMLTextAreaElement | HTMLInputElement =>
  (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) && target.matches('[data-placeholders]');

// The text field the author wrote in last (canvas text, panel field): its cursor stays where it was when a menu takes focus.
let lastField: HTMLTextAreaElement | HTMLInputElement | null = null;
if (typeof document !== 'undefined') document.addEventListener('focusin', event => {
  const target = event.target;
  if (takesPlaceholders(target)) lastField = target;
});

/** Puts `token` in the given field (else the one written in last) at its cursor, as if typed, so the field saves it. */
export function insertPlaceholder(token: string, field: HTMLTextAreaElement | HTMLInputElement | null = lastField) {
  if (!field?.isConnected || field.disabled || field.readOnly) return false;
  field.focus();
  const start = field.selectionStart ?? field.value.length; const end = field.selectionEnd ?? start;
  field.setRangeText(token, start, end, 'end');
  field.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

/** The menu's items: one submenu per group, each item what it fills in, with the token on the right. */
export function placeholderActions(field?: HTMLTextAreaElement | HTMLInputElement | null): MenuAction[] {
  return groups().map(group => ({ label: group.label, onSelect: () => undefined,
    submenu: group.entries.map(entry => ({ label: entry.label, shortcut: entry.token, onSelect: () => { insertPlaceholder(entry.token, field ?? lastField); } })) }));
}

/** The { } button: opens the placeholders under it. */
export function PlaceholderButton({ className = '', field: target }: { className?: string; field?: () => HTMLTextAreaElement | HTMLInputElement | null }) {
  const [at, setAt] = useState<{ x: number; y: number }>(); const button = useRef<HTMLButtonElement>(null);
  // Remember the field before the button takes focus.
  const field = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  return <>
    <button ref={button} type="button" className={`placeholder-button ${className}`} aria-label={t('insert')} title={t('insertHint')} aria-haspopup="menu" aria-expanded={Boolean(at)}
      onPointerDown={() => { field.current = target?.() ?? lastField; }}
      onClick={() => { const box = button.current!.getBoundingClientRect(); setAt(at ? undefined : { x: box.left, y: box.bottom + 4 }); }}>
      <Icon name="braces" size={15} /></button>
    {at && <ContextMenu label={t('insert')} at={at} actions={placeholderActions(field.current ?? lastField)} onClose={() => setAt(undefined)} returnFocus={button.current} />}
  </>;
}

/** Where the cursor of a text field is on the screen (a hidden copy of the field measures the text before it). */
function caretPoint(field: HTMLTextAreaElement | HTMLInputElement) {
  const style = getComputedStyle(field); const mirror = document.createElement('div');
  for (const name of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'padding', 'border', 'boxSizing', 'textTransform', 'wordSpacing', 'textIndent'] as const) mirror.style[name] = style[name];
  Object.assign(mirror.style, { position: 'fixed', visibility: 'hidden', top: '0', left: '0', width: `${field.clientWidth}px`,
    whiteSpace: field instanceof HTMLTextAreaElement ? 'pre-wrap' : 'pre', overflowWrap: 'anywhere' });
  mirror.textContent = field.value.slice(0, field.selectionStart ?? 0);
  const caret = document.createElement('span'); caret.textContent = '​'; mirror.appendChild(caret);
  document.body.appendChild(mirror);
  const box = field.getBoundingClientRect(); const spot = caret.getBoundingClientRect();
  const point = { x: box.left + spot.left - field.scrollLeft, y: box.top + spot.bottom - field.scrollTop + 4 };
  mirror.remove();
  return { x: Math.min(point.x, box.right), y: Math.min(point.y, box.bottom + 4) };
}


/**
 * Typing `{` in a text of the editor suggests the placeholders that start with what follows (as in a code editor):
 * arrow keys choose, Enter or Tab puts it in, Escape (or typing on) closes it. One for the whole editor.
 */
export function PlaceholderSuggestions() {
  const [open, setOpen] = useState<{ field: HTMLTextAreaElement | HTMLInputElement; from: number; typed: string; at: { x: number; y: number }; index: number } | null>(null);
  const state = useRef(open); state.current = open;
  const matches = open ? groups().flatMap(group => group.entries).filter(entry => entry.token.slice(1).toLowerCase().startsWith(open.typed.toLowerCase())) : [];
  const shown = useRef(matches); shown.current = matches;
  const pick = (token: string) => {
    const current = state.current; if (!current) return;
    current.field.focus();
    current.field.setRangeText(token, current.from, current.field.selectionStart ?? current.from, 'end');
    current.field.dispatchEvent(new Event('input', { bubbles: true }));
    setOpen(null);
  };
  useEffect(() => {
    const typed = (event: Event) => {
      const field = event.target;
      if (!takesPlaceholders(field)) return;
      const before = field.value.slice(0, field.selectionStart ?? 0);
      const match = /\{([A-Za-z0-9]*)$/.exec(before);
      if (!match) { setOpen(null); return; }
      setOpen(previous => ({ field, from: match.index, typed: match[1]!, at: previous?.field === field ? previous.at : caretPoint(field), index: 0 }));
    };
    const keys = (event: KeyboardEvent) => {
      const current = state.current; const list = shown.current;
      if (!current || event.target !== current.field || !list.length) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setOpen({ ...current, index: (current.index + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length });
      } else if (event.key === 'Enter' || event.key === 'Tab') { event.preventDefault(); event.stopPropagation(); pick(list[current.index]!.token); }
      else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(null); }
    };
    const away = (event: Event) => { if (state.current && event.target !== state.current.field) setOpen(null); };
    document.addEventListener('input', typed, true); document.addEventListener('keydown', keys, true);
    document.addEventListener('focusin', away, true); window.addEventListener('scroll', () => setOpen(null), { capture: true, once: true });
    return () => { document.removeEventListener('input', typed, true); document.removeEventListener('keydown', keys, true); document.removeEventListener('focusin', away, true); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!open || !matches.length) return null;
  const index = Math.min(open.index, matches.length - 1);
  return createPortal(<div className="placeholder-suggest ui-pop-in" role="listbox" aria-label={t('insert')} style={{ left: open.at.x, top: open.at.y }}
    onPointerDown={event => event.preventDefault()}>
    {matches.map((entry, position) => <div key={entry.token} role="option" aria-selected={position === index} className="placeholder-suggest-item"
      onClick={() => pick(entry.token)}><code>{entry.token}</code><span>{entry.label}</span></div>)}
  </div>, open.field.closest('dialog[open], .editor') ?? document.body);
}
