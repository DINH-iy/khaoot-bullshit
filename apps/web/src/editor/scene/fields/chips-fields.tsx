import { scoreChip, type SceneChip } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Icon } from '../../../presentation/icons.js';
import { scoreChipText } from '../../../room/question-stage.js';
import type { Stage } from '../../model.js';

/** The chips a scene can show on the shared screen, for its Chips tab (owner, 15 Dec 2026). */
export function sceneChips(stage: Stage): SceneChip[] {
  if (stage.kind !== 'collect' && stage.kind !== 'vote' && stage.kind !== 'challenge') return [];
  return [
    'label',
    ...(stage.kind !== 'challenge' ? ['count' as const] : []),
    ...(scoreChip(stage) ? ['points' as const] : []),
    ...(stage.kind === 'challenge' ? ['judges' as const] : []),
    ...(stage.kind !== 'challenge' ? ['captains' as const] : []),
    'teams',
  ];
}

/** Hides a chip on one scene, or shows it again; `hideChips` is left out when nothing is hidden. */
export function setChipShown(stage: Stage, chip: SceneChip, shown: boolean): Stage {
  const before = (Array.isArray(stage['hideChips']) ? stage['hideChips'] : []) as SceneChip[];
  const after = shown ? before.filter(entry => entry !== chip) : [...new Set([...before, chip])];
  const next: Stage = { ...stage };
  if (after.length) next['hideChips'] = after; else delete next['hideChips'];
  return next;
}

/**
 * The Chips tab as a library (owner, 17 Dec 2026): the chips on this scene, each with a red remove, and under them every
 * chip the scene can show but does not, each with Add. A removed chip is never lost: it waits under Add a chip.
 */
export function ChipsFields({ stage, edit, readOnly }: { stage: Stage; edit: (change: (current: Stage) => Stage, field?: string) => void; readOnly?: boolean | undefined }) {
  const t = useTexts('scene-chips');
  const chips = sceneChips(stage);
  const hidden = (Array.isArray(stage['hideChips']) ? stage['hideChips'] : []) as SceneChip[];
  const score = scoreChip(stage);
  const set = (chip: SceneChip, on: boolean) => edit(current => setChipShown(current, chip, on), 'hide-chips');
  if (!chips.length) return <p className="hint">{t('none')}</p>;
  const hint = (chip: SceneChip) => chip === 'points' ? (score ? scoreChipText(score) : '') : t(`${chip}Hint`);
  const shown = chips.filter(chip => !hidden.includes(chip)); const waiting = chips.filter(chip => hidden.includes(chip));
  const row = (chip: SceneChip, on: boolean) => <li key={chip} className="chip-library-row" data-shown={on || undefined}>
    <span className="chip-library-icon" aria-hidden="true"><Icon name="bookmark" size={14} /></span>
    <span className="chip-library-text"><strong>{t(chip)}</strong>{hint(chip) && <span className="hint">{hint(chip)}</span>}</span>
    {on ? <button type="button" className="small-button icon-only danger-icon" disabled={Boolean(readOnly)} aria-label={t('removeChip', { name: t(chip) })} title={t('removeChip', { name: t(chip) })}
        onClick={() => set(chip, false)}><Icon name="trash-2" size={15} /></button>
      : <button type="button" className="small-button chip-library-add" disabled={Boolean(readOnly)} aria-label={t('addChip', { name: t(chip) })}
        onClick={() => set(chip, true)}><Icon name="plus" size={14} />{t('add')}</button>}
  </li>;
  return <div className="chip-library">
    <p className="hint">{t('intro')}</p>
    <section className="panel-group" aria-label={t('onScene')}><h3 className="panel-group-head">{t('onScene')}</h3>
      {shown.length ? <ul className="plain-list chip-library-list">{shown.map(chip => row(chip, true))}</ul> : <p className="hint">{t('noneShown')}</p>}</section>
    <section className="panel-group" aria-label={t('addTitle')}><h3 className="panel-group-head">{t('addTitle')}</h3>
      {waiting.length ? <ul className="plain-list chip-library-list">{waiting.map(chip => row(chip, false))}</ul> : <p className="hint">{t('allShown')}</p>}</section>
  </div>;
}
