import type { GameRoomSettings } from '@party/contracts';
import { WheelConfetti } from '../../room-extras/wheel-confetti.js';
import { useSoundSets } from '../../mixer/library-folders.js';
import { useEffect, useId, useRef, useState } from 'react';
import { buildLook, LookContext, useThemeStyle } from '../../presentation/look.js';
import { WheelDisc } from '../../room-extras/show-extras.js';
import { layerOf } from '../look/layer.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import type { Definition } from '../model.js';

import { trackWheelClicks, wheelAngle } from '../../room-extras/wheel-clicks.js';

/**
 * A test spin of a wheel in the editor: the real wheel, in the game's look, landing
 * on a random entry. Click the wheel (or Spin) to turn it; clicking again while it
 * turns gives it a boost, so it keeps going longer. Nothing is saved.
 */
export function WheelTest({ definition, wheel, onClose }: {
  definition: Definition; wheel: { title: string; entries: { label: string }[]; spinSeconds: number; colors?: string[] | undefined }; onClose: () => void;
}) {
  const cues = (definition['room'] as GameRoomSettings | undefined)?.eventCues;
  const folders = useSoundSets();
  const look = buildLook({ themes: [layerOf(definition, { kind: 'game' }).theme] });
  const style = useThemeStyle(look.theme);
  const entries = wheel.entries.map(entry => entry.label);
  const t = useTexts('editor-settings');
  const [result, setResult] = useState<number | null>(null); const [spinning, setSpinning] = useState(false); const [boosts, setBoosts] = useState(0);
  const stopClicks = useRef<(() => void) | null>(null);
  const box = useRef<HTMLDivElement>(null); const stage = useRef<HTMLDivElement>(null); const turning = useRef<Animation | null>(null); const id = useId();
  useEffect(() => { const previous = document.activeElement as HTMLElement | null; box.current?.querySelector<HTMLElement>('.actions button.accent')?.focus(); return () => { stopClicks.current?.(); turning.current?.cancel(); previous?.focus?.(); }; }, []);
  const spin = () => {
    const disc = stage.current?.querySelector<HTMLElement>('.wheel-disc'); if (!disc) return;
    const index = Math.floor(Math.random() * entries.length); const slice = 360 / entries.length;
    const boost = spinning ? boosts + 1 : 0; setBoosts(boost);
    // From where it is now, several turns (more with every boost), ending with the picked slice under the pointer.
    const from = wheelAngle(disc); const land = (360 - (index * slice + slice / 2)) % 360;
    const to = from + 360 * (5 + boost * 3) + ((land - from + 360) % 360);
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    stopClicks.current?.(); turning.current?.cancel(); setResult(null);
    if (still || typeof disc.animate !== 'function') { disc.style.transform = `rotate(${land}deg)`; setResult(index); return; }
    disc.style.transform = `rotate(${land}deg)`;
    // A boost starts fast from the current angle, so the wheel speeds up and keeps going.
    const animation = disc.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: wheel.spinSeconds * 1000 * (1 + boost * .4), easing: 'cubic-bezier(.15, .75, .2, 1)' });
    stopClicks.current = trackWheelClicks(disc, entries.length, animation, { cues, folders });
    turning.current = animation; setSpinning(true);
    animation.onfinish = () => { if (turning.current === animation) { setSpinning(false); setBoosts(0); setResult(index); } };
  };
  const status = result !== null ? entries[result] : spinning ? `${boosts > 1 ? t('boostTimes', { count: boosts }) : boosts ? t('boost') : t('turning')}…` : t('testHint');
  // Board DlgWheelTest: the whole popup in the game's look; the result (or what to do) in the bottom row, next to Boost and Spin.
  return <div className="ed-dialog-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <LookContext.Provider value={look}>
      <div ref={box} className="ed-dialog wheel-test" style={style} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
        <div className="wheel-test-head">
          <div><h2 id={`${id}-title`}>{t('testTitle', { title: wheel.title })}</h2><p>{t('testIntro')}</p></div>
          <button type="button" className="wheel-test-close" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={16} /></button>
        </div>
        <div ref={stage} className="wheel-test-stage">
          {/* Clicking the wheel itself does what the Spin button does (that button is the keyboard's way); while it turns, a boost. */}
          {result !== null && <WheelConfetti />}
          <div className={`wheel-hit${spinning ? ' turning' : ''}`} title={t(spinning ? 'clickBoost' : 'clickTurn')} onClick={spin}>
            <WheelDisc winner={result ?? undefined} entries={entries} index={result ?? 0} seconds={wheel.spinSeconds} spinKey="test" colors={wheel.colors} still /></div>
        </div>
        <div className="actions">
          <p className={`wheel-test-result${result !== null ? ' shown' : ''}`} role="status">{status}</p>
          {spinning && <button type="button" onClick={spin}>{t('boostTimes', { count: boosts + 2 })}</button>}
          <button type="button" className="accent" onClick={spin}>{t(result !== null ? 'spinAgain' : 'spin')}</button>
        </div>
      </div>
    </LookContext.Provider>
  </div>;
}
