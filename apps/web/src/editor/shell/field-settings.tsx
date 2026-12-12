import { useState } from 'react';
import { MAX_PLACEHOLDER_FIELDS, RESERVED_FIELD_NAMES, type PlaceholderField } from '@party/contracts';
import { Section } from '../controls/section.js';
import { Icon } from '../controls/icons.js';
import { useTexts } from '../../i18n/texts.js';
import type { Definition } from '../model.js';

type Change = (next: Definition, group?: string) => void;
export const fieldsOf = (definition: Definition) => (definition['fields'] as PlaceholderField[] | undefined) ?? [];
const withFields = (definition: Definition, fields: PlaceholderField[]): Definition => { const next = { ...definition }; if (fields.length) next['fields'] = fields; else delete next['fields']; return next; };
const valuesOf = (text: string) => text.split('\n').map(line => line.trim().slice(0, 80)).filter(Boolean).slice(0, 200);

/** What is wrong with a field's name, if anything: not a word, already a placeholder, or the same as another field. */
export function fieldNameProblem(name: string, others: readonly string[]): 'fieldNameBad' | 'fieldNameTaken' | null {
  if (!/^[A-Za-z][A-Za-z0-9]{0,29}$/.test(name)) return 'fieldNameBad';
  const folded = name.toLowerCase();
  return RESERVED_FIELD_NAMES.some(word => word.toLowerCase() === folded) || others.some(other => other.toLowerCase() === folded) ? 'fieldNameTaken' : null;
}

/**
 * The game's own placeholder fields (Game settings → Fields): a name and its values, one per line. `{fruits}` in any
 * text of this game is one of its values at random, picked anew on every scene; chains such as `{fruits | pick:2 | list}`
 * take several.
 */
export function FieldSettings({ definition, onChange, problems = [] }: { definition: Definition; onChange: Change; problems?: string[] }) {
  const fields = fieldsOf(definition); const t = useTexts('editor-settings');
  // The values as typed (empty lines too, so Enter works), per field; what is saved is the filled-in lines.
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const set = (index: number, field: PlaceholderField, group: string) => onChange(withFields(definition, fields.map((entry, at) => at === index ? field : entry)), `field:${index}:${group}`);
  const add = () => {
    const names = fields.map(field => field.name); let number = fields.length + 1; while (names.includes(`list${number}`)) number++;
    onChange(withFields(definition, [...fields, { name: `list${number}`, values: [t('fieldSample1'), t('fieldSample2'), t('fieldSample3')] }]), 'fields');
  };
  const remove = (index: number) => { setDrafts({}); onChange(withFields(definition, fields.filter((_, at) => at !== index)), 'fields'); };
  return <Section title={t('fields')} memory="Fields" problems={problems} summary={fields.length ? fields.map(field => `{${field.name}}`).join(', ') : t('none')}>
    <p className="hint">{t('fieldsHint')}</p>
    <div className="field-cards">{fields.map((field, index) => {
      const problem = fieldNameProblem(field.name, fields.filter((_, at) => at !== index).map(other => other.name));
      return <div key={index} className="field-card">
        <div className="field-card-head">
          <label>{t('fieldName')}<span className="field-name-input">
            <input value={field.name} maxLength={30} spellCheck={false} aria-invalid={Boolean(problem)} aria-describedby={problem ? `field-problem-${index}` : undefined}
              onChange={event => set(index, { ...field, name: event.target.value.replace(/[^A-Za-z0-9]/g, '') }, 'name')} /></span></label>
          <button type="button" className="icon-button danger-icon" aria-label={t('removeField', { name: field.name })} title={t('removeField', { name: field.name })} onClick={() => remove(index)}>
            <Icon name="trash-2" size={14} /></button>
        </div>
        {problem && <p className="hint warn" id={`field-problem-${index}`}>{t(problem)}</p>}
        <label>{t('fieldValues', { count: field.values.length })}<textarea rows={4} value={drafts[index] ?? field.values.join('\n')}
          onChange={event => { const text = event.target.value; setDrafts(current => ({ ...current, [index]: text })); const values = valuesOf(text); if (values.length) set(index, { ...field, values }, 'values'); }}
          onBlur={() => setDrafts(current => { const copy = { ...current }; delete copy[index]; return copy; })} /></label>
        <p className="hint">{t('fieldUse', { token: `{${field.name}}`, list: `{${field.name} | pick:2 | list}` })}</p>
      </div>;
    })}</div>
    <button type="button" className="small-button with-icon" disabled={fields.length >= MAX_PLACEHOLDER_FIELDS} onClick={add}><Icon name="plus" size={14} />{t('addField')}</button>
  </Section>;
}
