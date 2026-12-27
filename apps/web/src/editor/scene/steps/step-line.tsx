import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import type { IconName } from '../../../presentation/icons.js';
import { useMatches } from '../../shell/bar-model.js';
import { Icon } from '../../controls/icons.js';
import type { Stage } from '../../model.js';
import type { SettingKind } from '../settings/setting-list.js';
import { AddSteps, flyToLine } from './step-adding.js';
import { sceneStops } from './scene-stops.js';
import { SmallScreen } from './small-screen.js';
import { sameStep, stepChoices, stepIcon, stepId, stepsOn, type StepKey } from './step-model.js';
import './line.css';

type T = (key: TextKeyOf<'scene-steps'>, values?: Record<string, string | number>) => string;

/** A step's name, as the line, the panel and the scene list say it. */
export function stepName(t: T, step: StepKey): string {
  // The author's own slides after the first are numbered: Your own slide 2, 3…
  if (step.name === 'custom' && step.slide) return `${t('custom')} ${step.slide + 1}`;
  return t(step.name);
}

/** A part of the scene itself on the line, in place of its question and answer: Pick teams' Make teams, Set up and The teams. */
export interface ScenePhase { key: string; label: string; icon: IconName; on: boolean; pick: () => void; /** Smaller, as the steps around the scene are. */ small?: boolean; /** Paler: the room passes over it. It can still be chosen. */ skipped?: boolean; title?: string }
interface Stop { key: string; label: string; icon: IconName; on: boolean; pick: () => void; main: boolean; skipped?: boolean | undefined; disabled?: boolean | undefined; title?: string | undefined; picture: () => ReactNode }

/** Where a picture stands in the line: big when pointed at, a little smaller on a phone. */
const PICTURE = 156; const PHONE_PICTURE = 88;

/**
 * The line under the Scene editor's canvas (canvas page 72): everything the room sees for this scene, in the order it is
 * played. Its own parts are the big stops, the steps before and after it the small ones, and a + at each end adds one. A
 * stop that is pointed at grows into a small picture of its screen, in its own place; pressing it shows it on the canvas
 * and its settings in the panel. On a touch screen the chosen stop is that picture all the time.
 */
export function StepLine({ stage, kind, selected, select, add, picture, scenePicture, phone, readOnly, reveal, revealing, setRevealing, phases, territory }: {
  stage: Stage; kind: SettingKind; selected: StepKey | undefined; select: (step: StepKey | undefined) => void; add: (step: StepKey) => void;
  /** The real screen of a step, and of a part of the scene (`play`, `reveal` or a phase's key). */ picture: (step: StepKey) => ReactNode; scenePicture: (part: string) => ReactNode;
  phone: boolean; readOnly: boolean; /** The scene can show its result on the canvas. */ reveal: boolean; revealing: boolean; setRevealing: (on: boolean) => void;
  phases?: ScenePhase[] | undefined; /** Territory is on in Game settings › Teams: its step is offered. */ territory: boolean;
}) {
  const t = useTexts('scene-steps') as T; const still = useMatches('(prefers-reduced-motion: reduce)'); const touch = useMatches('(hover: none)') || phone;
  const box = useRef<HTMLDivElement>(null); const scroller = useRef<HTMLDivElement>(null); const flight = useRef<HTMLDivElement>(null);
  const plus = { before: useRef<HTMLButtonElement>(null), after: useRef<HTMLButtonElement>(null) };
  const [menu, setMenu] = useState<'before' | 'after'>(); const [said, setSaid] = useState('');

  // The stop under the pointer or the keyboard. Its picture stays a moment longer than that, to fade out.
  const [pointed, setPointed] = useState<string>(); const [drawn, setDrawn] = useState<string>();
  useEffect(() => { if (pointed) { setDrawn(pointed); return; } const timer = setTimeout(() => setDrawn(undefined), 320); return () => clearTimeout(timer); }, [pointed]);

  const [play, result] = sceneStops(kind);
  const own: Stop[] = phases ? phases.map(phase => ({ key: phase.key, label: phase.label, icon: phase.icon, main: !phase.small, on: !selected && phase.on, skipped: phase.skipped, title: phase.title,
    pick: () => { select(undefined); phase.pick(); }, picture: () => scenePicture(phase.key) }))
    : [{ key: 'play', label: t(play.name), icon: play.icon, main: true, on: !selected && !revealing, pick: () => { setRevealing(false); select(undefined); }, picture: () => scenePicture('play') },
      { key: 'reveal', label: t(result.name), icon: result.icon, main: true, on: !selected && revealing, disabled: !reveal, title: reveal ? undefined : t('noResultHere'), pick: () => { select(undefined); setRevealing(true); }, picture: () => scenePicture('reveal') }];
  const stopOf = (step: StepKey): Stop => ({ key: stepId(step), label: stepName(t, step), icon: stepIcon(step), main: false, on: sameStep(step, selected), pick: () => select(step), picture: () => picture(step) });
  const stops = [...stepsOn(stage, 'before').map(stopOf), ...own, ...stepsOn(stage, 'after').map(stopOf)];
  const chosen = stops.find(stop => stop.on)?.key;

  // A line longer than its place scrolls; the chosen stop stays in view.
  const toView = useCallback((key: string | undefined, smooth: boolean) => {
    const line = scroller.current; const stop = key && line?.querySelector<HTMLElement>(`[data-stop="${CSS.escape(key)}"]`); if (!line || !stop || line.scrollWidth <= line.clientWidth + 1) return;
    line.scrollTo({ left: stop.offsetLeft + stop.offsetWidth / 2 - line.clientWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
  }, []);
  useEffect(() => toView(chosen, !still), [chosen, stops.length, still, toView]);

  const close = useCallback((back = false) => setMenu(open => { if (back && open) plus[open].current?.focus(); return undefined; }), []); // eslint-disable-line react-hooks/exhaustive-deps
  // A step that is picked drops from the row of pictures onto the line, where its stop makes room for it.
  const landing = useRef<{ key: string; from: HTMLElement | null }>(undefined);
  const pick = (step: StepKey, from: HTMLElement | null) => {
    landing.current = { key: stepId(step), from }; setSaid(t('addedNow', { step: stepName(t, step) })); add(step); close(true);
  };
  useLayoutEffect(() => {
    const land = landing.current; const stop = land && scroller.current?.querySelector<HTMLElement>(`[data-stop="${CSS.escape(land.key)}"]`); if (!land || !stop) return;
    landing.current = undefined; toView(land.key, false);
    if (!still && flight.current) flyToLine(stop, land.from, flight.current);
  });

  const end = (side: 'before' | 'after') => <li className="line-end"><button ref={plus[side]} type="button" className="line-plus ui-press" aria-haspopup={phone ? 'dialog' : 'menu'} aria-expanded={menu === side} disabled={readOnly}
    aria-label={t(side === 'before' ? 'addBefore' : 'addAfter')} title={t(side === 'before' ? 'addBefore' : 'addAfter')} onClick={() => setMenu(menu === side ? undefined : side)}><Icon name="plus" size={phone ? 16 : 18} /></button></li>;
  const size = phone ? PHONE_PICTURE : PICTURE;
  return <div ref={box} className={`scene-line${phone ? ' is-phone' : ''}`} role="group" aria-label={t('stripLabel')} style={{ '--stops': stops.length + 2 } as React.CSSProperties}>
    <div ref={scroller} className="line-scroll"><ol className="line-stops">
      {end('before')}
      {stops.map(stop => { const open = !stop.disabled && (pointed === stop.key || (touch && stop.on)); const mounted = open || drawn === stop.key;
        return <li key={stop.key} data-stop={stop.key} className={`line-stop${stop.main ? ' is-main' : ''}`} data-on={stop.on || undefined} data-open={open || undefined} data-skipped={stop.skipped || stop.disabled || undefined}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setPointed(stop.key); }} onPointerLeave={() => setPointed(now => now === stop.key ? undefined : now)}>
          <span className="line-disc" aria-hidden="true"><span className="line-icon"><Icon name={stop.icon} size={stop.main ? phone ? 17 : 20 : phone ? 17 : 15} /></span>
            <span className="line-picture">{mounted && <SmallScreen width={size}>{stop.picture()}</SmallScreen>}</span></span>
          <button type="button" className="line-hit" aria-pressed={stop.on} aria-label={stop.label} title={stop.title} disabled={stop.disabled} onClick={stop.pick}
            onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setPointed(stop.key); }} onBlur={() => setPointed(now => now === stop.key ? undefined : now)} />
          <span className="line-name" aria-hidden="true">{stop.label}</span></li>; })}
      {end('after')}
    </ol></div>
    <AddSteps side={menu} phone={phone} stage={stage} anchor={menu ? plus[menu] : undefined} within={box} t={t} picture={picture} pick={pick} close={close}
      steps={menu ? stepChoices(stage, menu).filter(step => step.name !== 'territory' || territory) : []} />
    <div ref={flight} className="line-flight" aria-hidden="true" />
    <span className="visually-hidden" role="status">{said}</span>
  </div>;
}
