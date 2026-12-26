import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { Dropdown } from '../../../ui/dropdown.js';
import { Icon } from '../../controls/icons.js';
import { Sheet } from '../../shell/popover.js';
import type { IconName } from '../../../presentation/icons.js';
import type { Stage } from '../../model.js';
import { hasStep, sameStep, stepChoices, stepIcon, stepId, stepsOn, type StepKey } from './step-model.js';
import './steps.css';

type T = (key: TextKeyOf<'scene-steps'>, values?: Record<string, string | number>) => string;

/** A step's names: in full (menus, the panel) and short (the strip's tiles), and its line in the add menu. */
export function stepName(t: T, step: StepKey): string {
  // The author's own slides after the first are numbered: Your own slide 2, 3…
  if (step.name === 'custom' && step.slide) return `${t('custom')} ${step.slide + 1}`;
  return t(step.name === 'title' ? 'title' : step.name === 'explain' ? 'explain' : step.name === 'scores' ? (step.side === 'before' ? 'scoresFirst' : 'scores')
    : step.name === 'right' ? 'right' : step.name === 'points' ? 'points' : step.name === 'custom' ? 'custom' : step.name === 'territory' ? 'territory' : 'leader');
}
const menuLine = (t: T, step: StepKey) => t(step.name === 'title' ? 'menuTitle' : step.name === 'explain' ? 'menuExplain' : step.name === 'scores' ? (step.side === 'before' ? 'menuFirst' : 'menuScores')
  : step.name === 'right' ? 'menuRight' : step.name === 'points' ? 'menuPoints' : step.name === 'custom' ? 'menuCustom' : step.name === 'territory' ? 'menuTerritory' : 'menuLeader');

/** How wide the bar's full row is (px), for its container query: thumbnails, then stacks, then chips (board SceneBarOverflow). */
const bucket = (width: number) => Math.min(1500, Math.max(550, Math.round(width / 50) * 50));
function barWidths(before: number, after: number) {
  const many = before + after > 5; const tw = many ? 60 : 88; const gap = many ? 10 : 18; const link = many ? 12 : 28;
  // A side: its label, or its + and thumbnails with their arrows; an empty side's dashed slot. The scene's name shrinks first.
  const side = (count: number) => count ? Math.max(175, 38 + count * (tw + gap)) : 175;
  const scene = many ? 200 : 300;
  return { many, full: bucket(side(before) + side(after) + scene + 2 * link), stack: bucket(2 * 140 + scene + 20) };
}

/**
 * The row under the Scene editor's canvas (boards SceneBarBoard, SceneBarOverflow; ST_editor for the phone): the steps
 * before the question as numbered thumbnails, the scene as Question › Reveal, the steps after the reveal. A thumbnail
 * shows its step on the canvas and its settings in the panel; the scene's tile goes back to the scene. Each side's + opens
 * its steps with a real picture of each (`thumb`), in the order they always play; hovering one previews it on the canvas.
 * When the row does not fit the bar (a container query on the bar's own width), each side becomes a stack, then a chip,
 * which opens that side's steps in order. On a phone the row is icons and the + a sheet.
 */
/** A part of the scene in the bar's scene box: Question › Reveal, or Pick teams' Make teams › Set up › Final teams. */
/** `skipped`: greyed, as the room skips it (Set up with nothing to set up); it can still be chosen to see its settings. */
export type ScenePhase = { key: string; label: string; icon: IconName; on: boolean; pick: () => void; disabled?: boolean; skipped?: boolean; title?: string };
export function StepStrip({ stage, sceneName, sceneLine, sceneIcon, selected, select, add, remove, preview, thumb, phone, readOnly, reveal, revealing, setRevealing, phases, places, territory = false }: {
  /** Territory is on in Game settings › Teams: its step is offered (page 46, board 12). */ territory?: boolean;
  stage: Stage; sceneName: string; sceneLine: string; sceneIcon: IconName; selected: StepKey | undefined; select: (step: StepKey | undefined) => void;
  add: (step: StepKey) => void; remove: (step: StepKey) => void; preview: (step: StepKey | undefined) => void; thumb: (step: StepKey) => ReactNode; phone: boolean; readOnly: boolean;
  /** The scene can show its reveal on the canvas (a round with answers to pick). */ reveal?: boolean;
  /** The canvas shows the reveal (Reveal pressed). */ revealing?: boolean; setRevealing?: (on: boolean) => void;
  /** In place of Question › Reveal (Pick teams, owner 16 Dec 2026). */ phases?: ScenePhase[] | undefined;
  /** A map scene's places (page 46, board 02): Place 1 of 8, which the canvas shows. */ places?: { index: number; count: number; pick: (index: number) => void } | undefined;
}) {
  const t = useTexts('scene-steps') as T;
  const [menu, setMenu] = useState<'before' | 'after'>();
  // A side opened from its stack or chip: its steps in order, growing up from it (board SceneBarOverflow).
  const [opened, setOpened] = useState<'before' | 'after'>();
  // The canvas follows the pointer after a short rest, and only leaving the whole menu clears it (owner, 15 Dec 2026: the
  // canvas flickered between the scene and a step while the pointer crossed the gaps between the options).
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hover = (step: StepKey | undefined, now = false) => { clearTimeout(hoverTimer.current); if (now) preview(step); else hoverTimer.current = setTimeout(() => preview(step), 120); };
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const close = () => { setMenu(undefined); hover(undefined, true); };
  const openMenu = (side: 'before' | 'after') => { setOpened(undefined); if (menu === side) close(); else setMenu(side); };
  const items = menu ? stepChoices(stage, menu).filter(step => step.name !== 'territory' || territory) : [];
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
  if (phone) return <PhoneStrip stage={stage} t={t} selected={selected} select={select} menu={menu} plus={side => menu === side ? close() : setMenu(side)} readOnly={readOnly}>{list}</PhoneStrip>;

  const before = stepsOn(stage, 'before'); const after = stepsOn(stage, 'after');
  const widths = barWidths(before.length, after.length);
  const number = (step: StepKey) => step.side === 'before' ? before.findIndex(entry => sameStep(entry, step)) + 1 : before.length + 2 + after.findIndex(entry => sameStep(entry, step));
  const sideLabel = (side: 'before' | 'after') => t(side === 'before' ? 'barBefore' : 'barAfter');
  const plus = (side: 'before' | 'after') => <button type="button" className={`stepbar-plus ui-press is-${side}`} aria-expanded={menu === side} aria-haspopup="menu" disabled={readOnly}
    aria-label={t(side === 'before' ? 'addBeforeLabel' : 'addAfterLabel')} title={t(side === 'before' ? 'addBefore' : 'addAfter')} onClick={() => openMenu(side)}><Icon name="plus" size={15} /></button>;
  const slot = (side: 'before' | 'after') => <button type="button" className={`stepbar-slot ui-press is-${side}`} aria-expanded={menu === side} aria-haspopup="menu" disabled={readOnly}
    onClick={() => openMenu(side)}>
    <span className="stepbar-slot-add"><Icon name="plus" size={15} />{t('addStep')}<span className="visually-hidden"> {t(side === 'before' ? 'sideBefore' : 'sideAfter')}</span></span><span className="stepbar-slot-hint" aria-hidden="true">{t(side === 'before' ? 'exampleBefore' : 'exampleAfter')}</span></button>;
  const arrow = (side: 'before' | 'after', key: string) => <span key={key} className={`stepbar-arrow is-${side}`} aria-hidden="true"><Icon name="chevron-right" size={12} /></span>;
  const tile = (step: StepKey) => { const on = sameStep(step, selected);
    return <span key={stepId(step)} className="stepbar-step">
      <button type="button" className={`stepbar-thumb ui-press is-${step.side}`} aria-pressed={on} aria-label={stepName(t, step)} title={stepName(t, step)} onClick={() => select(on ? undefined : step)}>
        {thumb(step)}<span className="stepbar-edge" aria-hidden="true" /><span className="stepbar-number" aria-hidden="true">{number(step)}</span></button>
      {on && !readOnly && <button type="button" className="stepbar-remove ui-press" aria-label={t('removeNamed', { step: stepName(t, step) })} title={t('removeStep')} onClick={() => remove(step)}><Icon name="x" size={11} /></button>}
      <span className="stepbar-name" aria-hidden="true">{stepName(t, step)}</span>
    </span>; };
  const full = (side: 'before' | 'after') => { const steps = side === 'before' ? before : after;
    return <div className={`stepbar-side is-full is-${side}`}>
      <span className="stepbar-label"><i aria-hidden="true" />{sideLabel(side)}{steps.length > 0 && <b>{steps.length}</b>}</span>
      <div className="stepbar-steps">
        {!steps.length ? slot(side) : side === 'before' ? <>{plus(side)}{steps.flatMap(step => [tile(step), arrow(side, `to-${stepId(step)}`)])}</>
          : <>{steps.flatMap(step => [arrow(side, `to-${stepId(step)}`), tile(step)])}{plus(side)}</>}
      </div></div>; };
  // Too tight: a pile of up to three thumbnails with a count, “Title card +2” under it; then a chip “Before 3”.
  const compact = (side: 'before' | 'after') => { const steps = side === 'before' ? before : after; const first = steps[0];
    const more = first ? steps.length > 1 ? t('stackMore', { step: stepName(t, first), count: steps.length - 1 }) : stepName(t, first) : '';
    const toggle = () => { setMenu(undefined); setOpened(opened === side ? undefined : side); };
    return <>
      <div className={`stepbar-side is-stack is-${side}`}>
        {plus(side)}
        {first ? <button type="button" className={`stepbar-pile ui-press is-${side}`} aria-expanded={opened === side} aria-label={t(steps.length === 1 ? 'sideStep' : 'sideSteps', { side: sideLabel(side), count: steps.length })} onClick={toggle}>
          <span className="stepbar-cards" aria-hidden="true">{steps.slice(0, 3).reverse().map((step, index, shown) => <span key={stepId(step)} className="stepbar-card" style={{ '--at': shown.length - 1 - index } as CSSProperties}>{thumb(step)}<span className="stepbar-edge" /></span>)}
            <b className="stepbar-count">{steps.length}</b></span>
          <span className="stepbar-more" aria-hidden="true">{more}<Icon name="chevron-down" size={12} /></span></button>
          : <span className="stepbar-none" aria-hidden="true">{t('addStep')}</span>}
      </div>
      <div className={`stepbar-side is-chip is-${side}`}>
        <button type="button" className={`stepbar-chip ui-press is-${side}`} aria-expanded={opened === side} aria-label={t(steps.length === 1 ? 'sideStep' : 'sideSteps', { side: sideLabel(side), count: steps.length })}
          onClick={() => { if (steps.length) toggle(); else openMenu(side); }}>
          <i aria-hidden="true" />{t(side === 'before' ? 'legendBefore' : 'legendAfter')}<b>{steps.length}</b><Icon name="chevron-down" size={13} /></button>
      </div>
    </>; };
  const sceneTile = <div className="stepbar-scene">
    <span className="stepbar-label">{t('theScene')}</span>
    <div className="stepbar-scene-box" data-on={!selected || undefined}>
      <button type="button" className="stepbar-scene-name ui-press" aria-pressed={!selected && (phases ? Boolean(phases[0]?.on) : !revealing)} onClick={() => { setRevealing?.(false); select(undefined); phases?.[0]?.pick(); }}>
        <span className="stepbar-scene-icon" aria-hidden="true"><Icon name={sceneIcon} size={14} /></span>
        <span className="stepbar-scene-words"><span className="stepbar-scene-title">{sceneName}</span>{!places && <span className="stepbar-scene-line">{sceneLine}</span>}</span></button>
      {places && <label className="stepbar-place"><span className="visually-hidden">{t('placeShown')}</span>
        <Dropdown value={String(places.index)} onChange={value => places.pick(Number(value))}
          options={Array.from({ length: places.count }, (_, index) => ({ value: String(index), label: t('placeOf', { n: index + 1, count: places.count }) }))} /></label>}
      <span className="stepbar-phases">
        {phases ? phases.flatMap((phase, index) => [...(index ? [<Icon key={`to-${phase.key}`} name="chevron-right" size={11} />] : []),
          <button key={phase.key} type="button" className="stepbar-phase ui-press" aria-pressed={!selected && phase.on} disabled={phase.disabled} title={phase.title}
            data-skipped={phase.skipped || undefined} onClick={() => { select(undefined); phase.pick(); }}><Icon name={phase.icon} size={12} />{phase.label}</button>]) : <>
        <button type="button" className="stepbar-phase ui-press" aria-pressed={!selected && !revealing} onClick={() => { setRevealing?.(false); select(undefined); }}><Icon name="circle-help" size={12} />{t('question')}</button>
        <Icon name="chevron-right" size={11} />
        <button type="button" className="stepbar-phase ui-press" aria-pressed={!selected && Boolean(revealing)} disabled={!reveal} title={t('revealHint')}
          onClick={() => { select(undefined); setRevealing?.(true); }}><Icon name="eye" size={12} />{t('reveal')}</button></>}
      </span>
    </div>
    <span className="stepbar-note">{phases?.[0]?.key === 'make' ? t('teamsNote') : t('sceneNote', { n: before.length + 1 })}</span>
  </div>;
  const shown = opened ? opened === 'before' ? before : after : [];
  return <div className="step-strip stepbar" role="group" aria-label={t('stripLabel')}>
    <div className="stepbar-row" data-full={widths.full} data-stack={widths.stack} data-many={widths.many || undefined}>
      {full('before')}{compact('before')}
      <span className="stepbar-link is-before" aria-hidden="true" />
      {sceneTile}
      <span className="stepbar-link is-after" aria-hidden="true" />
      {full('after')}{compact('after')}
    </div>
    {!before.length && !after.length && <p className="stepbar-foot"><Icon name="info" size={13} />{t(phases?.[0]?.key === 'make' ? 'nothingYetTeams' : 'nothingYet')}</p>}
    {opened && shown.length > 0 && <SideList side={opened} t={t} label={sideLabel(opened)} count={shown.length} onClose={() => setOpened(undefined)}>
      {shown.map(step => { const on = sameStep(step, selected);
        return <div key={stepId(step)} className="step-side-row" data-on={on || undefined}>
          <button type="button" className="step-side-pick ui-press" aria-pressed={on} onClick={() => { select(step); setOpened(undefined); }}>
            <span className="step-side-n">{number(step)}</span><span className="step-side-thumb">{thumb(step)}</span><span className="step-side-name">{stepName(t, step)}</span></button>
          {!readOnly && <button type="button" className="step-side-remove ui-press" aria-label={t('removeNamed', { step: stepName(t, step) })} title={t('removeStep')} onClick={() => remove(step)}><Icon name="trash-2" size={14} /></button>}
        </div>; })}
      {!readOnly && <button type="button" className={`step-side-add ui-press is-${opened}`} onClick={() => openMenu(opened)}><Icon name="plus" size={14} />{t('addSideStep', { side: t(opened === 'before' ? 'sideBefore' : 'sideAfter') })}</button>}
    </SideList>}
    {list}
  </div>;
}

/** A side's steps in order, opened from its stack or chip (board SceneBarOverflow): grows up from it. */
function SideList({ side, t, label, count, onClose, children }: { side: 'before' | 'after'; t: T; label: string; count: number; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => { const target = event.target as Element; if (!box.current?.contains(target) && !target.closest?.('.stepbar-pile, .stepbar-chip')) onClose(); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key); };
  }, [onClose]);
  return <div ref={box} role="dialog" aria-label={label} className={`step-side-list is-${side}`}>
    <div className="step-side-head"><i aria-hidden="true" /><span>{t(count === 1 ? 'sideStep' : 'sideSteps', { side: label, count })}</span><small>{t('inOrder')}</small></div>
    {children}
  </div>;
}

/** On a phone (board ST_editor, Phone frames): icons only, the + opens a sheet. */
function PhoneStrip({ stage, t, selected, select, menu, plus, readOnly, children }: { stage: Stage; t: T; selected: StepKey | undefined; select: (step: StepKey | undefined) => void;
  menu: 'before' | 'after' | undefined; plus: (side: 'before' | 'after') => void; readOnly: boolean; children: ReactNode }) {
  const add = (side: 'before' | 'after') => <button type="button" className="step-add ui-press" aria-expanded={menu === side} aria-haspopup="dialog" disabled={readOnly}
    aria-label={t(side === 'before' ? 'addBeforeLabel' : 'addAfterLabel')} title={t(side === 'before' ? 'addBefore' : 'addAfter')} onClick={() => plus(side)}><Icon name="plus" size={18} /></button>;
  const tile = (step: StepKey) => { const on = sameStep(step, selected);
    return <span key={stepId(step)} className="step-tile-wrap">
      <button type="button" className={`step-tile ui-press is-${step.side}`} aria-pressed={on} aria-label={stepName(t, step)} title={stepName(t, step)} onClick={() => select(on ? undefined : step)}>
        <span className="step-tile-icon" aria-hidden="true"><Icon name={stepIcon(step)} size={16} /></span></button></span>; };
  return <div className="step-strip is-phone" role="group" aria-label={t('stripLabel')}>
    <div className="step-side is-before"><div className="step-tiles">{add('before')}{stepsOn(stage, 'before').map(tile)}</div></div>
    <div className="step-scene-side"><button type="button" className="step-scene ui-press" aria-pressed={!selected} onClick={() => select(undefined)}><span className="step-scene-name">{t('sceneShort')}</span></button></div>
    <div className="step-side is-after"><div className="step-tiles">{stepsOn(stage, 'after').map(tile)}{add('after')}</div></div>
    {children}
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
