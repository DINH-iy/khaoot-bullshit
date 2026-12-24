import { BRICK_MAX_LIVES, BRICK_MAX_SECONDS, type BrickRaceSettings } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Dropdown } from '../../ui/dropdown.js';

export function BrickLivesField({ value, onChange, disabled }: {
  value: number | undefined; onChange: (value: number | undefined) => void; disabled?: boolean | undefined;
}) {
  const t = useTexts('brick-rally');
  return <label>{t('lives')}<Dropdown icon="heart" columns={3} value={String(value ?? '')} disabled={disabled} onChange={choice => onChange(Number(choice) || undefined)}
    options={[...Array.from({ length: BRICK_MAX_LIVES }, (_, index) => ({ value: String(index + 1), label: String(index + 1) })), { value: '', label: t('unlimited'), wide: true }]} /></label>;
}

export function BrickRaceRuleFields({ settings, onChange }: { settings: BrickRaceSettings; onChange: (settings: BrickRaceSettings) => void }) {
  const t = useTexts('brick-rally');
  const timer = settings.timerSeconds ?? BRICK_MAX_SECONDS;
  const times = [...new Set([5, 10, 15, 30, 45, 60, 90, BRICK_MAX_SECONDS, timer])].sort((a, b) => a - b);
  return <div className="brick-rule-fields">
    <BrickLivesField value={settings.lives} onChange={lives => onChange({ ...settings, lives })} />
    <label>{t('timer')}<Dropdown icon="timer" columns={3} value={String(timer)} onChange={choice => onChange({ ...settings, timerSeconds: Number(choice) })}
      options={times.map(seconds => ({ value: String(seconds), label: t('seconds', { seconds }) }))} /></label>
  </div>;
}
