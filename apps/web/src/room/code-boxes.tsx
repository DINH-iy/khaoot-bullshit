import { forwardRef, useState } from 'react';
import { cleanRoomCode, formatRoomCode, ROOM_CODE_LENGTH } from '@party/contracts';

/**
 * The room code as 3 + 3 boxes (KX7-Q2M). One real text field lies over the boxes, so typing, pasting,
 * autofill and screen readers work as with any field; the boxes only draw what it holds and where the next
 * character goes. A problem turns them red and shakes them once (not with reduced motion).
 */
export const CodeBoxes = forwardRef<HTMLInputElement, {
  label: string; value: string; onChange: (code: string) => void; problem: string | undefined; problemId: string;
}>(function CodeBoxes({ label, value, onChange, problem, problemId }, ref) {
  const [focused, setFocused] = useState(false);
  const characters = Array.from({ length: ROOM_CODE_LENGTH }, (_, index) => value[index] ?? '');
  // The box the next character goes into (none once the code is complete).
  const next = focused && !problem ? value.length : -1;
  return <label className="code-boxes-field">
    <span className="code-boxes-label">{label}</span>
    {/* The key restarts the shake each time a new problem shows. */}
    <span className={`code-boxes${problem ? ' wrong' : ''}`} key={problem ?? 'fine'}>
      <span className="code-boxes-row" aria-hidden="true">
        {characters.map((character, index) => <span key={index} className={`code-box${character ? ' filled' : ''}${index === next ? ' current' : ''}`}>
          {character}{index === next && <span className="code-caret" />}
        </span>).flatMap((box, index) => index === 2 ? [box, <span key="dash" className="code-dash" />] : [box])}
      </span>
      {/* Shown as ABC-123 and always in capitals; only the six code characters are kept, so it can never get longer than a code. */}
      <input ref={ref} className="code-boxes-input" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} inputMode="text" enterKeyHint="next"
        value={formatRoomCode(value)} maxLength={ROOM_CODE_LENGTH + 1} aria-invalid={problem ? true : undefined} aria-describedby={problem ? problemId : undefined}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        // The caret always stays at the end: the boxes fill from the left, like the code on the screen.
        onSelect={event => { const input = event.currentTarget; const end = input.value.length; if (input.selectionStart !== end || input.selectionEnd !== end) input.setSelectionRange(end, end); }}
        onChange={event => onChange(cleanRoomCode(event.target.value))} />
    </span>
  </label>;
});
