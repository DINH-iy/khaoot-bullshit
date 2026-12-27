import { useRef } from 'react';

export interface CanvasPoint { x: number; y: number; shiftKey: boolean; altKey?: boolean }
interface Gesture { update: (point: CanvasPoint) => void; commit: (point: CanvasPoint) => void; cancel: () => void }
export type CanvasAction = 'move' | 'resize' | 'rotate';
/** Where a resize grip sits on the box (board SceneCanvas: corners, and the side middles of a text box). */
export type CanvasGrip = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
export const CORNER_GRIPS: readonly CanvasGrip[] = ['nw', 'ne', 'se', 'sw'];
export const TEXT_GRIPS: readonly CanvasGrip[] = ['nw', 'ne', 'e', 'se', 'sw', 'w'];
/** A text's own: its box can also be made taller. None in the middle of the top: that edge is where a text is taken to move it. */
export const TEXT_BOX_GRIPS: readonly CanvasGrip[] = [...TEXT_GRIPS, 's'];
export const ALL_GRIPS: readonly CanvasGrip[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export const normalizeRotation = (angle: number) => ((Math.round(angle) + 180) % 360 + 360) % 360 - 180;
/** One arrow press moves half a percent; with Shift ten times as far (board: “Arrow keys nudge · Shift ×10”). */
export const NUDGE = 0.5;
export const nudgeStep = (shift: boolean) => shift ? NUDGE * 10 : NUDGE;

export function rotationGesture(element: HTMLElement, start: CanvasPoint, rotation: number,
  preview: (angle?: number) => void, commit: (angle: number) => void): Gesture {
  const bounds = element.getBoundingClientRect();
  const x = bounds.left + bounds.width / 2;
  const y = bounds.top + bounds.height / 2;
  const angle = (point: CanvasPoint) => Math.atan2(point.y - y, point.x - x) * 180 / Math.PI;
  const initial = angle(start);
  const value = (point: CanvasPoint) => {
    const step = point.shiftKey ? 15 : 1;
    return normalizeRotation(Math.round((rotation + angle(point) - initial) / step) * step);
  };
  return { update: point => preview(value(point)), commit: point => { preview(); commit(value(point)); }, cancel: () => preview() };
}

export const GRIP_SIGNS: Record<CanvasGrip, [number, number]> = {
  nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0],
};

/** The box's own turn, so a grip on any side drags along the box's sides however it is rotated. */
function frameRotation(element: Element) {
  const frame = element.closest('.canvas-box-frame');
  const value = frame ? getComputedStyle(frame).rotate : '';
  const degrees = parseFloat(value);
  return Number.isFinite(degrees) ? degrees * Math.PI / 180 : 0;
}

/**
 * Every resize sums up as “the bottom-right corner moved by this much” (the box keeps its centre): a drag on another
 * grip is mirrored into that, along the box's rotated sides, and a side grip only changes its own direction.
 */
function asCornerPoint(grip: CanvasGrip, angle: number, origin: CanvasPoint, point: CanvasPoint): CanvasPoint {
  const [sx, sy] = GRIP_SIGNS[grip];
  if (sx === 1 && sy === 1) return point;
  const dx = point.x - origin.x; const dy = point.y - origin.y;
  const cos = Math.cos(angle); const sin = Math.sin(angle);
  const localX = (dx * cos + dy * sin) * sx;
  const localY = (-dx * sin + dy * cos) * sy;
  return { ...point, x: origin.x + localX * cos - localY * sin, y: origin.y + localX * sin + localY * cos };
}

/**
 * The handles of one object on the scene canvas (board SceneCanvas): a ring just outside the box to drag it (a picture
 * is dragged by its whole surface), white square grips to resize, a knob above it to turn it. They sit inside the
 * object's frame, so they stay on the box at any turn. One button per action takes focus; its arrow keys nudge.
 */
export function CanvasObjectHandle({ action, label, description, select, start, arrow, surface, grips = ['se'] }: {
  action: CanvasAction; surface?: boolean; label: string; description: string; select: () => void; grips?: readonly CanvasGrip[];
  /** `grip`: the resize grip that was taken (a box that keeps its opposite side still needs to know which). */
  start: (point: CanvasPoint, grip: CanvasGrip) => Gesture | undefined; arrow: (x: number, y: number, shift: boolean) => void;
}) {
  const active = useRef<{ id: number; origin: CanvasPoint; gesture: Gesture; grip: CanvasGrip; angle: number }>(undefined);
  const point = (event: { clientX: number; clientY: number; shiftKey: boolean; altKey: boolean }) =>
    ({ x: event.clientX, y: event.clientY, shiftKey: event.shiftKey, altKey: event.altKey });
  const moved = (now: CanvasPoint, origin: CanvasPoint) => Math.hypot(now.x - origin.x, now.y - origin.y) >= 4;
  const cancel = (id?: number) => {
    const drag = active.current;
    if (!drag || (id !== undefined && id !== drag.id)) return;
    active.current = undefined;
    drag.gesture.cancel();
  };
  const at = (now: CanvasPoint) => {
    const drag = active.current!;
    return action === 'resize' ? asCornerPoint(drag.grip, drag.angle, drag.origin, now) : now;
  };
  const button = (grip: CanvasGrip, primary: boolean) => <button key={grip} type="button"
    className={`canvas-box-handle ${action}${surface ? ' drag-surface' : ''}${action === 'resize' ? ` grip-${grip}` : ''}`}
    aria-label={primary ? label : undefined} aria-description={primary ? description : undefined} aria-hidden={primary ? undefined : true}
    tabIndex={primary ? undefined : -1} onFocus={select} onClick={select}
    onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary) return;
      const origin = point(event);
      const gesture = start(origin, grip);
      if (!gesture) return;
      event.preventDefault();
      select();
      event.currentTarget.focus({ preventScroll: true });
      active.current = { id: event.pointerId, origin, gesture, grip, angle: frameRotation(event.currentTarget) };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      const drag = active.current;
      if (drag?.id !== event.pointerId) return;
      const now = point(event);
      if (moved(now, drag.origin)) drag.gesture.update(at(now));
      else drag.gesture.cancel();
    }}
    onPointerUp={event => {
      const drag = active.current;
      if (drag?.id !== event.pointerId) return;
      const now = point(event);
      const end = at(now);
      active.current = undefined;
      if (moved(now, drag.origin)) drag.gesture.commit(end);
      else drag.gesture.cancel();
    }}
    onPointerCancel={event => cancel(event.pointerId)} onLostPointerCapture={event => cancel(event.pointerId)}
    onKeyDown={event => {
      if (event.key === 'Escape' && active.current) { cancel(); event.stopPropagation(); return; }
      const x = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      const y = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
      if (!x && !y) return;
      event.preventDefault();
      event.stopPropagation();
      arrow(x, y, event.shiftKey);
    }} />;
  if (action !== 'resize') return button('se', true);
  const primary = grips.includes('se') ? 'se' : grips[0]!;
  return <>{grips.map(grip => button(grip, grip === primary))}</>;
}
