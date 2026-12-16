import { createContext, useContext, useRef, useState, type KeyboardEvent } from 'react';
import type { TextKey } from '@party/contracts';
import { useLook } from './look.js';

/**
 * Every text the game shows can be typed over where it shows (owner, 16 Dec 2026): on the editor's canvas a game text
 * (Look & feel › Texts) is typed in place and saved as the game's own words; in the room it is plain text. The editor
 * provides the setter; without it (the room, a read-only editor) nothing can be typed.
 */
export const LookTextEdit = createContext<((key: TextKey, value: string | undefined) => void) | null>(null);

/** A game text: its words, or a field to type them in on the editor's canvas. `values` fill its placeholders. */
export function LookText({ k, values }: { k: TextKey; values?: Record<string, string | number> }) {
  const look = useLook(); const edit = useContext(LookTextEdit);
  const shown = look.text(k, values);
  if (!edit) return <>{shown}</>;
  return <TypedText shown={shown} raw={look.text(k)} save={value => edit(k, value)} />;
}

/** A text typed in place: it shows filled in, and its placeholders ({points}) while it is being typed. */
function TypedText({ shown, raw, save }: { shown: string; raw: string; save: (value: string | undefined) => void }) {
  const [typing, setTyping] = useState(false); const field = useRef<HTMLSpanElement>(null);
  const done = (keep: boolean) => {
    const element = field.current; if (!element) return;
    const value = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    setTyping(false);
    // An emptied text goes back to the standard one.
    if (keep && value !== raw) save(value || undefined);
    element.textContent = shown;
  };
  const keys = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key === 'Enter') { event.preventDefault(); field.current?.blur(); }
    if (event.key === 'Escape') { event.preventDefault(); done(false); field.current?.blur(); }
  };
  return <span ref={field} className="look-text-edit" contentEditable="plaintext-only" suppressContentEditableWarning role="textbox" aria-label={raw}
    spellCheck={false} data-typing={typing || undefined} onPointerDown={event => event.stopPropagation()} onKeyDown={keys}
    onFocus={() => { setTyping(true); if (field.current) field.current.textContent = raw; }} onBlur={() => done(true)}>{typing ? raw : shown}</span>;
}
