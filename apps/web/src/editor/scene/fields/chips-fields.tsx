import { scoreChip, type SceneChip } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { scoreChipText } from '../../../room/question-stage.js';
import { SwitchRow } from '../../../ui/switch-row.js';
import type { Stage } from '../../model.js';

/** The chips a scene shows on the shared screen, for its Chips tab (owner, 15 Dec 2026). */
export function sceneChips(stage: Stage): SceneChip[] {
  if (stage.kind !== 'collect' && stage.kind !== 'vote' && stage.kind !== 'challenge') return [];
  return [
    'label',
    ...(stage.kind !== 'challenge' ? ['count' as const] : []),
    ...(scoreChip(stage) ? ['points' as const] : []),
    ...(stage.kind === 'challenge' ? ['judges' as const] : []),
    ...(stage.kind !== 'challenge' ? ['captains' as const] : []),
  ];
}

/**
 * The Chips tab: every chip the scene shows on the shared screen, each with a switch. Turned off, the chip's key goes in
 * the scene's `hideChips`; the list is left out when nothing is hidden.
 */
export function ChipsFields({ stage, edit, readOnly }: { stage: Stage; edit: (change: (current: Stage) => Stage, field?: string) => void; readOnly?: boolean | undefined }) {
  const t = useTexts('scene-chips');
  const chips = sceneChips(stage);
  const hidden = (Array.isArray(stage['hideChips']) ? stage['hideChips'] : []) as SceneChip[];
  const score = scoreChip(stage);
  const set = (chip: SceneChip, on: boolean) => edit(current => {
    const before = (Array.isArray(current['hideChips']) ? current['hideChips'] : []) as SceneChip[];
    const after = on ? before.filter(entry => entry !== chip) : [...new Set([...before, chip])];
    const next: Stage = { ...current };
    if (after.length) next['hideChips'] = after; else delete next['hideChips'];
    return next;
  }, 'hide-chips');
  if (!chips.length) return <p className="hint">{t('none')}</p>;
  return <>
    <p className="hint">{t('intro')}</p>
    {chips.map(chip => <SwitchRow key={chip} label={t(chip)} on={!hidden.includes(chip)} disabled={Boolean(readOnly)} onChange={on => set(chip, on)}
      hint={chip === 'points' ? (score ? scoreChipText(score) : '') : t(`${chip}Hint`)} />)}
  </>;
}
