import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { SceneTextBoxPlacement, SceneTextStyle } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { slideObjectStyle, slidePercent } from '../../../presentation/slide-object.js';
import { TEXT_BOX_GRIPS, CanvasObjectHandle, GRIP_SIGNS, TEXT_GRIPS, type CanvasGrip, normalizeRotation, nudgeStep, rotationGesture, type CanvasAction, type CanvasPoint } from './canvas-object-handle.js';
import { hugText, liveText, textChange, textResize, type TextChange } from './text-gesture.js';
import { readTextFrame, slideOf } from './text-measure.js';
import { showSnapGuides, snapContext, snapToSlide, type SnapGuides } from './canvas-snap.js';

type PlacementChange = { placement: SceneTextBoxPlacement; guides?: SnapGuides };

function measureBox(element: HTMLElement) {
  const slide = element.closest<HTMLElement>('.tv-screen');
  const layer = slide?.querySelector<HTMLElement>(':scope > .scene-slide-text-layer');
  const field = element.querySelector<HTMLElement>('textarea, .timer, .round-part, .q-score-strip, .q-captains-hint');
  if (!slide || !layer || !field) return;
  const board = layer.getBoundingClientRect();
  if (!board.width || !board.height || !layer.offsetWidth || !layer.offsetHeight) return;
  const box = element.getBoundingClientRect();
  const height = element.offsetHeight * board.height / layer.offsetHeight;
  return { slide, layer, board, height, placement: {
    x: slidePercent((box.left + box.width / 2 - board.left) * 100 / board.width),
    y: slidePercent((box.top + box.height / 2 - board.top) * 100 / board.height),
    width: slidePercent(element.offsetWidth * 100 / layer.offsetWidth, 2),
  } };
}

export function measureTextPlacement(preview: HTMLElement | null, key: string) {
  const element = preview?.querySelector<HTMLElement>(`.tv-screen [data-text-box-key="${CSS.escape(key)}"]`);
  return element ? measureBox(element)?.placement : undefined;
}

/**
 * The frame and handles of something on the slide with a width of its own: a text (`text`), the clock, a chip or a part
 * of a round graphic. A text is sized as text-resize.ts says and changes live while it is dragged.
 */
export function TextBoxHandles({ boxKey, label, className, placement, text, resizable = true, rotation = 0, selected, onSelect, onPlace, onRotate, children }: {
  boxKey: string; label: string; className?: string;
  /** false: the object keeps its own size (the score chip): no resize grips, and its frame hugs it. */ resizable?: boolean; placement: SceneTextBoxPlacement | undefined; rotation?: number | undefined;
  /** A text: its style now, and what a drag changes of its place and style together. */
  text?: { format: SceneTextStyle; onChange: (change: TextChange, dragged?: boolean) => void };
  selected: boolean; onSelect: () => void;
  onPlace: (placement: SceneTextBoxPlacement) => void;
  onRotate: (degrees: number) => void; children: ReactNode;
}) {
  const t = useTexts('scene-text-boxes');
  const wrapper = useRef<HTMLDivElement>(null);
  const [previewRotation, setPreviewRotation] = useState<number>();
  const [positionPreview, setPositionPreview] = useState<SceneTextBoxPlacement>();
  const [outline, setOutline] = useState<{ left: number; top: number; width: number; height: number }>();
  const [live, setLive] = useState(false);
  const commit = (slide: HTMLElement, action: CanvasAction, change: { placement: SceneTextBoxPlacement; format?: SceneTextStyle }, dragged = false) => {
    const focused = !placement && wrapper.current?.contains(document.activeElement);
    if (text) text.onChange({ format: {}, ...change }, dragged); else onPlace(change.placement);
    if (focused) requestAnimationFrame(() => slide.querySelector<HTMLButtonElement>(
      `.scene-slide-text-layer [data-text-box-key="${CSS.escape(boxKey)}"] .canvas-box-handle.${action}:not([tabindex="-1"])`,
    )?.focus({ preventScroll: true }));
  };

  /** A text placed by hand for the first time keeps the size it is shown at (owner, 16 Dec 2026). */
  const asShown = (element: HTMLElement, next: SceneTextBoxPlacement) => {
    const slide = text && !placement ? slideOf(element) : undefined;
    if (!text || !slide) return { placement: next };
    const { format } = textChange(slide, readTextFrame(element, slide, text.format, rotation), text.format, false);
    return { placement: next, format };
  };
  const beginText = (element: HTMLElement, origin: CanvasPoint, grip: CanvasGrip) => {
    const resize = textResize(element, text!.format, rotation, grip); if (!resize) return;
    const shown = liveText(element, resize.slide, Boolean(placement)); const angle = rotation * Math.PI / 180;
    const next = (point: CanvasPoint) => {
      const dx = point.x - origin.x; const dy = point.y - origin.y;
      return resize.size(dx * Math.cos(angle) + dy * Math.sin(angle), -dx * Math.sin(angle) + dy * Math.cos(angle));
    };
    const cancel = () => { shown.restore(); setLive(false); };
    return {
      update: (point: CanvasPoint) => { setLive(true); shown.show(next(point)); }, cancel,
      commit: (point: CanvasPoint) => { const change = resize.change(next(point)); cancel(); commit(resize.slide.slide, 'resize', change, true); },
    };
  };
  const begin = (action: CanvasAction, origin: CanvasPoint, grip: CanvasGrip = 'se') => {
    const element = wrapper.current;
    if (!element) return;
    if (action === 'rotate') return rotationGesture(element, origin, rotation, setPreviewRotation, onRotate);
    if (text && action === 'resize') return beginText(element, origin, grip);
    const geometry = measureBox(element);
    if (!geometry) return;
    const { board, height, slide, layer } = geometry;
    const initial = placement ?? geometry.placement;
    const angle = rotation * Math.PI / 180;
    // The other objects to line up with, measured once as the drag starts.
    const around = action === 'move' ? snapContext(element, layer) : undefined;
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
      const [sx] = GRIP_SIGNS[grip];
      const width = Math.max(2, initial.width + localX * 100 / board.width);
      const grownX = (width - initial.width) * board.width / 100;
      const shiftX = sx * grownX / 2;
      return { placement: { ...initial, width: slidePercent(width, 2),
        x: slidePercent(initial.x + shiftX * Math.cos(angle) * 100 / board.width),
        y: slidePercent(initial.y + shiftX * Math.sin(angle) * 100 / board.height) } };
    };
    const cancel = () => { setOutline(undefined); setPositionPreview(undefined); showSnapGuides(undefined); };
    return {
      update: (point: CanvasPoint) => {
        const result = next(point);
        showSnapGuides(layer, result.guides);
        if (placement && action === 'move') { setPositionPreview(result.placement); return; }
        const width = result.placement.width * board.width / 100;
        setOutline({ width, height,
          left: board.left + result.placement.x * board.width / 100 - width / 2,
          top: board.top + result.placement.y * board.height / 100 - height / 2,
        });
      },
      cancel,
      commit: (point: CanvasPoint) => { const result = next(point); cancel(); commit(slide, action, asShown(element, result.placement), true); },
    };
  };
  const key = (action: CanvasAction, x: number, y: number, shift: boolean) => {
    if (action === 'rotate') { onRotate(normalizeRotation(rotation + (x || y) * (shift ? 15 : 1))); return; }
    const element = wrapper.current;
    const geometry = element && measureBox(element);
    if (!geometry) return;
    const initial = placement ?? geometry.placement;
    const step = shift ? 5 : 1;
    if (action === 'move') {
      const nudge = nudgeStep(shift);
      commit(geometry.slide, action, asShown(element, { ...initial, x: slidePercent(initial.x + x * nudge), y: slidePercent(initial.y + y * nudge) }));
    } else {
      // The arrows set the box: left and right its width, up and down its least height, a line at a time.
      const resize = text && textResize(element, text.format, rotation, x ? 'e' : 's');
      if (!resize) { commit(geometry.slide, action, { placement: { ...initial, width: slidePercent(initial.width + x * step, 2) } }); return; }
      const line = parseFloat(getComputedStyle(element.querySelector('textarea') ?? element).lineHeight) || 20;
      commit(geometry.slide, action, resize.change(resize.size(x * step * geometry.board.width / 100, y * line * resize.slide.zoom)));
    }
  };
  const editor = outline && wrapper.current?.closest('.editor');
  const frame = <div ref={wrapper} className={className ? `canvas-box-frame ${className}` : "canvas-box-frame"} data-text-box-key={boxKey} data-selected={selected || undefined} onPointerDown={onSelect}
    data-dragging={Boolean(live || outline || positionPreview || previewRotation !== undefined) || undefined}
    onDoubleClick={event => {
      if (!text || !/\bgrip-[ew]\b/.test((event.target as HTMLElement).className)) return;
      const change = hugText(event.currentTarget, text.format, rotation); if (change) text.onChange(change, true);
    }}
    style={{ rotate: (previewRotation ?? rotation) ? `${previewRotation ?? rotation}deg` : undefined }}>
    {children}
    {(['move', 'resize', 'rotate'] as const).filter(action => resizable || action !== 'resize').map(action =>
      <CanvasObjectHandle key={action} action={action} label={t(action === 'move' ? 'moveCanvas' : action === 'resize' ? 'resizeCanvas' : 'rotateCanvas', { box: label })}
        description={t('canvasKeys')} select={onSelect} grips={text ? TEXT_BOX_GRIPS : TEXT_GRIPS} start={(point, grip) => begin(action, point, grip)} arrow={(x, y, shift) => key(action, x, y, shift)} />)}
    {outline && editor && createPortal(<div className="canvas-box-preview" aria-hidden="true" style={{ ...outline, rotate: rotation ? `${rotation}deg` : undefined }} />, editor)}
  </div>;
  return placement ? <div className={resizable ? 'scene-positioned-text-box' : 'scene-positioned-text-box is-hugging'} style={slideObjectStyle(positionPreview ?? placement)}>{frame}</div> : frame;
}
