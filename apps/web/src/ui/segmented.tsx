import { useId, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import './components.css';

/**
 * A choice of a few options side by side. The selected background slides to the new option; arrow keys,
 * Home and End move the choice (one tab stop). Labels never wrap: they truncate and show the full text as a tooltip.
 */
export function Segmented<T extends string>({ label, options, value, onChange, hint, full = true, surface = 'desktop' }: {
  label?: string; options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void; hint?: string; full?: boolean; surface?: 'desktop' | 'phone';
}) {
  const labelId = useId(); const hintId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(0, options.findIndex(option => option.value === value));
  const pick = (next: number) => { const option = options[next]; if (!option) return; onChange(option.value); buttons.current[next]?.focus(); };
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (step) { event.preventDefault(); pick((index + step + options.length) % options.length); }
    else if (event.key === 'Home') { event.preventDefault(); pick(0); }
    else if (event.key === 'End') { event.preventDefault(); pick(options.length - 1); }
  };
  const thumb: CSSProperties = { width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${index * 100}%)` };
  return <div className={`ui-segmented${full ? '' : ' inline'}${surface === 'phone' ? ' phone' : ''}`}>
    {label && <span id={labelId} className="ui-segmented-label">{label}</span>}
    <div className="ui-segmented-track" role="radiogroup" aria-labelledby={label ? labelId : undefined} aria-describedby={hint ? hintId : undefined} onKeyDown={keys}>
      <span className="ui-segmented-thumb" style={thumb} aria-hidden="true" />
      {options.map((option, i) => <button key={option.value} ref={element => { buttons.current[i] = element; }} type="button" role="radio"
        aria-checked={i === index} tabIndex={i === index ? 0 : -1} title={option.label} className="ui-press ui-ell" onClick={() => pick(i)}>{option.label}</button>)}
    </div>
    {hint && <span id={hintId} className="ui-hint">{hint}</span>}
  </div>;
}
