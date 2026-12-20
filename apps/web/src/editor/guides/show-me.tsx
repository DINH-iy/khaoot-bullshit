import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../controls/icons.js';
import { TOPICS, stepKey } from './guide-book.js';

const selectorOf = (target: string) => /^[.[#]/.test(target) ? target : `[data-guide~="${target}"]`;
const onScreen = (element: HTMLElement) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden' && !element.closest('[hidden], [inert], [aria-hidden="true"]');

/** The first element of a target that is on screen: a `data-guide` name, or a CSS selector; `a || b` tries a, then b. */
export function findTarget(target: string): HTMLElement | null {
  for (const choice of target.split(' || ')) for (const element of document.querySelectorAll<HTMLElement>(selectorOf(choice))) if (onScreen(element)) return element;
  return null;
}

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
async function waitFor(ready: () => boolean, stopped: () => boolean, ms = 2000) {
  const until = performance.now() + ms;
  while (performance.now() < until) { if (stopped()) return false; if (ready()) return true; await nextFrame(); }
  return ready();
}

/**
 * Opens the place a path of targets leads to: the deepest target on screen is clicked until the last one shows (a menu
 * opens, an editor or a tab is chosen). The last target, or null when the way there is not on this screen.
 */
export async function openPlace(path: readonly string[], stopped: () => boolean): Promise<HTMLElement | null> {
  for (let round = 0; round <= path.length; round += 1) {
    let deepest = -1; let element: HTMLElement | null = null;
    for (let index = path.length - 1; index >= 0 && !element; index -= 1) { element = findTarget(path[index]!); if (element) deepest = index; }
    if (!element || deepest < 0) return null;
    if (deepest === path.length - 1) return element;
    if (element.matches(':disabled')) return null;
    element.click();
    const further = await waitFor(() => path.slice(deepest + 1).some(target => findTarget(target)), stopped);
    if (!further || stopped()) return null;
  }
  return null;
}

const BUBBLE = 316; const GAP = 12; const EDGE = 12;
type Box = { left: number; top: number; width: number; height: number; radius: number };

/**
 * Show me (board GD_show): the rest of the editor dims, the target pulses with a ring, and a bubble under it says the
 * step, with *Back to the guide*. Clicking anything, ×, or Esc ends it; the editor stays as it is under it.
 */
export function ShowMe({ topic, step, onClose, onBack, onScene }: { topic: string; step: number; onClose: () => void; onBack: () => void; onScene: (kind: 'collect' | 'route') => void }) {
  const t = useTexts('guides'); const u = useTexts('guides-ui');
  const entry = TOPICS.get(topic); const wanted = entry?.topic.steps[step]; const path = wanted?.show ?? [];
  const [target, setTarget] = useState<HTMLElement | null>(); const [box, setBox] = useState<Box>();
  const bubble = useRef<HTMLDivElement>(null); const [bubbleHeight, setBubbleHeight] = useState(96);
  const close = useRef(onClose); close.current = onClose;

  useEffect(() => {
    let stopped = false; setTarget(undefined); setBox(undefined);
    if (wanted?.scene) onScene(wanted.scene);
    void openPlace(path, () => stopped).then(found => { if (!stopped) setTarget(found); });
    return () => { stopped = true; };
  }, [topic, step]);

  // Follow the target as it scrolls, moves or is drawn again.
  useEffect(() => {
    if (!target) return;
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    let element = target; let frame = 0; const last = path.at(-1)!;
    const follow = () => {
      if (!element.isConnected) { const again = findTarget(last); if (!again) { setBox(undefined); frame = requestAnimationFrame(follow); return; } element = again; }
      const rect = element.getBoundingClientRect(); const radius = Math.min(24, (parseFloat(getComputedStyle(element).borderTopLeftRadius) || 6) + 4);
      setBox(previous => previous && previous.left === rect.left && previous.top === rect.top && previous.width === rect.width && previous.height === rect.height ? previous
        : { left: rect.left, top: rect.top, width: rect.width, height: rect.height, radius });
      frame = requestAnimationFrame(follow);
    };
    follow(); return () => cancelAnimationFrame(frame);
  }, [target]);

  // Any click or Esc ends it: the click still reaches what was clicked (the ring and the dimming let it through).
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close.current(); } };
    const down = (event: PointerEvent) => { if (!bubble.current?.contains(event.target as Node)) close.current(); };
    window.addEventListener('keydown', key, true); window.addEventListener('pointerdown', down, true);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', down, true); };
  }, []);
  useLayoutEffect(() => { if (bubble.current) setBubbleHeight(bubble.current.offsetHeight); });
  useEffect(() => { bubble.current?.querySelector<HTMLElement>('.show-me-back')?.focus({ preventScroll: true }); }, [target === undefined]);

  if (!entry || target === undefined) return null;
  const count = entry.topic.steps.length; const text = t(stepKey(entry.topic, step));
  const width = Math.min(BUBBLE, innerWidth - EDGE * 2);
  const ring = box ? { left: box.left - 5, top: box.top - 5, width: box.width + 10, height: box.height + 10, borderRadius: box.radius } : undefined;
  const below = ring ? ring.top + ring.height + GAP + bubbleHeight <= innerHeight - EDGE : true;
  const centre = ring ? ring.left + ring.width / 2 : innerWidth / 2;
  const left = Math.max(EDGE, Math.min(innerWidth - width - EDGE, centre - width / 2));
  const top = !ring ? 72 : below ? ring.top + ring.height + GAP : Math.max(EDGE, ring.top - GAP - bubbleHeight);
  const arrow = Math.max(16, Math.min(width - 28, centre - left - 6));
  return <div className="show-me" data-target={target ? 'found' : 'missing'}>
    {ring ? <><div className="show-me-cut" style={ring} /><div className="show-me-ring" style={ring} /></> : <div className="show-me-dim" />}
    <div ref={bubble} role="status" className={`show-me-bubble${ring ? below ? ' is-below' : ' is-above' : ''}`} style={{ left, top, width }}>
      {ring && <span className="show-me-arrow" aria-hidden="true" style={{ left: arrow }} />}
      <div className="show-me-line"><p>{target ? text : <><strong>{u('notHere')}</strong> {u('notHereHint')}</>}</p>
        <button type="button" className="show-me-close ui-press" aria-label={u('close')} title={u('close')} onClick={onClose}><Icon name="x" size={13} /></button></div>
      <div className="show-me-line"><span className="show-me-step">{u('stepOf', { number: step + 1, count })}</span>
        <button type="button" className="show-me-back ui-press" onClick={onBack}><Icon name="book-open" size={13} />{u('backToGuide')}</button></div>
    </div>
  </div>;
}
