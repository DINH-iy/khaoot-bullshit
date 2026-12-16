import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import { Sheet } from '../../shell/popover.js';
import type { IconName } from '../../../presentation/icons.js';
import type { Stage } from '../../model.js';
import { hasStep, sameStep, stepChoices, stepIcon, stepsOn, type StepKey } from './step-model.js';
import './steps.css';

type T = (key: TextKeyOf<'scene-steps'>, values?: Record<string, string | number>) => string;

/** A step's names: in full (menus, the panel) and short (the strip's tiles), and its line in the add menu. */
export function stepName(t: T, step: StepKey): string {
  return t(step.name === 'title' ? 'title' : step.name === 'explain' ? 'explain' : step.name === 'scores' ? (step.side === 'before' ? 'scoresFirst' : 'scores')
    : step.name === 'right' ? 'right' : step.name === 'points' ? 'points' : 'leader');
}
const shortName = (t: T, step: StepKey) => t(step.name === 'title' ? 'shortTitle' : step.name === 'explain' ? 'shortExplain' : step.name === 'scores' ? 'shortScores'
  : step.name === 'right' ? 'shortRight' : step.name === 'points' ? 'shortPoints' : 'shortLeader');
const menuLine = (t: T, step: StepKey) => t(step.name === 'title' ? 'menuTitle' : step.name === 'explain' ? 'menuExplain' : step.name === 'scores' ? (step.side === 'before' ? 'menuFirst' : 'menuScores')
  : step.name === 'right' ? 'menuRight' : step.name === 'points' ? 'menuPoints' : 'menuLeader');

/**
 * The row under the Scene editor's canvas (board ST_editor): Before with its +, the steps before the question, the scene,
 * the steps after the reveal, After with its +. A tile shows its step on the canvas and its settings in the panel; the
 * scene's tile goes back to the scene. The + opens the steps of that side with a real picture of each (`thumb`), in the
 * order they always play; hovering one previews it on the canvas (`preview`). On a phone the row is icons and the + a sheet.
 */
export function StepStrip({ stage, sceneName, sceneLine, sceneIcon, selected, select, add, remove, preview, thumb, phone, readOnly }: {
  stage: Stage; sceneName: string; sceneLine: string; sceneIcon: IconName; selected: StepKey | undefined; select: (step: StepKey | undefined) => void;
  add: (step: StepKey) => void; remove: (step: StepKey) => void; preview: (step: StepKey | undefined) => void; thumb: (step: StepKey) => ReactNode; phone: boolean; readOnly: boolean;
}) {
  const t = useTexts('scene-steps') as T;
  const [menu, setMenu] = useState<'before' | 'after'>();
  // The canvas follows the pointer after a short rest, and only leaving the whole menu clears it (owner, 15 Dec 2026: the
  // canvas flickered between the scene and a step while the pointer crossed the gaps between the options).
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hover = (step: StepKey | undefined, now = false) => { clearTimeout(hoverTimer.current); if (now) preview(step); else hoverTimer.current = setTimeout(() => preview(step), 120); };
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const close = () => { setMenu(undefined); hover(undefined, true); };
  const plus = (side: 'before' | 'after') => <button type="button" className="step-add ui-press" aria-expanded={menu === side} aria-haspopup={phone ? 'dialog' : 'menu'} disabled={readOnly}
    aria-label={t(side === 'before' ? 'addBeforeLabel' : 'addAfterLabel')} title={t(side === 'before' ? 'addBefore' : 'addAfter')} onClick={() => menu === side ? close() : setMenu(side)}>
    <Icon name={menu === side && !phone ? 'x' : 'plus'} size={phone ? 18 : 16} /></button>;
  const tile = (step: StepKey) => { const on = sameStep(step, selected);
    return <span key={step.name} className="step-tile-wrap">
      <button type="button" className={`step-tile ui-press is-${step.side}`} aria-pressed={on} aria-label={stepName(t, step)} title={stepName(t, step)} onClick={() => select(on ? undefined : step)}>
        <span className="step-tile-icon" aria-hidden="true"><Icon name={stepIcon(step)} size={16} /></span>{!phone && <span className="step-tile-name" aria-hidden="true">{shortName(t, step)}</span>}</button>
      {on && !readOnly && !phone && <button type="button" className="step-tile-remove ui-press" aria-label={t('removeNamed', { step: stepName(t, step) })} title={t('removeStep')} onClick={() => remove(step)}><Icon name="x" size={11} /></button>}
    </span>; };
  const items = menu ? stepChoices(stage, menu) : [];
  const list = menu && <StepMenu side={menu} phone={phone} t={t} onClose={close} onLeave={() => { if (!phone) hover(undefined); }}>
    {items.map(step => { const added = hasStep(stage, step);
      return <button key={step.name} type="button" role={phone ? undefined : 'menuitem'} className="step-menu-item ui-press" aria-disabled={added || undefined}
        onPointerEnter={() => { if (!added && !phone) hover(step); }} onFocus={() => { if (!added && !phone) hover(step, true); }}
        onClick={() => { if (added) return; add(step); setMenu(undefined); hover(undefined, true); }}>
        <span className="step-menu-thumb">{thumb(step)}</span>
        <span className="step-menu-words"><span className="step-menu-name">{stepName(t, step)}</span><span className="step-menu-line">{menuLine(t, step)}</span></span>
        {added ? <span className="step-menu-added"><Icon name="check" size={13} />{t('added')}</span> : <span className="step-menu-add">{t('add')}</span>}
      </button>; })}
  </StepMenu>;
  return <div className={`step-strip${phone ? ' is-phone' : ''}`} role="group" aria-label={t('stripLabel')}>
    <div className="step-side is-before">{!phone && <span className="step-side-label">{t('beforeShort')}</span>}
      <div className="step-tiles">{plus('before')}{stepsOn(stage, 'before').map(tile)}</div></div>
    {!phone && <span className="step-rule" aria-hidden="true" />}
    <div className="step-scene-side">{!phone && <span className="step-side-label">{t('theScene')}</span>}
      <button type="button" className="step-scene ui-press" aria-pressed={!selected} onClick={() => select(undefined)}>
        {!phone && <span className="step-scene-icon" aria-hidden="true"><Icon name={sceneIcon} size={16} /></span>}
        {phone ? <span className="step-scene-name">{t('sceneShort')}</span> : <span className="step-scene-words"><span className="step-scene-name">{sceneName}</span><span className="step-scene-line">{sceneLine}</span></span>}</button></div>
    {!phone && <span className="step-rule" aria-hidden="true" />}
    <div className="step-side is-after">{!phone && <span className="step-side-label">{t('afterShort')}</span>}
      <div className="step-tiles">{stepsOn(stage, 'after').map(tile)}{plus('after')}</div></div>
    {list}
  </div>;
}

/** The add menu over the strip (desktop) or a sheet (phone), with the line about the order under it. */
function StepMenu({ side, phone, t, onClose, onLeave, children }: { side: 'before' | 'after'; phone: boolean; t: T; onClose: () => void; onLeave: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phone) return;
    const outside = (event: PointerEvent) => { const target = event.target as Element; if (!box.current?.contains(target) && !target.closest?.('.step-add')) onClose(); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key); };
  }, [phone, onClose]);
  const title = t(side === 'before' ? 'addBefore' : 'addAfter');
  if (phone) return <Sheet label={title} className="step-sheet" onClose={onClose}>
    <div className="step-sheet-head"><h2>{title}</h2><button type="button" className="step-sheet-close ui-press" aria-label={t('close')} onClick={onClose}><Icon name="x" size={16} /></button></div>
    <div className="step-menu-list">{children}</div><p className="step-menu-foot">{t('orderShort')}</p></Sheet>;
  return <div ref={box} role="menu" aria-label={title} className={`step-menu is-${side}`} onPointerLeave={onLeave}>
    <div className="step-menu-head"><span>{title}</span><small>{t(side === 'before' ? 'introLook' : 'resultsLook')}</small></div>
    {children}
    <p className="step-menu-foot"><Icon name="info" size={13} />{t('orderFoot')}</p>
  </div>;
}
