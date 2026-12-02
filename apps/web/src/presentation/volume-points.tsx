import { useState, type PointerEvent } from 'react';
import type { SceneSongClip } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { SEQUENCE_TEXTS } from './track-sequence.text.js';

type Point = NonNullable<SceneSongClip['envelope']>[number];
const round = (n: number) => Math.round(n * 100) / 100;

/**
 * A clip's volume line with any number of points (time in the song file, gain 0–1); playback reads them in
 * audioClipGain. Editable: click the clip to add a point, drag a point, arrow keys move it, Delete removes it.
 * A first version: the mixer (BUILD_PLAN 6.5) reshapes this with + / − at the playhead.
 */
export function VolumePoints({ clip, editable, onChange }: {
  clip: SceneSongClip & { end: number }; editable: boolean; onChange: (envelope: Point[] | undefined) => void;
}) {
  const t = useTexts(SEQUENCE_TEXTS);
  const { start, end } = clip;
  const length = Math.max(.001, end - start);
  const saved = clip.envelope?.length ? clip.envelope : [{ time: start, gain: 1 }, { time: end, gain: 1 }];
  const [draft, setDraft] = useState<{ index: number; point: Point }>();
  const points = saved.map((point, i) => draft?.index === i ? draft.point : point);
  const x = (time: number) => (time - start) / length * 100;
  const line = points.map(point => `${x(point.time)},${(1 - point.gain) * 100}`).join(' ');

  const read = (element: HTMLElement, event: PointerEvent) => {
    const rect = element.getBoundingClientRect();
    return { time: start + Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * length, gain: round(Math.max(0, Math.min(1, 1 - (event.clientY - rect.top) / rect.height))) };
  };
  // Points stay in time order: a moved point stays between its neighbours.
  const place = (index: number, point: Point): Point => {
    const before = points[index - 1]?.time ?? start - .01; const after = points[index + 1]?.time ?? end + .01;
    return { ...point, time: round(Math.max(before + .01, Math.min(after - .01, point.time))) };
  };
  const commit = (next: Point[]) => onChange(next.length ? next : undefined);

  return <span className={editable ? 'sequence-envelope sequence-volume editing' : 'sequence-envelope sequence-volume'}
    onPointerDown={editable ? e => {
      if (e.target !== e.currentTarget) return;
      e.preventDefault(); e.stopPropagation();
      const point = read(e.currentTarget, e);
      commit([...saved, { ...point, time: round(point.time) }].sort((a, b) => a.time - b.time).filter((p, i, all) => !i || p.time > all[i - 1]!.time));
    } : undefined} onClick={editable ? e => e.stopPropagation() : undefined}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,100 ${line} 100,100`} />
      <polyline points={line} />
    </svg>
    {editable && points.map((point, i) => <span key={i} role="slider" tabIndex={0} className="sequence-fade-point"
      aria-label={`${t('volumePoints')} ${i + 1}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(point.gain * 100)} aria-valuetext={`${Math.round(point.gain * 100)}% · ${point.time.toFixed(2)} s`}
      style={{ left: `${x(point.time)}%`, top: `${(1 - point.gain) * 100}%` }} title={`${Math.round(point.gain * 100)}% · ${point.time.toFixed(2)} s`}
      onDragStart={e => { e.preventDefault(); e.stopPropagation(); }}
      onPointerDown={e => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setDraft({ index: i, point: place(i, { ...point, ...read(e.currentTarget.parentElement!, e) }) }); }}
      onPointerUp={e => { e.stopPropagation(); if (draft?.index === i) commit(points); setDraft(undefined); }}
      onPointerCancel={() => setDraft(undefined)} onClick={e => e.stopPropagation()}
      onKeyDown={e => {
        const step = e.shiftKey ? .1 : .01;
        const moved = e.key === 'ArrowUp' ? { ...point, gain: round(Math.min(1, point.gain + step)) } : e.key === 'ArrowDown' ? { ...point, gain: round(Math.max(0, point.gain - step)) }
          : e.key === 'ArrowLeft' ? place(i, { ...point, time: point.time - length * step }) : e.key === 'ArrowRight' ? place(i, { ...point, time: point.time + length * step }) : null;
        if (moved) { e.preventDefault(); e.stopPropagation(); commit(points.map((p, j) => j === i ? moved : p)); }
        else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); commit(points.filter((_, j) => j !== i)); }
      }} />)}
  </span>;
}
