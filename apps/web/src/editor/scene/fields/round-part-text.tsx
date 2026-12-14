/**
 * A round graphic's text, written where it shows (owner, 13 Dec 2026): a field in the graphic's own lettering (its font,
 * size, colour and glow) that grows with what is typed. The graphic itself stays the room's (room/round-card.tsx).
 */
export function RoundPartText({ value, label, placeholder, onChange, onFocus }: {
  value: string; label: string; placeholder?: string; onChange: (value: string, caret: number) => void; onFocus: () => void;
}) {
  return <textarea className="round-part-field" value={value} aria-label={label} placeholder={placeholder} rows={1} spellCheck
    onFocus={onFocus} onChange={event => onChange(event.target.value, event.target.selectionStart)} />;
}
