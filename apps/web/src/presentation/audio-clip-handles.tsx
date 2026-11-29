import { useRef, type PointerEvent } from 'react';
import type { SceneSongClip } from '@party/contracts';
import { audioClipRange } from '../room/audio-clip.js';

const points = ['start', 'end', 'fadeIn', 'fadeOut'] as const;
type Point = typeof points[number];
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const seconds = (value: number) => Math.round(value * 1000) / 1000;

function pointLimits(point: Point, range: ReturnType<typeof audioClipRange>, duration: number) {
  const { start, end, fadeIn, fadeOut } = range;
  switch (point) {
    case 'start': return { value: start, min: 0, max: Math.floor((end - .1) * 1000 + .000001) / 1000 };
    case 'end': return { value: end, min: Math.ceil((start + .1) * 1000 - .000001) / 1000, max: duration };
    case 'fadeIn': return { value: start + fadeIn, min: start, max: Math.min(end - fadeOut, start + 120) };
    case 'fadeOut': return { value: end - fadeOut, min: Math.max(start + fadeIn, end - 120), max: end };
  }
}

function movePoint(point: Point, time: number, clip: SceneSongClip, duration: number): SceneSongClip {
  const range = audioClipRange(clip, duration);
  const { min, max } = pointLimits(point, range, duration);
  const value = clamp(seconds(time), min, max);
  switch (point) {
    case 'start': return { ...clip, start: value };
    case 'end': return { ...clip, end: max - value < .001 ? undefined : value };
    case 'fadeIn': return { ...clip, fadeIn: seconds(value - range.start), fadeOut: seconds(range.fadeOut) };
    case 'fadeOut': return { ...clip, fadeIn: seconds(range.fadeIn), fadeOut: seconds(range.end - value) };
  }
}

export function AudioClipHandles({ clip, duration, extent, labels, onDraft, onCommit }: {
  clip: SceneSongClip; duration: number; extent: number; labels: Record<Point, string>;
  onDraft: (clip: SceneSongClip | undefined) => void; onCommit: (clip: SceneSongClip) => void;
}) {
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ point: Point; pointer: number; x: number; width: number; time: number; clip: SceneSongClip } | undefined>(undefined);
  const range = audioClipRange(clip, duration);
  const fromPointer = (event: PointerEvent) => {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId || event.clientX === active.x) return;
    const time = active.time + (event.clientX - active.x) / active.width * extent;
    return movePoint(active.point, time, active.clip, duration);
  };
  const cancel = () => { drag.current = undefined; onDraft(undefined); };
  if (duration < .1 || range.end - range.start < .099999) return null;
  return <div ref={area} className="audio-clip-handles">
    {points.map(point => {
      const { value, min, max } = pointLimits(point, range, duration);
      const fade = point === 'fadeIn' || point === 'fadeOut';
      const close = (fade ? range.end - range.fadeOut - range.start - range.fadeIn : range.end - range.start) < duration * .17;
      const valueText = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(seconds(
        point === 'fadeIn' ? range.fadeIn : point === 'fadeOut' ? range.fadeOut : value,
      ));
      return <div key={point} role="slider" tabIndex={0} aria-label={labels[point]} aria-valuemin={Math.min(min, value)}
        aria-valuemax={Math.max(max, value)} aria-valuenow={value} aria-valuetext={valueText}
        title={`${labels[point]} · ${valueText}`}
        className={`audio-clip-handle ${fade ? 'fade' : 'trim'} ${close && (point === 'end' || point === 'fadeOut') ? 'offset' : ''}`}
        style={{ left: `clamp(22px, ${value / extent * 100}%, calc(100% - 22px))` }}
        onPointerDown={event => {
          if (event.button !== 0 || drag.current || !area.current) return;
          event.currentTarget.focus();
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { point, pointer: event.pointerId, x: event.clientX, width: area.current.clientWidth, time: value, clip };
        }} onPointerMove={event => {
          if (event.pointerId === drag.current?.pointer) onDraft(fromPointer(event));
        }} onPointerUp={event => {
          if (event.pointerId !== drag.current?.pointer) return;
          const next = fromPointer(event);
          cancel();
          if (next) onCommit(next);
        }} onPointerCancel={cancel} onLostPointerCapture={() => { if (drag.current) cancel(); }}
        onKeyDown={event => {
          const step = event.shiftKey ? 1 : .1;
          const next = ({ ArrowLeft: value - step, ArrowDown: value - step, ArrowRight: value + step, ArrowUp: value + step, Home: min, End: max })[event.key];
          if (next === undefined) return;
          event.preventDefault();
          event.stopPropagation();
          onCommit(movePoint(point, next, clip, duration));
        }}><span aria-hidden="true" /></div>;
    })}
  </div>;
}
