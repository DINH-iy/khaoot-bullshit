import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MIN_ANSWER_HEIGHT_PERCENT, MIN_ANSWER_WIDTH_PERCENT, type AnswerOption, type AnswerPlacement } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { answerPlacementStyle } from '../../../presentation/slide-answers.js';
import { slidePercent } from '../../../presentation/slide-object.js';
import { CanvasObjectHandle, CORNER_GRIPS, normalizeRotation, nudgeStep, rotationGesture, type CanvasAction, type CanvasPoint } from './canvas-object-handle.js';
import { showSnapGuides, snapContext, snapToSlide } from './canvas-snap.js';

function measureAnswer(element: HTMLElement) {
  const slide = element.closest('.tv-screen');
  const board = slide?.querySelector(':scope > .scene-slide-answers')?.getBoundingClientRect();
  if (!board?.width || !board.height || !slide) return;
  const box = element.getBoundingClientRect();
  return { board, slide, layer: slide.querySelector(':scope > .scene-slide-answers'), position: {
    x: slidePercent((box.left - board.left + box.width / 2) * 100 / board.width),
    y: slidePercent((box.top - board.top + box.height / 2) * 100 / board.height),
    width: slidePercent(box.width * 100 / board.width, MIN_ANSWER_WIDTH_PERCENT),
    height: slidePercent(box.height * 100 / board.height, MIN_ANSWER_HEIGHT_PERCENT),
  } };
}

export function measureAnswerPlacement(preview: HTMLElement | null, key: string) {
  const element = preview?.querySelector<HTMLElement>(`[data-canvas-answer-key="${CSS.escape(key)}"]`);
  return element ? measureAnswer(element)?.position : undefined;
}

export function AnswerOptionHandles({ option, index, selected, select, change, accent, group = [], changeGroup, children }: {
  option: AnswerOption; index: number; selected: boolean;
  /** `add`: Alt-click (owner, 16 Dec 2026): this answer joins the selection, or leaves it. */
  select: (add?: boolean) => void;
  change: (placement: AnswerPlacement) => void; accent: string;
  /** The other answers selected with this one: they move along with it, as one. */
  group?: readonly string[]; changeGroup?: (placement: AnswerPlacement, dx: number, dy: number) => void; children: ReactNode;
}) {
  const t = useTexts('answer-placement');
  const frame = useRef<HTMLLIElement>(null);
  const [preview, setPreview] = useState<AnswerPlacement>();
  const current = option.placement;
  const commit = (slide: Element, action: CanvasAction, position: AnswerPlacement) => {
    const refocus = !current && frame.current?.contains(document.activeElement);
    change(position);
    if (refocus) requestAnimationFrame(() => slide.querySelector<HTMLButtonElement>(
      `[data-canvas-answer-key="${CSS.escape(option.key)}"] .canvas-box-handle.${action}:not([tabindex="-1"])`,
    )?.focus({ preventScroll: true }));
  };
  const start = (action: CanvasAction, origin: CanvasPoint) => {
    const element = frame.current;
    if (!element) return;
    const geometry = measureAnswer(element);
    if (!geometry) return;
    const { board, slide, layer } = geometry;
    const initial: AnswerPlacement = current ?? geometry.position;
    const rotation = initial.rotation ?? 0;
    if (action === 'rotate') return rotationGesture(element, origin, rotation,
      angle => setPreview(angle === undefined ? undefined : { ...initial, rotation: angle }),
      angle => commit(slide, action, { ...initial, rotation: angle }));

    const radians = rotation * Math.PI / 180;
    const around = action === 'move' && layer ? snapContext(element, layer) : undefined;
    // The others of a selection move by as much as this one; shown by shifting them while the drag lasts.
    const others = action === 'move' && changeGroup ? group.filter(key => key !== option.key).flatMap(key => {
      const other = slide.querySelector<HTMLElement>(`[data-canvas-answer-key="${CSS.escape(key)}"]`);
      return other ? [{ key, element: other }] : [];
    }) : [];
    const shiftOthers = (dx: number, dy: number) => others.forEach(({ element: other }) => { other.style.translate = dx || dy ? `${dx * board.width / 100}px ${dy * board.height / 100}px` : ''; });
    const position = (point: CanvasPoint): AnswerPlacement => {
      const dx = point.x - origin.x;
      const dy = point.y - origin.y;
      if (action === 'move') {
        const snapped = snapToSlide(initial.x + dx * 100 / board.width, initial.y + dy * 100 / board.height, initial.width, initial.height, point.altKey, around);
        showSnapGuides(layer, snapped.guides);
        return { ...initial, x: slidePercent(snapped.x), y: slidePercent(snapped.y) };
      }
      const localX = dx * Math.cos(radians) + dy * Math.sin(radians);
      const localY = -dx * Math.sin(radians) + dy * Math.cos(radians);
      return { ...initial, width: slidePercent(initial.width + 200 * localX / board.width, MIN_ANSWER_WIDTH_PERCENT),
        height: slidePercent(initial.height + 200 * localY / board.height, MIN_ANSWER_HEIGHT_PERCENT) };
    };
    return { update: (point: CanvasPoint) => { const result = position(point); setPreview(result); shiftOthers(result.x - initial.x, result.y - initial.y); },
      commit: (point: CanvasPoint) => {
        const result = position(point); showSnapGuides(undefined); setPreview(undefined); shiftOthers(0, 0);
        if (!others.length || !changeGroup) { commit(slide, action, result); return; }
        changeGroup(result, result.x - initial.x, result.y - initial.y);
      },
      cancel: () => { showSnapGuides(undefined); setPreview(undefined); shiftOthers(0, 0); } };
  };
  const arrow = (action: CanvasAction, x: number, y: number, shift: boolean) => {
    const geometry = frame.current && measureAnswer(frame.current);
    if (!geometry) return;
    const initial: AnswerPlacement = current ?? geometry.position;
    if (action === 'rotate') {
      commit(geometry.slide, action, { ...initial, rotation: normalizeRotation((initial.rotation ?? 0) + (x || y) * (shift ? 15 : 1)) });
      return;
    }
    const step = shift ? 5 : 1;
    const nudge = nudgeStep(shift);
    commit(geometry.slide, action, action === 'move' ? {
      ...initial, x: slidePercent(initial.x + nudge * x), y: slidePercent(initial.y + nudge * y),
    } : { ...initial, width: slidePercent(initial.width + step * x, MIN_ANSWER_WIDTH_PERCENT),
      height: slidePercent(initial.height + step * y, MIN_ANSWER_HEIGHT_PERCENT) });
  };
  const geometry = !current && preview && frame.current ? measureAnswer(frame.current) : undefined;
  const board = geometry?.board;
  const editor = geometry && frame.current?.closest('.editor');
  const previewStyle = board && preview ? {
    left: board.left + (preview.x - preview.width / 2) * board.width / 100,
    top: board.top + (preview.y - preview.height / 2) * board.height / 100,
    width: preview.width * board.width / 100, height: preview.height * board.height / 100,
    rotate: preview.rotation ? `${preview.rotation}deg` : undefined,
  } : undefined;
  return <li ref={frame} className={`canvas-answer canvas-box-frame${current ? ' scene-positioned-answer' : ''}`}
    style={{ '--option-accent': accent, '--positioned-answer-color': accent, ...(current ? answerPlacementStyle(preview ?? current) : {}) } as CSSProperties}
    data-canvas-answer-key={option.key} data-selected={selected || undefined} data-authored-answer
    onFocus={() => select()} onPointerDown={() => select()}
    onPointerDownCapture={event => { if (!event.altKey) return; event.preventDefault(); event.stopPropagation(); select(true); }}>
    {children}
    {(['move', 'resize', 'rotate'] as const).map(action => <CanvasObjectHandle key={action} action={action} label={t(action, { number: index + 1 })}
      description={t('keys')} select={() => select()} grips={CORNER_GRIPS} start={point => start(action, point)} arrow={(x, y, shift) => arrow(action, x, y, shift)} />)}
    {previewStyle && editor && createPortal(<div className="canvas-box-preview" aria-hidden="true" style={previewStyle} />, editor)}
  </li>;
}
