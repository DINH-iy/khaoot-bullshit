import { MAX_CRITERIA, type JudgingCriterion } from '@party/contracts';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import { Segmented } from '../../controls/segmented.js';
const t = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);

const toPoints = (milli: string) => String(Number(milli) / 1000);
const toMilli = (text: string) => { const value = Math.round(Number(text)); return Number.isFinite(value) && value >= 0 ? String(Math.min(value, 999_999_999) * 1000) : '0'; };
/** A key no other criterion of this round uses (criteria keep their key when renamed, so given points stay theirs). */
const freshKey = (criteria: JudgingCriterion[]) => { let index = criteria.length + 1; while (criteria.some(entry => entry.key === `c${index}`)) index += 1; return `c${index}`; };

/**
 * How the host scores a judged round: free points per player (up to a maximum, with
 * optional points by place), or judging criteria — each worth its own points and
 * given by the host to its winner(s). Criteria replace the places.
 */
export function CriteriaChoice({ value, onChange }: { value: JudgingCriterion[] | undefined; onChange: (next: JudgingCriterion[] | undefined) => void }) {
  return <Segmented label={t('hostScores')} stacked value={value ? 'criteria' : 'free'} onChange={mode => onChange(mode === 'criteria' ? value ?? [{ key: 'c1', name: t('criterionExample'), awardMilli: '5000' }] : undefined)}
    choices={[{ value: 'free', label: t('hostFree'), hint: t('hostFreeHint') }, { value: 'criteria', label: t('hostCriteria'), hint: t('hostCriteriaHint') }]} />;
}

/** The criteria themselves: a name and points each, with a red remove and a + to add one. */
export function CriteriaFields({ value, onChange }: { value: JudgingCriterion[]; onChange: (next: JudgingCriterion[]) => void }) {
  const change = (index: number, patch: Partial<JudgingCriterion>) => onChange(value.map((entry, at) => at === index ? { ...entry, ...patch } : entry));
  return <fieldset className="criteria-fields"><legend>{t('criteria')}</legend>
    <ul className="plain-list">{value.map((criterion, index) => <li key={criterion.key} className="criterion-row">
      <input aria-label={t('criterionName', { number: index + 1 })} value={criterion.name} maxLength={40} onChange={event => change(index, { name: event.target.value })} />
      <span className="ed-unit"><input type="number" min={0} aria-label={t('criterionPointsFor', { name: criterion.name || String(index + 1) })} value={toPoints(criterion.awardMilli)} onChange={event => change(index, { awardMilli: toMilli(event.target.value) })} />{t('pts')}</span>
      <button type="button" className="icon-button danger-icon" disabled={value.length <= 1} aria-label={t('removeCriterion', { name: criterion.name || String(index + 1) })} title={t('removeCriterion', { name: criterion.name || String(index + 1) })}
        onClick={() => onChange(value.filter((_, at) => at !== index))}><Icon name="trash-2" size={14} /></button></li>)}</ul>
    <button type="button" className="small-button with-icon" disabled={value.length >= MAX_CRITERIA} onClick={() => onChange([...value, { key: freshKey(value), name: t('criterionName', { number: value.length + 1 }), awardMilli: '5000' }])}><Icon name="plus" size={14} />{t('addCriterion')}</button>
    <p className="hint">{t('criteriaHint')}</p>
  </fieldset>;
}
