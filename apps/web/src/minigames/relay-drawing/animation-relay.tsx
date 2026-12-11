import { useEffect, useState } from 'react';
import { ANIMATION_WORDS, type Drawing } from '@party/contracts';
import { useDrawings, DrawingView } from '../../drawing/drawing-view.js';
import { useLanguage } from '../../i18n/language.js';
import { useTexts } from '../../i18n/texts.js';

// The relay's words in each language (one list per game language; a test checks every language has one).
export const ANIMATION_WORD_LISTS: Record<string, readonly string[]> = {
  en: ANIMATION_WORDS,
  nl: ['raket', 'schildpad', 'vulkaan', 'skateboard', 'octopus', 'sneeuwpop', 'helikopter', 'kikker', 'waterval', 'trein', 'robot', 'ballon'],
  de: ['Rakete', 'Schildkröte', 'Vulkan', 'Skateboard', 'Oktopus', 'Schneemann', 'Hubschrauber', 'Frosch', 'Wasserfall', 'Zug', 'Roboter', 'Ballon'],
  ro: ['rachetă', 'țestoasă', 'vulcan', 'skateboard', 'caracatiță', 'om de zăpadă', 'elicopter', 'broască', 'cascadă', 'tren', 'robot', 'balon'],
};

/** The words in the app's language; English for a language that has no list yet. */
export const useAnimationWords = (): readonly string[] => ANIMATION_WORD_LISTS[useLanguage()] ?? ANIMATION_WORDS;

export function DrawingAnimation({ sessionId, assetIds, label }: { sessionId: string; assetIds: string[]; label: string }) {
  const drawings = useDrawings(sessionId, assetIds);
  return <AnimationFrames drawings={drawings} label={label} />;
}

export function AnimationFrames({ drawings, label }: { drawings: Drawing[]; label: string }) {
  const t = useTexts('animation-relay');
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(() => !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const count = drawings.length;
  useEffect(() => {
    if (!playing || count < 2) return;
    const timer = setInterval(() => setFrame(value => (value + 1) % count), 450);
    return () => clearInterval(timer);
  }, [playing, count]);
  const at = count ? frame % count : 0;
  const drawing = drawings[at];
  return <div className="drawing-animation">
    <DrawingView drawings={drawing ? [drawing] : []} label={label} />
    {count > 1 && <div className="actions">
      <button type="button" className="small-button" onClick={() => setPlaying(value => !value)}>{t(playing ? 'pause' : 'play')}</button>
      {!playing && <button type="button" className="small-button" onClick={() => setFrame(value => (value + 1) % count)}>{t('next')}</button>}
      {!playing && <span className="hint">{t('frame', { frame: at + 1, total: count })}</span>}
    </div>}
  </div>;
}
