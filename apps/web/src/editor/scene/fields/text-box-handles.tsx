import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MAX_SCENE_TEXT_LINES, type SceneTextBoxPlacement } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { slideObjectStyle, slidePercent } from '../../../presentation/slide-object.js';
import { CanvasObjectHandle, GRIP_SIGNS, TEXT_GRIPS, type CanvasGrip, normalizeRotation, nudgeStep, rotationGesture, type CanvasAction, type CanvasPoint } from './canvas-object-handle.js';
import { showSnapGuides, snapContext, snapToSlide, type SnapGuides } from './canvas-snap.js';

type PlacementChange = { placement: SceneTextBoxPlacement; lines?: number; guides?: SnapGuides };
/** How much the canvas shrinks the box's text now (1: not at all). */
const shownFit = (element: HTMLElement) => Number(element.querySelector<HTMLElement>('.canvas-text-box')?.style.getPropertyValue('--fit') || 1) || 1;
const textLines = (value: number) => Math.min(MAX_SCENE_TEXT_LINES, Math.max(1, value));

function measureBox(element: HTMLElement) {
  const slide = element.closest<HTMLElement>('.tv-screen');
  const layer = slide?.querySelector<HTMLElement>(':scope > .scene-slide-text-layer');
  const field = element.querySelector<HTMLElement>('textarea, .timer, .round-part, .q-score-strip, .q-captains-hint');
  if (!slide || !layer || !field) return;
  const board = layer.getBoundingClientRect();
  if (!board.width || !board.height || !layer.offsetWidth || !layer.offsetHeight) return;
  const box = element.getBoundingClientRect();
  const scale = board.height / layer.offsetHeight;
  const lineHeight = (parseFloat(getComputedStyle(field).lineHeight) || 20) * scale;
  const height = element.offsetHeight * scale;
  return { slide, layer, board, height, lineHeight, placement: {
    x: slidePercent((box.left + box.width / 2 - board.left) * 100 / board.width),
    y: slidePercent((box.top + box.height / 2 - board.top) * 100 / board.height),
    width: slidePercent(element.offsetWidth * 100 / layer.offsetWidth, 2),
  } };
}

/**
 * How many lines a box's text needs at its own size (not shrunk to fit) at a width, in percent of the slide: a box made
 * narrower, or set in a wider font, grows a line instead of shrinking its text (owner, 15 Dec 2026).
 */
export function naturalLines(element: HTMLElement, widthPercent?: number): number | undefined {
  const textBox = element.querySelector<HTMLElement>('.canvas-text-box');
  const anchor = element.querySelector<HTMLElement>('.canvas-text-anchor');
  const field = element.querySelector<HTMLTextAreaElement>('textarea');
  const layer = element.closest<HTMLElement>('.tv-screen')?.querySelector<HTMLElement>(':scope > .scene-slide-text-layer');
  if (!textBox || !anchor || !field || !field.value) return undefined;
  const fit = textBox.style.getPropertyValue('--fit'); const before = anchor.style.inlineSize;
  const width = widthPercent === undefined || !layer ? field.clientWidth : Math.max(1, layer.offsetWidth * widthPercent / 100 - (element.offsetWidth - field.clientWidth));
  textBox.style.setProperty('--fit', '1'); anchor.style.inlineSize = `${width}px`;
  const lineHeight = parseFloat(getComputedStyle(anchor).lineHeight) || 20;
  const lines = Math.ceil((anchor.offsetHeight - 1) / lineHeight);
  anchor.style.inlineSize = before;
  if (fit) textBox.style.setProperty('--fit', fit); else textBox.style.removeProperty('--fit');
  return Math.max(1, lines);
}

export function measureTextPlacement(preview: HTMLElement | null, key: string) {
  const element = preview?.querySelector<HTMLElement>(`.tv-screen [data-text-box-key="${CSS.escape(key)}"]`);
  return element ? measureBox(element)?.placement : undefined;
}

export function TextBoxHandles({ boxKey, label, className, placement, lines, resizeLines = true, resizable = true, rotation = 0, selected, onSelect, onPlace, onRotate, children }: {
  boxKey: string; label: string; className?: string;
  /** false: the object keeps its own size (the score chip): no resize grips, and its frame hugs it. */ resizable?: boolean; placement: SceneTextBoxPlacement | undefined; lines: number | undefined; resizeLines?: boolean; rotation?: number | undefined;
  selected: boolean; onSelect: () => void;
  /** `fit`: a text shrunk to fit its place that is placed by hand for the first time (owner, 16 Dec 2026: it jumped to its
   * full size): its size times this keeps it as big as it was, since a placed box of free height no longer shrinks it. */
  onPlace: (placement: SceneTextBoxPlacement, lines?: number, fit?: number) => void;
  onRotate: (degrees: number) => void; children: ReactNode;
}) {
  const t = useTexts('scene-text-boxes');
  const wrapper = useRef<HTMLDivElement>(null);
  const [previewRotation, setPreviewRotation] = useState<number>();
  const [positionPreview, setPositionPreview] = useState<SceneTextBoxPlacement>();
  const [outline, setOutline] = useState<{ left: number; top: number; width: number; height: number }>();
  const commit = (slide: HTMLElement, action: CanvasAction, { placement: next, lines }: PlacementChange) => {
    const focused = !placement && wrapper.current?.contains(document.activeElement);
    const fit = !placement && lines === undefined && wrapper.current ? shownFit(wrapper.current) : 1;
    onPlace(next, lines, fit < .99 ? fit : undefined);
    if (focused) requestAnimationFrame(() => slide.querySelector<HTMLButtonElement>(
      `.scene-slide-text-layer [data-text-box-key="${CSS.escape(boxKey)}"] .canvas-box-handle.${action}:not([tabindex="-1"])`,
    )?.focus({ preventScroll: true }));
  };

  const begin = (action: CanvasAction, origin: CanvasPoint, grip: CanvasGrip = 'se') => {
    const element = wrapper.current;
    if (!element) return;
    if (action === 'rotate') return rotationGesture(element, origin, rotation, setPreviewRotation, onRotate);
    const geometry = measureBox(element);
    if (!geometry) return;
    const { board, height, lineHeight, slide, layer } = geometry;
    const initial = placement ?? geometry.placement;
    const initialLines = lines ?? Math.max(1, Math.round(height / lineHeight));
    const angle = rotation * Math.PI / 180;
    // The other objects to line up with, measured once as the drag starts.
    const around = action === 'move' ? snapContext(element, layer) : undefined;
    // Whether the text fit its box (at full size) when the drag started.
    const fitsAtStart = action !== 'move' && (naturalLines(element) ?? 1) <= initialLines;
    const lineFit = Boolean(element.querySelector('[data-fit-text="line"]'));
    const next = (point: CanvasPoint): PlacementChange => {
      const dx = point.x - origin.x;
      const dy = point.y - origin.y;
      if (action === 'move') {
        const snapped = snapToSlide(initial.x + dx * 100 / board.width, initial.y + dy * 100 / board.height,
          initial.width, height * 100 / board.height, point.altKey, around);
        return { placement: { ...initial, x: slidePercent(snapped.x), y: slidePercent(snapped.y) }, guides: snapped.guides };
      }
      // The grip follows the pointer and the opposite side stays where it is (the drag arrives as the bottom-right
      // corner's, canvas-object-handle.tsx): the box grows by the drag, and its centre moves half of it that way.
      const localX = dx * Math.cos(angle) + dy * Math.sin(angle);
      const localY = -dx * Math.sin(angle) + dy * Math.cos(angle);
      const [sx, sy] = GRIP_SIGNS[grip];
      const width = Math.max(2, initial.width + localX * 100 / board.width);
      const grownX = (width - initial.width) * board.width / 100;
      // Its lines follow the drag, but never fewer than its text needs at this width: a resize never shrinks the text
      // (owner, 15 Dec 2026). A box of automatic height stays automatic while only its width changes.
      const dragged = resizeLines ? textLines(initialLines + Math.round(localY / lineHeight)) : initialLines;
      const fixed = resizeLines && (lines !== undefined || dragged !== initialLines);
      // A question shrunk to fit its one line resizes freely: its floor would make the box jump larger than the drag.
      // Any other text keeps its size, also one already too long for its box: the box grows to hold it (owner, 16 Dec
      // 2026: a box dragged one notch jumped to a much smaller text).
      const needed = fixed && (fitsAtStart || !lineFit) ? naturalLines(element, width) ?? 1 : 1;
      const nextLines = fixed ? textLines(Math.max(dragged, needed)) : initialLines;
      const changed = fixed && nextLines !== (lines ?? initialLines);
      const grownY = changed ? (nextLines - initialLines) * lineHeight : 0;
      const shiftX = sx * grownX / 2; const shiftY = sy * grownY / 2;
      return { placement: { ...initial, width: slidePercent(width, 2),
        x: slidePercent(initial.x + (shiftX * Math.cos(angle) - shiftY * Math.sin(angle)) * 100 / board.width),
        y: slidePercent(initial.y + (shiftX * Math.sin(angle) + shiftY * Math.cos(angle)) * 100 / board.height) },
        ...(changed ? { lines: nextLines } : {}) };
    };
    const cancel = () => { setOutline(undefined); setPositionPreview(undefined); showSnapGuides(undefined); };
    return {
      update: (point: CanvasPoint) => {
        const result = next(point);
        showSnapGuides(layer, result.guides);
        if (placement && action === 'move') { setPositionPreview(result.placement); return; }
        const width = result.placement.width * board.width / 100;
        const displayHeight = result.lines === undefined ? height : result.lines * lineHeight;
        setOutline({ width, height: displayHeight,
          left: board.left + result.placement.x * board.width / 100 - width / 2,
          top: board.top + result.placement.y * board.height / 100 - displayHeight / 2,
        });
      },
      cancel,
      commit: (point: CanvasPoint) => { const result = next(point); cancel(); commit(slide, action, result); },
    };
  };
  const key = (action: CanvasAction, x: number, y: number, shift: boolean) => {
    if (action === 'rotate') { onRotate(normalizeRotation(rotation + (x || y) * (shift ? 15 : 1))); return; }
    const geometry = wrapper.current && measureBox(wrapper.current);
    if (!geometry) return;
    const initial = placement ?? geometry.placement;
    const step = shift ? 5 : 1;
    if (action === 'move') {
      const nudge = nudgeStep(shift);
      commit(geometry.slide, action, { placement: { ...initial, x: slidePercent(initial.x + x * nudge), y: slidePercent(initial.y + y * nudge) } });
    } else {
      commit(geometry.slide, action, { placement: { ...initial, width: slidePercent(initial.width + x * step, 2) },
        ...(resizeLines && y ? { lines: textLines((lines ?? Math.round(geometry.height / geometry.lineHeight)) + y) } : {}) });
    }
  };
  const editor = outline && wrapper.current?.closest('.editor');
  const frame = <div ref={wrapper} className={className ? `canvas-box-frame ${className}` : "canvas-box-frame"} data-text-box-key={boxKey} data-selected={selected || undefined} onPointerDown={onSelect}
    data-dragging={Boolean(outline || positionPreview || previewRotation !== undefined) || undefined}
    style={{ rotate: (previewRotation ?? rotation) ? `${previewRotation ?? rotation}deg` : undefined }}>
    {children}
    {(['move', 'resize', 'rotate'] as const).filter(action => resizable || action !== 'resize').map(action =>
      <CanvasObjectHandle key={action} action={action} label={t(action === 'move' ? 'moveCanvas' : action === 'resize' ? 'resizeCanvas' : 'rotateCanvas', { box: label })}
        description={t('canvasKeys')} select={onSelect} grips={TEXT_GRIPS} start={(point, grip) => begin(action, point, grip)} arrow={(x, y, shift) => key(action, x, y, shift)} />)}
    {outline && editor && createPortal(<div className="canvas-box-preview" aria-hidden="true" style={{ ...outline, rotate: rotation ? `${rotation}deg` : undefined }} />, editor)}
  </div>;
  return placement ? <div className={resizable ? 'scene-positioned-text-box' : 'scene-positioned-text-box is-hugging'} style={slideObjectStyle(positionPreview ?? placement)}>{frame}</div> : frame;
}
