import type { PaperTone } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Segmented } from './segmented.js';

/** Paper's switch: Light | Dark. In the style list, at the top of Look and in Room settings; it only swaps the colours. */
export function PaperToneSwitch({ value, onChange, label = false, full = true }: { value: PaperTone; onChange: (tone: PaperTone) => void; label?: boolean; full?: boolean }) {
  const t = useTexts('paper-tone');
  const control = <Segmented full={full} value={value} onChange={tone => { if (tone !== value) onChange(tone); }} options={[{ value: 'light', label: t('light') }, { value: 'dark', label: t('dark') }]} {...(label ? { label: t('label') } : {})} />;
  return label ? control : <div role="group" aria-label={t('label')}>{control}</div>;
}
