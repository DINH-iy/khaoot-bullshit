import { useState } from 'react';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import type { Definition, Stage } from '../model.js';

const t = (key: TextKeyOf<'editor-look'>, values?: Record<string, string | number>) => translate('editor-look', key, values);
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
