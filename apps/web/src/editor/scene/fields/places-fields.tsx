import { placePoints, PlacesSchema, type Places } from '@party/contracts';
import { translate } from '../../../i18n/texts.js';
import { FIELDS_TEXTS } from '../fields.text.js';
const t = (key: keyof typeof FIELDS_TEXTS.en, values?: Record<string, string | number>) => translate(FIELDS_TEXTS, key, values);
import { Segmented } from '../../controls/segmented.js';

const toPoints = (milli: string) => String(Number(milli) / 1000);
const toMilli = (text: string) => { const value = Math.round(Number(text)); return Number.isFinite(value) && value >= 0 ? String(Math.min(value, 999_999_999) * 1000) : '0'; };
export { ordinal } from '../../../i18n/ordinal.js';
import { ordinal } from '../../../i18n/ordinal.js';
const curves = () => [{ value: 'even', label: t('even'), hint: t('evenHint') }, { value: 'steep', label: t('steep'), hint: t('steepHint') }, { value: 'equal', label: t('equal') }] as const;

/**
 * Points by place, the same everywhere: off (when allowed), a number of points for
 * each place, or a total the server splits over a number of places. Shows what
 * each place gets, worked out exactly as the server will.
 */
export function PlacesFields({ legend, hint, value, onChange, required = false, fallback = ['10000', '6000', '3000'] }: {
  legend: string; hint: string; value: Places | undefined; onChange: (next: Places | undefined) => void; required?: boolean; fallback?: string[];
}) {
  const mode = value?.kind ?? 'none';
  const list = value?.kind === 'list' ? value.pointsMilli : null;
  const parsed = value ? PlacesSchema.safeParse(value) : null;
  const preview = parsed?.success ? placePoints(parsed.data) : null;
  const setMode = (next: string) => onChange(next === 'none' ? undefined
    : next === 'list' ? { kind: 'list', pointsMilli: preview ?? fallback }
    : { kind: 'split', totalMilli: String(preview ? preview.reduce((sum, entry) => sum + Number(entry), 0) : 30_000), places: preview?.length ?? 3, curve: 'even' });
  // Board MinigamePoints: the places as boxes in a row (the place above its points) with a dashed + after them.
  return <fieldset className="places-fields"><legend>{legend}</legend>
    <Segmented label={t('givenAs')} stacked value={mode} onChange={setMode}
      choices={[...(required ? [] : [{ value: 'none', label: t('none') }]), { value: 'list', label: t('eachPlace') }, { value: 'split', label: t('totalSplit') }]} />
    {list && <div className="place-boxes">
      {list.map((amount, position) => <div key={position} className="place-box"><label><span>{ordinal(position + 1)}</span><input type="number" min={0} aria-label={t('place', { ordinal: ordinal(position + 1) })} value={toPoints(amount)}
        onChange={event => onChange({ kind: 'list', pointsMilli: list.map((entry, at) => at === position ? toMilli(event.target.value) : entry) })} /></label>
        {list.length > 1 && <button type="button" className="place-remove" aria-label={t('removePlace', { ordinal: ordinal(position + 1) })} title={t('removePlace', { ordinal: ordinal(position + 1) })} onClick={() => onChange({ kind: 'list', pointsMilli: list.filter((_, at) => at !== position) })}>×</button>}</div>)}
      {list.length < 12 && <button type="button" className="place-add" aria-label={t('addPlace')} title={t('addPlace')} onClick={() => onChange({ kind: 'list', pointsMilli: [...list, '0'] })}>+</button>}
    </div>}
    <p className="hint">{hint} {t('placesTie')}</p>
    {value?.kind === 'split' && <>
      <label className="ed-inline">{t('total')}<span className="ed-unit"><input type="number" min={0} value={toPoints(value.totalMilli)} onChange={event => onChange({ ...value, totalMilli: toMilli(event.target.value) })} />{t('pts')}</span></label>
      <label className="ed-inline">{t('numberPlaces')}<input type="number" min={1} max={12} value={value.places} onChange={event => onChange({ ...value, places: Math.max(1, Math.min(12, Math.round(Number(event.target.value) || 1))) })} /></label>
      <Segmented label={t('howSplit')} stacked value={value.curve} choices={curves()} onChange={curve => onChange({ ...value, curve })} />
    </>}
    {preview && value?.kind === 'split' && <p className="places-preview" aria-live="polite">{preview.map((amount, index) => t('previewPlace', { ordinal: ordinal(index + 1), points: toPoints(amount) })).join(' · ')}</p>}
  </fieldset>;
}
