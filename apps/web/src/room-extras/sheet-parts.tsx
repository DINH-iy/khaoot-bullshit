import { useId, type ReactNode } from 'react';
import { Icon } from '../presentation/icons.js';

// The parts every page of the phone's sheet is made of (canvas page 51): tabs, a group of rows, a row, a switch row.
// Sizes from the board (rows 56 px, buttons 44 px); colours, corners and fonts from the game's style (sheet.css).

/** Two or three parts of one page (Players · Teams, Everyone · your team · Private, Reactions · Sounds): the chosen one lit. */
export function SheetTabs<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; onChange: (value: T) => void;
  options: readonly { value: T; label: string; dot?: boolean | undefined; disabled?: boolean | undefined }[];
}) {
  return <div className="sheet-tabs" role="group" aria-label={label}>
    {options.map(option => <button key={option.value} type="button" aria-pressed={value === option.value} disabled={option.disabled} onClick={() => onChange(option.value)}>
      <span className="sheet-tab-label">{option.label}</span>{option.dot && <span className="sheet-tab-dot" />}</button>)}
  </div>;
}

/** A group of rows on one card, a thin line between them. */
export function SheetRows({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`sheet-rows${className ? ` ${className}` : ''}`}>{children}</div>;
}

/** A row: its icon in the accent, the name, what it holds now, and › when it opens a page. Dimmed rows wait (“After this round”). */
export function SheetRow({ icon, label, value, onClick, chevron = true, dimmed = false, children, describedBy }: {
  icon: ReactNode; label: string; value?: ReactNode; onClick?: (() => void) | undefined; chevron?: boolean; dimmed?: boolean; children?: ReactNode; describedBy?: string | undefined;
}) {
  const body = <><span className="sheet-row-icon">{icon}</span><span className="sheet-row-label">{label}</span>
    {value !== undefined && value !== null && value !== '' && <span className="sheet-row-value">{value}</span>}{children}
    {onClick && chevron && !dimmed && <Icon name="chevron-right" size={18} className="sheet-row-chevron" />}</>;
  return onClick ? <button type="button" className={`sheet-row${dimmed ? ' is-dimmed' : ''}`} aria-disabled={dimmed || undefined} aria-describedby={describedBy} onClick={dimmed ? undefined : onClick}>{body}</button>
    : <div className={`sheet-row${dimmed ? ' is-dimmed' : ''}`}>{body}</div>;
}

/** A setting of this phone: the icon, the name and a switch (the whole row toggles it). */
export function SheetSwitch({ icon, label, hint, on, onChange }: { icon: ReactNode; label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  const hintId = useId();
  // The hint stays outside the button: it describes the switch and is not part of its name.
  return <><button type="button" role="switch" className="sheet-row sheet-switch-row" aria-checked={on} aria-describedby={hint ? hintId : undefined} onClick={() => onChange(!on)}>
    <span className="sheet-row-icon">{icon}</span><span className="sheet-row-label">{label}</span>
    <span className="sheet-switch" aria-hidden="true"><span /></span></button>{hint && <span id={hintId} className="visually-hidden">{hint}</span>}</>;
}

/** A round 44 px button in the sheet (message, challenge, the menu head's pencil). */
export function SheetRound({ label, onClick, children, className }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return <button type="button" className={`sheet-round${className ? ` ${className}` : ''}`} aria-label={label} title={label} onClick={onClick}>{children}</button>;
}
