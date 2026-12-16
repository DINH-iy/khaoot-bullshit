import { useState } from 'react';
import { FONTS, TEXT_TYPES, type FontName, type FullTheme, type TextType, type TextTypeStyle, type Theme } from '@party/contracts';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { ColorPicker } from '../../ui/color-picker.js';
import { Dropdown } from '../../ui/dropdown.js';
import { fontLabel } from './font-fields.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import type { Definition, Stage } from '../model.js';

const t = (key: TextKeyOf<'editor-look'>, values?: Record<string, string | number>) => translate('editor-look', key, values);
const NAMES = { heading: 'typeHeading', body: 'typeBody', small: 'typeSmall' } as const satisfies Record<TextType, TextKeyOf<'editor-look'>>;

/**
 * Text types (owner, 15 Dec 2026): headings, body text and small text each with their own font, size, colour and weight,
 * for every slide. The look's own fonts stay the standard; a font the look uses (also an uploaded one) can be picked.
 */
export function TextTypeFields({ layer, full, onChange }: { layer: Theme; full: FullTheme; onChange: (textTypes: Theme['textTypes']) => void }) {
  const types = layer.textTypes ?? {};
  const set = (type: TextType, patch: Partial<TextTypeStyle>) => {
    const next: TextTypeStyle = { ...(types[type] ?? {}), ...patch };
    for (const key of Object.keys(next) as (keyof TextTypeStyle)[]) if (next[key] === undefined) delete next[key];
    const all = { ...types, [type]: Object.keys(next).length ? next : undefined };
    for (const key of TEXT_TYPES) if (!all[key]) delete all[key];
    onChange(Object.keys(all).length ? all : undefined);
  };
  // The built-in fonts, and the look's own uploaded fonts.
  const uploaded = [full.font, full.headingFont, ...TEXT_TYPES.map(type => full.textTypes[type]?.font)].flatMap(font => font && typeof font !== 'string' ? [font] : []);
  const fontOptions = [{ value: '', label: t('typeFontLook') }, ...(Object.keys(FONTS) as FontName[]).map(font => ({ value: font, label: fontLabel(font) })),
    ...[...new Map(uploaded.map(font => [font.id, font])).values()].map(font => ({ value: `upload:${font.id}`, label: font.name }))];
  const fontValue = (style: TextTypeStyle | undefined) => !style?.font ? '' : typeof style.font === 'string' ? style.font : `upload:${style.font.id}`;
  const fontFrom = (value: string): TextTypeStyle['font'] => !value ? undefined : value.startsWith('upload:') ? uploaded.find(font => `upload:${font.id}` === value) : value as FontName;
  return <div className="text-types">{TEXT_TYPES.map(type => { const style = types[type]; const shown = full.textTypes[type];
    return <fieldset key={type} className="text-type">
      <legend>{t(NAMES[type])}</legend>
      <label>{t('typeFont')}<Dropdown label={`${t(NAMES[type])} · ${t('typeFont')}`} value={fontValue(style)} onChange={value => set(type, { font: fontFrom(value) })} options={fontOptions} /></label>
      <label>{t('typeSize')}<span className="ed-unit"><input type="number" min={50} max={300} step={5} aria-label={`${t(NAMES[type])} · ${t('typeSize')}`} value={shown?.scale ?? 100}
        onChange={event => { const value = Math.round(Number(event.target.value)); if (value >= 50 && value <= 300) set(type, { scale: value === 100 ? undefined : value }); }} />%</span></label>
      <div className="text-type-color"><span>{t('typeColor')}</span>
        <ColorPicker className="color-field" value={shown?.color ?? full.colors.text} label={`${t(NAMES[type])} · ${t('typeColor')}`} onChange={color => set(type, { color })}>
          <span className="color-field-text"><code>{(shown?.color ?? full.colors.text).toUpperCase()}</code></span></ColorPicker>
        {style?.color && <button type="button" className="small-button" onClick={() => set(type, { color: undefined })}>{t('typeColorLook')}</button>}</div>
      <label>{t('typeWeight')}<Dropdown label={`${t(NAMES[type])} · ${t('typeWeight')}`} value={style?.bold === undefined ? '' : style.bold ? 'bold' : 'normal'}
        onChange={value => set(type, { bold: value === '' ? undefined : value === 'bold' })}
        options={[{ value: '', label: t('typeWeightLook') }, { value: 'bold', label: t('typeWeightBold') }, { value: 'normal', label: t('typeWeightNormal') }]} /></label>
      {style && <button type="button" className="small-button text-type-reset" onClick={() => onChange((() => { const all = { ...types }; delete all[type]; return Object.keys(all).length ? all : undefined; })())}>{t('typeReset')}</button>}
    </fieldset>; })}</div>;
}

const OWN_STYLE = ['font', 'scale', 'color', 'bold'] as const;
/** A text's own font, size, colour and weight taken away (its marks keep bold, italic and underline): it follows its type. */
function plain<T extends Record<string, unknown>>(style: T): { value: T; changed: boolean } {
  let changed = false; const value: Record<string, unknown> = { ...style };
  for (const key of OWN_STYLE) if (value[key] !== undefined) { delete value[key]; changed = true; }
  if (Array.isArray(value['marks'])) {
    const marks = (value['marks'] as Record<string, unknown>[]).map(mark => { const next = { ...mark };
      for (const key of ['font', 'scale', 'color'] as const) if (next[key] !== undefined) { delete next[key]; changed = true; } return next; })
      .filter(mark => Object.keys(mark).some(key => key !== 'start' && key !== 'end'));
    if (marks.length) value['marks'] = marks; else delete value['marks'];
  }
  return { value: value as T, changed };
}

/** Every slide's texts follow the text types (Use on every slide): the game changed, and how many scenes changed. */
export function followTextTypes(definition: Definition): { definition: Definition; scenes: number } {
  let scenes = 0;
  const stage = (current: Stage): Stage => {
    let changed = false; const next: Stage = { ...current };
    for (const field of ['promptStyle', 'titleStyle'] as const) {
      const style = current[field] as Record<string, unknown> | undefined;
      if (!style) continue; const result = plain(style); if (!result.changed) continue;
      changed = true; if (Object.keys(result.value).length) next[field] = result.value; else delete next[field];
    }
    const boxes = (list: unknown) => Array.isArray(list) ? (list as Record<string, unknown>[]).map(box => { const result = plain(box); if (result.changed) changed = true; return result.value; }) : list;
    if (current['textBoxes']) next['textBoxes'] = boxes(current['textBoxes']);
    const screens = current['screens'] as Record<string, Record<string, unknown> | undefined> | undefined;
    if (screens) next['screens'] = Object.fromEntries(Object.entries(screens).map(([name, look]) => [name, look?.['textBoxes'] ? { ...look, textBoxes: boxes(look['textBoxes']) } : look]));
    if (changed) scenes++;
    return changed ? next : current;
  };
  const next = { ...definition, nodes: definition.nodes.map(node => ({ ...node, stages: node.stages.map(stage) })) };
  return { definition: scenes ? next as Definition : definition, scenes };
}

/** Use on every slide, with its question first (it changes many scenes at once; one undo step). */
export function ApplyTextTypes({ definition, apply }: { definition: Definition; apply: (next: Definition, notice: string) => void }) {
  const [asking, setAsking] = useState<number | null>(null);
  return <div className="text-types-apply">
    <button type="button" className="small-button" onClick={() => { const { scenes } = followTextTypes(definition); if (scenes) setAsking(scenes); else apply(definition, t('typesNothing')); }}>{t('typesApply')}</button>
    <p className="hint">{t('typesApplyHint')}</p>
    {asking !== null && <ConfirmApply count={asking} onConfirm={() => { setAsking(null); apply(followTextTypes(definition).definition, t('typesApplied')); }} onCancel={() => setAsking(null)} />}
  </div>;
}
function ConfirmApply({ count, onConfirm, onCancel }: { count: number; onConfirm: () => void; onCancel: () => void }) {
  return <ConfirmDialog title={t('typesApplyAsk')} text={t('typesApplyText', { count })} confirm={t('typesApplyConfirm')} onConfirm={onConfirm} onCancel={onCancel} />;
}
