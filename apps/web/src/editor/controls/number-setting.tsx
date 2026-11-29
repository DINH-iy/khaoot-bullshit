import { useLayoutEffect, useRef } from 'react';

export function NumberSetting({ value, min, max, step = 1, placeholder, label, live = false, onChange }: {
  value: number | undefined; min: number; max: number; step?: number; placeholder: string; label?: string;
  live?: boolean; onChange: (value: number | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const field = input.current;
    if (!field || !live || (value === undefined ? !field.value : field.valueAsNumber === value)) return;
    field.value = value === undefined ? '' : String(value);
  }, [live, value]);
  return <input ref={input} key={live ? undefined : value} type="number" min={min} max={max} step={step}
    defaultValue={value} placeholder={placeholder} aria-label={label}
    onChange={live ? event => {
      const field = event.currentTarget;
      if (field.value && field.validity.valid && field.valueAsNumber !== value) onChange(field.valueAsNumber);
    } : undefined}
    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
    onBlur={event => {
      const field = event.currentTarget;
      if (!field.validity.valid) field.value = value === undefined ? '' : String(value);
      else if (field.value) { if (!live || field.valueAsNumber !== value) onChange(field.valueAsNumber); }
      else {
        field.value = value === undefined ? '' : String(value);
        if (!live || value !== undefined) onChange(undefined);
      }
    }} />;
}
