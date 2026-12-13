import { useState } from 'react';
import { AWARD_SECONDS, type RoomSnapshot, type TextKey } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { useText } from '../../presentation/look.js';
import { useTexts } from '../../i18n/texts.js';
import { roomApi } from '../api.js';
import { useAwardIndex } from '../../room-extras/award-step.js';

/**
 * The host's controls for the end awards, under the screen once the game is over: back and on through the awards,
 * whether they move on by themselves and how many seconds each stays. The game sets the last two; the host can change
 * them here. The shared screen follows (room-extras/award-step.ts).
 */
export function AwardControls({ state, clockOffset, onSaved, onError }: { state: RoomSnapshot; clockOffset: number; onSaved: () => void; onError: (message: string) => void }) {
  const t = useTexts('host-room'); const look = useText();
  const slides = state.view.awards ?? [];
  const at = useAwardIndex(state, clockOffset);
  const [busy, setBusy] = useState(false);
  if (slides.length === 0) return null;
  const auto = state.settings.awardAuto !== false;
  const seconds = state.settings.awardSeconds ?? AWARD_SECONDS.standard;
  const slide = slides[at]!;
  const save = (fields: Record<string, unknown>) => {
    setBusy(true);
    void roomApi(`/api/rooms/${state.view.sessionId}/settings`, fields).then(onSaved, () => onError(t('settingFailed'))).finally(() => setBusy(false));
  };
  const go = (step: number) => save({ awardStep: { at: (at + step + slides.length) % slides.length } });
  const setSeconds = (value: number) => save({ awardSeconds: Math.max(AWARD_SECONDS.min, Math.min(AWARD_SECONDS.max, value)), awardStep: { at } });
  return <section className="hr-awards" aria-label={t('awardsControls')}>
    <div className="hr-awards-step" role="group" aria-label={t('awardsControls')}>
      <button type="button" className="hr-icon hr-awards-arrow" disabled={busy || slides.length < 2} aria-label={t('previousAward')} title={t('previousAward')} onClick={() => go(-1)}><Icon name="chevron-left" size={16} /></button>
      <span className="hr-awards-now" aria-live="polite"><small>{t('awardOf', { current: at + 1, total: slides.length })}</small>
        <strong>{slide.title ?? look(`stat.${slide.stat}` as TextKey)}</strong></span>
      <button type="button" className="hr-icon hr-awards-arrow" disabled={busy || slides.length < 2} aria-label={t('nextAward')} title={t('nextAward')} onClick={() => go(1)}><Icon name="chevron-right" size={16} /></button>
    </div>
    <span className="hr-grow" />
    <label className="hr-awards-auto"><span>{t('awardsAuto')}</span>
      <button type="button" role="switch" className="hr-switch" aria-checked={auto} disabled={busy || slides.length < 2}
        onClick={() => save({ awardAuto: !auto, awardStep: { at } })} /></label>
    <span className="hr-awards-seconds" role="group" aria-label={t('awardSeconds')}>
      <button type="button" className="hr-icon" disabled={busy || !auto || seconds <= AWARD_SECONDS.min} aria-label={t('awardsShorter')} title={t('awardsShorter')} onClick={() => setSeconds(seconds - 1)}><Icon name="minus" size={14} /></button>
      <span className="hr-awards-value">{t('secondsShort', { seconds })}</span>
      <button type="button" className="hr-icon" disabled={busy || !auto || seconds >= AWARD_SECONDS.max} aria-label={t('awardsLonger')} title={t('awardsLonger')} onClick={() => setSeconds(seconds + 1)}><Icon name="plus" size={14} /></button>
    </span>
  </section>;
}
