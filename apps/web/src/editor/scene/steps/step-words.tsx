import { useEffect, useRef } from 'react';

/**
 * A step's heading or line typed in place on the canvas (owner, 16 Dec 2026: "click the step's heading on the canvas and
 * type, like a scene's question"). It shows what the step shows now; emptied, the step's standard words come back.
 */
export function StepWords({ shown, own, label, max, readOnly, onChange }: {
  shown: string; own: string | undefined; label: string; max: number; readOnly: boolean; onChange: (value: string | undefined) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  // Typed text stays as typed; the words change from outside (the panel, Undo) only while the field is not being typed in.
  useEffect(() => { const element = ref.current; if (element && document.activeElement !== element && element.textContent !== shown) element.textContent = shown; }, [shown]);
  return <span ref={ref} className="step-words" data-own={own ? '' : undefined} role="textbox" aria-label={label} tabIndex={readOnly ? -1 : 0}
    contentEditable={readOnly ? false : 'plaintext-only'} spellCheck={false}
    onKeyDown={event => { if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); event.currentTarget.blur(); } }}
    onInput={event => { const value = (event.currentTarget.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, max); onChange(value || undefined); }}
    onBlur={event => { if (!(event.currentTarget.textContent ?? '').trim()) event.currentTarget.textContent = shown; }} />;
}
