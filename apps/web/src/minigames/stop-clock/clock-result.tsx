import { useLanguage } from '../../i18n/language.js';
import { useTexts } from '../../i18n/texts.js';
import { ResultFacts } from '../shared/result-facts.js';
import { Icon } from '../../presentation/icons.js';
import './stop-clock.css';

export function ClockResult({ target, elapsed }: { target: number; elapsed?: number | null | undefined }) {
  const language = useLanguage();
  const controls = useTexts('controls');
  const t = useTexts('minigame-phone-results');
  const time = (ms: number) => (ms / 1000).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return <div className="mg-clock-result" role="status">
    <ResultFacts facts={[[t('target'), `${time(target)} s`], [t('stopped'), elapsed == null ? '—' : `${time(elapsed)} s`]]} />
    {elapsed != null && <p className="mg-personal-note">{controls('off', { off: time(Math.abs(elapsed - target)) })}</p>}
  </div>;
}

/** Done, while the others play (page 53, 11): your time big, the target in a chip under it. */
export function ClockDone({ elapsed, target }: { elapsed: number; target: number }) {
  const language = useLanguage();
  const t = useTexts('minigame-phone-results');
  const time = (ms: number) => (ms / 1000).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return <div className="clock-done" aria-hidden="true">
    <p className="clock-done-time">{time(elapsed)}<small>s</small></p>
    <span className="mg-chip"><Icon name="target" size={22} className="mg-chip-target" /><span className="visually-hidden">{t('target')}:</span>{time(target)}</span>
  </div>;
}
