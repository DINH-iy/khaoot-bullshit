import { useId, type CSSProperties, type ReactNode } from 'react';
import { BRICK_MAX_LIVES, placePoints, PlacesSchema } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon, type IconName } from '../controls/icons.js';
import './controls.css';

// The pictured controls behind the buttons of the set-up window (canvas page 67). Every one changes the same setting, with
// the same limits, as the plain field on the scene's Game tab.

export interface Tile<T extends string> { value: T; label: string; icon?: IconName; picture?: ReactNode; hint?: string }
/** A few choices as pictures with their name under them; the hint of the chosen one below. */
export function Tiles<T extends string>({ label, value, tiles, onChange }: { label: string; value: T; tiles: readonly Tile<T>[]; onChange: (value: T) => void }) {
  const hint = tiles.find(tile => tile.value === value)?.hint;
  return <div><div className="setup-tiles" role="group" aria-label={label}>{tiles.map(tile => <button key={tile.value} type="button" className="setup-tile ui-press" aria-pressed={tile.value === value} aria-description={tile.hint} onClick={() => { if (tile.value !== value) onChange(tile.value); }}>
    <span className="setup-tile-picture" aria-hidden="true">{tile.picture ?? (tile.icon && <Icon name={tile.icon} size={24} />)}</span><span>{tile.label}</span></button>)}</div>
    {hint && <p className="setup-hint">{hint}</p>}</div>;
}

const share = (value: number, min: number, max: number) => `${(value - min) / (max - min) * 100}%`;
/** From … to …: one line with two handles. The first never passes the second. */
export function RangeSlider({ label, from, to, low, high, step, unit, fromLabel, toLabel, onChange }: { label: string; fromLabel: string; toLabel: string; from: number; to: number; /** How far each handle goes. */ low: readonly [number, number]; high: readonly [number, number]; step: number; unit: string; onChange: (from: number, to: number) => void }) {
  const id = useId(); const min = Math.min(low[0], high[0]); const max = Math.max(low[1], high[1]);
  const field = (name: string, value: number, [least, most]: readonly [number, number], change: (next: number) => void) => <input type="range" min={min} max={max} step={step} value={value} aria-label={name} aria-valuetext={`${value} ${unit}`}
    onChange={event => change(Math.min(most, Math.max(least, event.currentTarget.valueAsNumber)))} />;
  return <div role="group" aria-labelledby={id}><p className="setup-label" id={id}>{label}</p>
    <div className="setup-range"><output>{from} {unit}</output><span className="setup-range-line" style={{ '--from': share(from, min, max), '--to': share(to, min, max) } as CSSProperties}>
      {field(fromLabel, from, low, next => onChange(next, Math.max(next, to)))}{field(toLabel, to, high, next => onChange(Math.min(next, from), next))}</span><output>{to} {unit}</output></div></div>;
}

/** Lives as hearts: tap how many there are; or no limit. */
export function Hearts({ value, onChange }: { value: number | undefined; onChange: (value: number | undefined) => void }) {
  const t = useTexts('minigame-set-up'); const b = useTexts('brick-rally');
  return <div><p className="setup-label">{t('howManyLives')}</p><div className="setup-hearts" role="group" aria-label={b('lives')}>
    {Array.from({ length: BRICK_MAX_LIVES }, (_, index) => <button key={index} type="button" className={`setup-heart ui-press${value !== undefined && index < value ? ' is-full' : ''}`} aria-pressed={value === index + 1} aria-label={String(index + 1)} onClick={() => onChange(index + 1)}><Icon name="heart" size={26} /></button>)}
    <button type="button" className="setup-heart is-wide ui-press" aria-pressed={value === undefined} onClick={() => onChange(undefined)}>{b('unlimited')}</button></div></div>;
}

const points = (milli: string) => String(Number(milli) / 1000);
const milli = (text: string) => { const value = Math.round(Number(text)); return Number.isFinite(value) && value >= 0 ? String(Math.min(value, 999_999_999) * 1000) : '0'; };
/** What is behind each door, on the doors themselves. */
export function Doors({ doors, onChange }: { doors: readonly string[]; onChange: (doors: string[], field: string) => void }) {
  const t = useTexts('editor-fields'); const s = useTexts('minigame-set-up');
  return <div><p className="setup-label">{s('behindDoors')}</p><div className="setup-doors">{doors.map((door, index) => <span key={index} className="setup-door">
    <input type="number" min={0} aria-label={t('door', { number: index + 1 })} value={points(door)} onChange={event => { const text = event.currentTarget.value; onChange(doors.map((entry, at) => at === index ? milli(text) : entry), `door-${index}`); }} />
    {doors.length > 2 && <button type="button" className="setup-door-remove" aria-label={t('removeDoor', { number: index + 1 })} title={t('removeDoor', { number: index + 1 })} onClick={() => onChange(doors.filter((_, at) => at !== index), 'doors')}><Icon name="x" size={13} /></button>}</span>)}
    {doors.length < 8 && <button type="button" className="setup-door is-new" aria-label={t('addDoor')} title={t('addDoor')} onClick={() => onChange([...doors, '0'], 'doors')}><Icon name="plus" size={20} /></button>}</div></div>;
}

/** The first three places as a podium: what each gets, worked out as the server does. */
export function Podium({ places }: { places: unknown }) {
  const parsed = PlacesSchema.safeParse(places); if (!parsed.success) return null; const first = placePoints(parsed.data).slice(0, 3); const most = Math.max(1, ...first.map(Number));
  return <div className="setup-podium" aria-hidden="true">{[1, 0, 2].map(place => first[place] !== undefined && <span key={place} data-place={place + 1}><b>{points(first[place]!)}</b><i style={{ height: 26 + 38 * Number(first[place]) / most }}>{place + 1}</i></span>)}</div>;
}
