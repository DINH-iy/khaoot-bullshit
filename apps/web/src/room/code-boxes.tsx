import { forwardRef, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { cleanRoomCode, ROOM_CODE_LENGTH } from '@party/contracts';

/**
 * The room code as 3 + 3 boxes (KX7-Q2M). One real text field lies over the boxes, so typing, pasting,
 * autofill and screen readers work as with any field; the boxes only draw what it holds and which box you are in.
 * The field holds just the six characters (the dash is drawn), so a caret position is a box: Backspace (also held
 * down) goes back a box at a time, the arrow keys move between boxes, and tapping a filled box selects its
 * character, so the next one typed replaces it. A problem turns the boxes red and shakes them once (not with
 * reduced motion); the field itself stays, so it keeps the focus.
 */
export const CodeBoxes = forwardRef<HTMLInputElement, {
  label: string; value: string; onChange: (code: string) => void; problem: string | undefined; problemId: string;
}>(function CodeBoxes({ label, value, onChange, problem, problemId }, ref) {
  const [focused, setFocused] = useState(false);
  // Where the caret or selection is: [start, end] in characters.
  const [selection, setSelection] = useState<[number, number]>([value.length, value.length]);
  const field = useRef<HTMLInputElement | null>(null);
  const row = useRef<HTMLSpanElement>(null);
  // A box you chose (tapped, or moved to with the arrows): Backspace clears it. A box selected by itself after typing:
  // Backspace goes back a box, as you expect while typing.
  const chosen = useRef(false);
  const characters = Array.from({ length: ROOM_CODE_LENGTH }, (_, index) => value[index] ?? '');
  const [start, end] = selection;
  // The box you are in: the selected character, else where the next one goes (none once the code is complete).
  const current = !focused ? -1 : end > start ? start : start < ROOM_CODE_LENGTH ? start : -1;

  const select = (from: number, to = from) => {
    const input = field.current; if (!input) return;
    input.setSelectionRange(from, to); setSelection([from, to]);
  };
  // A box is selected as its character (to type over it); an empty box puts the caret at the end of the code.
  const goTo = (box: number) => { const at = Math.max(0, Math.min(box, value.length)); select(at, at < value.length ? at + 1 : at); };
  // A selection to put back once the field shows the new code: right after React renders it, so a key pressed quickly
  // after (or a tap) never lands before it. If the code did not change (nothing re-renders), the next frame does it.
  const pending = useRef<[number, number] | null>(null);
  const after = (from: number, to = from) => {
    pending.current = [from, to];
    requestAnimationFrame(() => { if (pending.current) { const [a, b] = pending.current; pending.current = null; select(a, b); } });
  };
  useLayoutEffect(() => { if (pending.current) { const [a, b] = pending.current; pending.current = null; select(a, b); } });
  const read = () => { const input = field.current; if (input) setSelection([input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length]); };

  const change = (event: FormEvent<HTMLInputElement>) => {
    const input = event.currentTarget; const deleting = (event.nativeEvent as InputEvent).inputType?.startsWith('delete');
    const next = cleanRoomCode(input.value); chosen.current = false;
    // Where the caret lands, counted in code characters (anything cleaned away before it does not count).
    const caret = Math.min(cleanRoomCode(input.value.slice(0, input.selectionStart ?? input.value.length)).length, next.length);
    // Once the field shows the new code: typing over a character moves on to the next box, ready to be typed over too.
    if (!deleting && caret < next.length) after(caret, caret + 1); else after(caret);
    onChange(next);
  };
  const key = (event: KeyboardEvent<HTMLInputElement>) => {
    // The field's own caret, not the drawn one: a key can come before the boxes have caught up.
    const input = event.currentTarget; const start = input.selectionStart ?? value.length; const end = input.selectionEnd ?? start;
    if (event.key === 'Backspace' && end - start === 1 && !chosen.current) {
      event.preventDefault(); if (start === 0) return;
      after(start - 1, start - 1 < value.length - 1 ? start : start - 1);
      onChange(value.slice(0, start - 1) + value.slice(start));
    } else if (event.key === 'Backspace' && start === 0 && end === 0 && value) {
      // At the first box, what is left after it goes too: holding Backspace always empties the code.
      event.preventDefault(); after(0); onChange(value.slice(1));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      chosen.current = true; event.preventDefault(); goTo(start + (event.key === 'ArrowLeft' ? -1 : 1));
    } else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); if (event.key === 'Home') goTo(0); else select(value.length); }
  };
  // The text is invisible and does not line up with the boxes, so a tap is read as the box under it.
  // (On the click, after the browser has focused the field and put its own caret, so the keyboard opens as usual.)
  const tap = (event: MouseEvent<HTMLInputElement>) => {
    const boxes = [...(row.current?.querySelectorAll<HTMLElement>('.code-box') ?? [])];
    const box = boxes.findIndex(item => event.clientX <= item.getBoundingClientRect().right);
    pending.current = null; chosen.current = true; goTo(box < 0 ? ROOM_CODE_LENGTH : box);
  };

  return <label className="code-boxes-field">
    <span className="code-boxes-label">{label}</span>
    <span className={`code-boxes${problem ? ' wrong' : ''}`}>
      {/* The key restarts the shake each time a new problem shows; only the drawn boxes are made again, not the field. */}
      <span ref={row} className="code-boxes-row" aria-hidden="true" key={problem ?? 'fine'}>
        {characters.map((character, index) => <span key={index} className={`code-box${character ? ' filled' : ''}${index === current ? ' current' : ''}${index === current && end > start ? ' selected' : ''}`}>
          {character}{index === current && end === start && <span className="code-caret" />}
        </span>).flatMap((box, index) => index === 2 ? [box, <span key="dash" className="code-dash" />] : [box])}
      </span>
      {/* Always in capitals; only the six code characters are kept, so it can never get longer than a code. */}
      <input ref={node => { field.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node; }}
        className="code-boxes-input" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} inputMode="text" enterKeyHint="next"
        value={value} aria-invalid={problem ? true : undefined} aria-describedby={problem ? problemId : undefined}
        onFocus={() => { setFocused(true); requestAnimationFrame(read); }} onBlur={() => setFocused(false)}
        onSelect={read} onKeyDown={key} onClick={tap} onChange={change} />
    </span>
  </label>;
});
