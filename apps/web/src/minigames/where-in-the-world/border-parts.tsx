import { useEffect, useState } from 'react';
import type { BorderPair, RoomSnapshot } from '@party/contracts';
import type { MapLine, MapMark } from '../../maps/types.js';
import { countryName } from './play-frame.js';

// Draw the border, on the phones and the shared screen: the two countries' flags and names, and what the map shows.
type Stage = NonNullable<RoomSnapshot['view']['stage']>;

function Flag({ src }: { src: string }) {
  // A country we have no flag of shows only its name.
  const [missing, setMissing] = useState(false); useEffect(() => setMissing(false), [src]);
  return missing ? null : <img src={src} alt="" onError={() => setMissing(true)} />;
}
/** “🇩🇪 Germany | Netherlands 🇳🇱”: the question itself. */
export function BorderNames({ stage, language }: { stage: Stage; language: string }) {
  const codes = stage.minigame?.geoBorder; const flag = stage.minigame?.geoFlag; if (!codes) return null;
  return <span className="geo-border-names">
    <span>{flag && <Flag src={flag} />}{countryName(codes[0], language)}</span><i aria-hidden="true" />
    <span>{flag && <Flag src={`${flag}/with`} />}{countryName(codes[1], language)}</span>
  </span>;
}

/** The two countries as one shape. */
export const pairMarks = (pair: BorderPair | null): MapMark[] => pair ? [{ id: 'pair', outline: pair.outline, color: '#8B74FF', fill: 0.34, line: 2 }] : [];
/** The map while the border is drawn: every border but the asked one (none until the shapes are in, so it never shows). */
export const askedMap = (pair: BorderPair | null) => ({ names: false as const, marks: pairMarks(pair), borders: pair?.others ?? NONE });
const NONE: [number, number][][] = [];

/** A drawn line ([lat, lon]) on the map. */
export const drawnLine = (id: string, line: readonly (readonly [number, number])[] | undefined, color: string, look: Partial<MapLine> = {}): MapLine[] =>
  line && line.length > 1 ? [{ id, points: line.map(([lat, lon]) => [lon, lat] as const), color, ...look }] : [];
/** The real border in the accent colour with the background round it; `progress` while it draws itself. */
export const realBorder = (pair: BorderPair | null, colours: { accent: string; back: string }, width: number, rim: number, progress = 1): MapLine[] => pair && progress > 0
  ? pair.border.map((points, index) => ({ id: `border:${index}`, points, color: colours.accent, edge: colours.back, width, rim, progress })) : [];

const DRAW_MS = 1400;
/** 0–1: the real border drawing itself once `run` is true (at once with reduced motion). */
export function useDrawing(run: boolean, delay: number): number {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setProgress(1); return; }
    const start = performance.now() + delay; let frame = 0;
    const step = () => { const share = Math.max(0, Math.min(1, (performance.now() - start) / DRAW_MS)); setProgress(share); if (share < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [run, delay]);
  return progress;
}
