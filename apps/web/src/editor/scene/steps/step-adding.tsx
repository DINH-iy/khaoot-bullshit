import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import type { TextKeyOf } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import type { Stage } from '../../model.js';
import { Sheet } from '../../shell/popover.js';
import { stepName } from './step-line.js';
import { SmallScreen } from './small-screen.js';
import { hasStep, stepId, type StepKey } from './step-model.js';

type T = (key: TextKeyOf<'scene-steps'>, values?: Record<string, string | number>) => string;
type Side = 'before' | 'after';

const CARD = 132; const SMALLEST = 104; const GAP = 12; const EDGE = 19;
/** How far the row reaches past the + it grows out of. */
const PAST = 49;

/**
 * The row of real pictures that grows out of a + of the line (canvas page 72): every step that side can have, in the order
 * they play, with a tick on the ones the scene has. On a phone it is a sheet.
 */
export function AddSteps({ side, steps, stage, phone, anchor, within, t, picture, pick, close }: {
  side: Side | undefined; steps: StepKey[]; stage: Stage; phone: boolean; anchor: RefObject<HTMLButtonElement | null> | undefined; within: RefObject<HTMLDivElement | null>; t: T;
  picture: (step: StepKey) => ReactNode; pick: (step: StepKey, from: HTMLElement | null) => void; /** `back`: the focus returns to the +. */ close: (back?: boolean) => void;
}) {
  const row = useRef<HTMLDivElement>(null); const [place, setPlace] = useState<{ left: number; width: number; card: number; from: number }>();
  // What closes shrinks back into its +, so it is drawn a moment longer.
  const [last, setLast] = useState<{ side: Side; steps: StepKey[] }>(); const open = Boolean(side);
  const shown = side ? { side, steps } : last;
  useEffect(() => { if (side) { setLast({ side, steps }); return; } const timer = setTimeout(() => setLast(undefined), 300); return () => clearTimeout(timer); }, [side, steps.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!side || phone || !anchor?.current || !within.current) return;
    const measure = () => {
      const line = within.current!.getBoundingClientRect(); const button = anchor.current!.getBoundingClientRect(); const plus = button.left + button.width / 2 - line.left; const room = line.width;
      // Side by side as long as the pictures can still be made out, else on more rows.
      const across = Math.min(steps.length, Math.max(2, Math.floor((room - 2 * EDGE + GAP) / (SMALLEST + GAP)))); const card = Math.min(CARD, Math.floor((room - 2 * EDGE - GAP * (across - 1)) / across));
      const width = across * card + (across - 1) * GAP + 2 * EDGE; const left = Math.max(0, Math.min(room - width, side === 'before' ? plus - PAST : plus + PAST - width));
      setPlace({ left, width, card, from: plus - left });
    };
    measure(); const watch = new ResizeObserver(measure); watch.observe(within.current); return () => watch.disconnect();
  }, [side, steps.length, phone, anchor, within]);
  useEffect(() => {
    if (!side || phone) return;
    (row.current?.querySelector<HTMLElement>('.add-card:not([aria-disabled])') ?? row.current?.querySelector<HTMLElement>('.add-card'))?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => { const target = event.target as Element; if (!row.current?.contains(target) && !target.closest?.('.line-plus')) close(); };
    const key = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); close(true); } };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key); };
  }, [side, phone, close]);
  if (!shown) return null;
  const title = t(shown.side === 'before' ? 'addBefore' : 'addAfter');
  const cards = (width: number, menu: boolean) => shown.steps.map((step, at) => { const added = hasStep(stage, step); const full = added && open;
    return <button key={stepId(step)} type="button" role={menu ? 'menuitem' : undefined} className="add-card" aria-disabled={full || undefined} data-added={full || undefined} tabIndex={menu && at ? -1 : undefined} style={{ '--at': at, width } as CSSProperties}
      onClick={event => { if (!added) pick(step, event.currentTarget.querySelector('.add-picture')); }}>
      <span className={`add-picture${step.name === 'custom' && !added ? ' is-empty' : ''}`} style={{ width, height: width * 9 / 16 }}>{step.name === 'custom' && !added ? <Icon name="plus" size={22} /> : <SmallScreen width={width}>{picture(step)}</SmallScreen>}</span>
      <span className="add-name">{stepName(t, step.name === 'custom' ? { ...step, slide: 0 } : step)}{full && <span className="visually-hidden">, {t('added')}</span>}</span>
      {full && <span className="add-tick" aria-hidden="true"><Icon name="check" size={15} /></span>}</button>; });
  if (phone) return open ? <Sheet label={title} className="add-sheet" onClose={() => close(true)}><div className="add-sheet-head"><h2>{title}</h2><button type="button" className="add-sheet-close ui-press" aria-label={t('close')} onClick={() => close(true)}><Icon name="x" size={18} /></button></div>
    <div className="add-cards">{cards(148, false)}</div></Sheet> : null;
  const walk = (event: KeyboardEvent<HTMLDivElement>) => { const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : event.key === 'Home' || event.key === 'End' ? 0 : undefined; if (step === undefined) return;
    event.preventDefault(); const all = [...event.currentTarget.querySelectorAll<HTMLElement>('.add-card')]; const at = all.indexOf(document.activeElement as HTMLElement);
    all[event.key === 'Home' ? 0 : event.key === 'End' ? all.length - 1 : (at + step + all.length) % all.length]?.focus(); };
  return <div ref={row} role="menu" aria-label={title} className="add-row" data-closing={!open || undefined} inert={!open} onKeyDown={walk}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && !(event.relatedTarget as Element).closest('.line-plus')) close(); }}
    style={place ? { left: place.left, width: place.width, '--from': `${place.from}px` } as CSSProperties : { visibility: 'hidden' }}>
    <b className="add-title" aria-hidden="true">{title}</b><div className="add-cards">{place && cards(place.card, true)}</div></div>;
}

/** The picked picture falls onto the line and becomes its stop, while the line makes room. Nothing waits for it. */
export function flyToLine(stop: HTMLElement, from: HTMLElement | null, layer: HTMLElement) {
  const disc = stop.querySelector<HTMLElement>('.line-disc'); const name = stop.querySelector<HTMLElement>('.line-name'); if (!disc || !stop.animate) return;
  const there = disc.getBoundingClientRect(); const here = from?.getBoundingClientRect(); const time = 640;
  stop.animate([{ flexGrow: 0 }, { flexGrow: 1.75, offset: .45 }, { flexGrow: 1.75, offset: .62 }, { flexGrow: 1 }], { duration: time, easing: 'ease-out' });
  for (const part of [disc, name]) part?.animate([{ opacity: 0 }, { opacity: 0, offset: .82 }, { opacity: 1 }], { duration: time });
  if (!from || !here?.width) return;
  const picture = from.cloneNode(true) as HTMLElement; const base = layer.getBoundingClientRect(); picture.classList.add('is-flying');
  picture.style.left = `${here.left - base.left}px`; picture.style.top = `${here.top - base.top}px`; layer.append(picture);
  const to = `translate(${there.left + there.width / 2 - here.left - here.width / 2}px, ${there.top + there.height / 2 - here.top - here.height / 2}px)`;
  const flight = picture.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.09)', opacity: 1, offset: .12, easing: 'cubic-bezier(.4, 0, .3, 1)' }, { transform: `${to} scale(1.09)`, opacity: 1, offset: .62 },
    { transform: `${to} scale(.3)`, opacity: 1, offset: .92 }, { transform: `${to} scale(.24)`, opacity: 0 }], { duration: time, fill: 'forwards' });
  flight.onfinish = flight.oncancel = () => picture.remove();
}
