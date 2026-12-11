import type { CSSProperties } from 'react';
import './slide-objects.css';

export interface SlideObjectPosition { x: number; y: number; width: number }

// Center coordinates and width use the same percentages on every slide surface.
export function slideObjectStyle({ x, y, width }: SlideObjectPosition): CSSProperties {
  // `--slide-y`: the placement's height on the slide as a number, for rules that keep a part clear of the head line.
  return { left: `${x}%`, top: `${y}%`, width: `${width}%`, '--slide-y': y } as CSSProperties;
}

export const slidePercent = (value: number, min = 0) => Math.min(100, Math.max(min, Math.round(value * 10) / 10));
