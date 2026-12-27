import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTexts } from '../../../i18n/texts.js';
import { Icon, type IconName } from '../../controls/icons.js';

// The parts of the calm scene screen (page 73) and of the steps (page 71): a field with its name, choices as rows or as
// chips, a switch line, a text that grows, and a list of rows one can add to, order and take away from.

/** Rows of a list as they are typed in; `Ctrl` or `Cmd` with Enter is left alone, it goes on in the steps. */
const plainEnter = (event: KeyboardEvent) => event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.nativeEvent.isComposing;

export function Field({ label, children, group = false }: { label: string; children: ReactNode; group?: boolean }) {
  const id = useId();
  return group ? <div className="calm-field" role="group" aria-labelledby={id}><b id={id} className="calm-label">{label}</b>{children}</div>
    : <label className="calm-field"><span className="calm-label">{label}</span>{children}</label>;
}

/** One line of text, or a few: the box grows with what is typed, so nothing scrolls inside it. */
export function TextBox({ value, onChange, max, placeholder, readOnly = false, tall = false, label, autoFocus = false, placeholders = false }: {
  value: string; onChange: (value: string, caret: number) => void; max: number; placeholder?: string | undefined; readOnly?: boolean; tall?: boolean; label?: string; autoFocus?: boolean; /** `{name}` and the like can be put in it. */ placeholders?: boolean;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const area = box.current; if (!area) return; area.style.height = 'auto'; area.style.height = `${area.scrollHeight + 2}px`; };
  useLayoutEffect(fit, [value]);
  // Also when it gets another width: a window that opens has none at first.
  useEffect(() => { const area = box.current; if (!area) return; let width = area.clientWidth; const watch = new ResizeObserver(() => { if (area.clientWidth !== width) { width = area.clientWidth; fit(); } }); watch.observe(area); return () => watch.disconnect(); }, []);
  return <textarea ref={box} className={`calm-input ${tall ? 'is-tall' : 'is-line'}`} rows={1} value={value} maxLength={max} placeholder={placeholder} disabled={readOnly} aria-label={label} autoFocus={autoFocus} {...(placeholders ? { 'data-placeholders': '' } : {})}
    onChange={event => onChange(event.currentTarget.value, event.currentTarget.selectionEnd)} />;
}

export interface RowChoice<T extends string> { value: T; label: string; icon?: IconName | undefined; hint?: string | undefined; disabled?: boolean }
/** Arrow keys walk through a radio group, as the browser's own radios do. */
function walk<T extends string>(event: KeyboardEvent<HTMLElement>, values: readonly T[], value: T | undefined, pick: (value: T) => void) {
  const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0; if (!step || !values.length) return;
  event.preventDefault(); const next = values[(Math.max(0, value === undefined ? 0 : values.indexOf(value)) + step + values.length) % values.length]!; pick(next);
  (event.currentTarget.querySelector(`[data-value="${CSS.escape(next)}"]`) as HTMLElement | null)?.focus();
}
/** Choices under each other, each with its icon (boards: Who wins, Judging, Made). */
export function ChoiceRows<T extends string>({ label, value, choices, onChange, readOnly = false, titled = false }: { label: string; value: T | undefined; choices: readonly RowChoice<T>[]; onChange: (value: T) => void; readOnly?: boolean; /** Its name above it. */ titled?: boolean }) {
  const id = useId(); const first = choices.some(choice => choice.value === value) ? value : choices[0]?.value;
  return <div className="calm-field">{titled && <b id={id} className="calm-label">{label}</b>}
    <div className="calm-rows" role="radiogroup" {...(titled ? { 'aria-labelledby': id } : { 'aria-label': label })} onKeyDown={event => walk(event, choices.filter(choice => !choice.disabled).map(choice => choice.value), value, onChange)}>
      {choices.map(choice => <button key={choice.value} type="button" role="radio" data-value={choice.value} className="calm-row ui-press" aria-checked={choice.value === value} tabIndex={choice.value === first ? 0 : -1} disabled={readOnly || choice.disabled}
        onClick={() => { if (choice.value !== value) onChange(choice.value); }}>
        {choice.icon && <Icon name={choice.icon} size={18} />}<span className="calm-row-text"><span>{choice.label}</span>{choice.hint && <small>{choice.hint}</small>}</span></button>)}
    </div></div>;
}
/** Any number of rows on at once (boards: Answers from). */
export function CheckRows({ label, rows, onToggle, readOnly = false, titled = false }: { label: string; rows: readonly { key: string; label: string; icon?: IconName; on: boolean; disabled?: boolean; hint?: string }[]; onToggle: (key: string, on: boolean) => void; readOnly?: boolean; titled?: boolean }) {
  const id = useId();
  return <div className="calm-field">{titled && <b id={id} className="calm-label">{label}</b>}
    <div className="calm-rows" role="group" {...(titled ? { 'aria-labelledby': id } : { 'aria-label': label })}>{rows.map(row =>
      <button key={row.key} type="button" role="checkbox" className="calm-row ui-press" aria-checked={row.on} disabled={readOnly || row.disabled} onClick={() => onToggle(row.key, !row.on)}>
        {row.icon && <Icon name={row.icon} size={18} />}<span className="calm-row-text"><span>{row.label}</span>{row.hint && <small>{row.hint}</small>}</span>{row.on && <Icon name="check" size={16} />}</button>)}</div></div>;
}

/** Short choices side by side; `lines` says how many stand on each line. */
export function Chips<T extends string>({ label, value, choices, onChange, readOnly = false, titled = false, lines }: { label: string; value: T | undefined; choices: readonly { value: T; label: string }[]; onChange: (value: T) => void; readOnly?: boolean; titled?: boolean; lines?: readonly number[] }) {
  const id = useId(); const first = choices.some(choice => choice.value === value) ? value : choices[0]?.value;
  let at = 0; const rows = (lines ?? [choices.length]).map(count => choices.slice(at, at += count)).filter(row => row.length);
  return <div className="calm-field">{titled && <b id={id} className="calm-label">{label}</b>}
    <div className="calm-chips" role="radiogroup" {...(titled ? { 'aria-labelledby': id } : { 'aria-label': label })} onKeyDown={event => walk(event, choices.map(choice => choice.value), value, onChange)}>
      {rows.map((row, line) => <div key={line} className="calm-chip-line" role="presentation">{row.map(choice => <button key={choice.value} type="button" role="radio" data-value={choice.value} className="calm-chip ui-press" aria-checked={choice.value === value}
        tabIndex={choice.value === first ? 0 : -1} disabled={readOnly} title={choice.label} onClick={() => { if (choice.value !== value) onChange(choice.value); }}><span>{choice.label}</span></button>)}</div>)}
    </div></div>;
}

/** A whole number that can be empty for a moment while it is typed. */
export function NumberBox({ label, value, onChange, min, max, unit, readOnly = false, hidden = false, autoFocus = false, placeholder }: { label: string; value: number | undefined; onChange: (value: number) => void; min: number; max: number; unit?: string; readOnly?: boolean; /** The name is only read out. */ hidden?: boolean; autoFocus?: boolean; placeholder?: string }) {
  const [typed, setTyped] = useState(value === undefined ? '' : String(value));
  useEffect(() => { setTyped(now => now !== '' && Number(now) === value ? now : value === undefined ? '' : String(value)); }, [value]);
  return <label className="calm-field"><span className={hidden ? 'visually-hidden' : 'calm-label'}>{label}</span><span className="calm-number">
    <input className="calm-input" type="number" inputMode="numeric" min={min} max={max} value={typed} disabled={readOnly} autoFocus={autoFocus} placeholder={placeholder}
      onChange={event => { const text = event.currentTarget.value; setTyped(text); const next = Number(text); if (text.trim() !== '' && Number.isFinite(next)) onChange(Math.min(max, Math.max(min, Math.round(next)))); }}
      onBlur={() => setTyped(value === undefined ? '' : String(value))} />{unit && <span aria-hidden="true">{unit}</span>}</span></label>;
}
/** A few numbers that are used most, and *Other* for any other one. */
export function NumberChips({ label, value, presets, onChange, min = 0, max = 999_999, unit, readOnly = false, titled = false, none, name = String, lines, exact = false }: {
  label: string; value: number | null; presets: readonly number[]; onChange: (value: number | null) => void; min?: number; max?: number; unit?: string; readOnly?: boolean; titled?: boolean; /** What *no number at all* is called. */ none?: string; name?: (value: number) => string; lines?: readonly number[]; /** *Other* only stands there while the number is another one (the steps). */ exact?: boolean;
}) {
  const t = useTexts('scene-calm'); const [other, setOther] = useState(false); const isPreset = value === null ? none !== undefined : presets.includes(value);
  const now = other || !isPreset ? 'other' : value === null ? 'none' : String(value);
  return <><Chips label={label} titled={titled} value={now} readOnly={readOnly} {...(lines ? { lines } : {})}
    choices={[...presets.map(preset => ({ value: String(preset), label: name(preset) })), ...(none === undefined ? [] : [{ value: 'none', label: none }]), ...(exact && now !== 'other' ? [] : [{ value: 'other', label: t('other') }])]}
    onChange={next => { setOther(next === 'other'); if (next === 'other') { if (value === null) onChange(presets[1] ?? min); } else onChange(next === 'none' ? null : Number(next)); }} />
    {now === 'other' && <NumberBox hidden label={label} value={value ?? undefined} min={min} max={max} {...(unit ? { unit } : {})} readOnly={readOnly} autoFocus={other} onChange={onChange} />}</>;
}

export function SwitchLine({ label, on, onChange, hint, readOnly = false }: { label: string; on: boolean; onChange: (on: boolean) => void; hint?: string | undefined; readOnly?: boolean }) {
  const id = useId();
  return <div className="calm-switch"><span className="calm-row-text"><span id={id}>{label}</span>{hint && <small id={`${id}-hint`}>{hint}</small>}</span>
    <button type="button" role="switch" className="ui-switch ui-press" aria-checked={on} aria-labelledby={id} aria-describedby={hint ? `${id}-hint` : undefined} disabled={readOnly} onClick={() => onChange(!on)} /></div>;
}

export interface ListRow { key: string; value: string; /** The tile in front: a letter, a number or a mark, in its own colour. */ tile?: ReactNode; colour?: string | undefined; placeholder?: string | undefined; after?: ReactNode; /** Under the whole row. */ below?: ReactNode }
export interface ListWords { field: (position: number) => string; remove: (position: number) => string; move?: (position: number) => string; add: string; /** The words stand next to the + (the steps). */ addShown?: boolean }
/**
 * Rows to type in (boards: Answers, The right order, Teams, Categories). The tile moves a row: drag it, or press the arrow
 * keys on it; on a touch screen the arrows next to it do. Enter adds a row and goes to it.
 */
export function RowList({ rows, words, max, min = 0, maxLength, onType, onRemove, onMove, onAdd, readOnly = false, label, titled = true, fixed = false, inside = false }: {
  rows: readonly ListRow[]; words: ListWords; max: number; min?: number; maxLength: number; label: string; titled?: boolean; readOnly?: boolean; /** Only the words can be changed. */ fixed?: boolean; /** Something else stands at the end of a row, so its × is in the field. */ inside?: boolean;
  onType: (key: string, value: string, caret: number) => void; onRemove: (key: string) => void; onMove?: ((key: string, to: number) => void) | undefined; onAdd: () => void;
}) {
  const t = useTexts('scene-calm'); const id = useId(); const list = useRef<HTMLDivElement>(null); const [dragged, setDragged] = useState<string>();
  // A row that was just added gets the focus; a row that was taken away gives it to the one before it.
  const focusAt = useRef<number>(undefined);
  useEffect(() => { if (focusAt.current === undefined) return; const inputs = list.current?.querySelectorAll<HTMLInputElement>('.calm-line-input'); const input = inputs?.[Math.max(0, Math.min(focusAt.current, inputs.length - 1))]; focusAt.current = undefined; input?.focus(); if (input) input.select(); }, [rows.length]);
  const add = () => { if (rows.length >= max || fixed) return; focusAt.current = rows.length; onAdd(); };
  const take = (key: string, at: number) => { focusAt.current = at - 1; onRemove(key); };
  return <div className="calm-field" role="group" {...(titled ? { 'aria-labelledby': id } : { 'aria-label': label })}>{titled && <b id={id} className="calm-label">{label}</b>}
    <div className="calm-lines" ref={list}>{rows.map((row, at) => { const movable = Boolean(onMove) && !readOnly && !fixed;
      const tile = row.tile !== undefined && (movable ? <button type="button" className={`calm-tile${row.colour ? '' : ' is-plain'}`} style={row.colour ? { background: row.colour } : undefined} draggable aria-label={words.move?.(at + 1)} title={words.move?.(at + 1)}
        onDragStart={event => { setDragged(row.key); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', row.key); }} onDragEnd={() => setDragged(undefined)}
        onKeyDown={event => { const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0; if (!step) return; event.preventDefault(); const to = at + step; if (to < 0 || to >= rows.length) return; onMove!(row.key, to);
          requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>('.calm-tile')[to]?.focus()); }}>{row.tile}</button>
        : <span className={`calm-tile${row.colour ? '' : ' is-plain'}`} style={row.colour ? { background: row.colour } : undefined} aria-hidden="true">{row.tile}</span>);
      const remove = !readOnly && !fixed && <button type="button" className="calm-line-remove" aria-label={words.remove(at + 1)} title={words.remove(at + 1)} disabled={rows.length <= min} onClick={() => take(row.key, at)}><Icon name="x" size={16} /></button>;
      return <div key={row.key} className={`calm-line-row${inside ? ' is-inside' : ''}`} data-dragged={dragged === row.key || undefined} onDragOver={event => { if (dragged && dragged !== row.key) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } }}
        onDrop={event => { event.preventDefault(); if (dragged && onMove) onMove(dragged, at); setDragged(undefined); }}>
        {tile}
        <span className="calm-line-field"><input className="calm-input calm-line-input" data-placeholders="" value={row.value} maxLength={maxLength} disabled={readOnly} aria-label={words.field(at + 1)} placeholder={row.placeholder}
          onChange={event => onType(row.key, event.currentTarget.value, event.currentTarget.selectionEnd ?? event.currentTarget.value.length)}
          onKeyDown={event => { if (plainEnter(event)) { event.preventDefault(); event.stopPropagation(); if (at === rows.length - 1) add(); else list.current?.querySelectorAll<HTMLInputElement>('.calm-line-input')[at + 1]?.focus(); }
            else if (event.key === 'Backspace' && !row.value && rows.length > min && !fixed) { event.preventDefault(); take(row.key, at); } }} />
          {!readOnly && !fixed && <span className="calm-line-tools">
            {movable && <span className="calm-line-moves"><button type="button" aria-label={t('moveUp', { number: at + 1 })} disabled={at === 0} onClick={() => onMove!(row.key, at - 1)}><Icon name="chevron-up" size={15} /></button>
              <button type="button" aria-label={t('moveDown', { number: at + 1 })} disabled={at === rows.length - 1} onClick={() => onMove!(row.key, at + 1)}><Icon name="chevron-down" size={15} /></button></span>}
            {inside && remove}</span>}</span>
        {row.after}{!inside && remove}{row.below}</div>; })}
      {!readOnly && !fixed && <button type="button" className="calm-add ui-press" aria-label={words.add} title={words.add} disabled={rows.length >= max} onClick={add}><Icon name="plus" size={18} />{words.addShown && <span>{words.add}</span>}</button>}
    </div></div>;
}
