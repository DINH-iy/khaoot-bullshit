import type { CSSProperties } from 'react';

// Answer marks as drawings (route arrows, shapes). They are part of the game's look on the stage (Look & feel ›
// answer marks), not app icons, so they keep their filled drawings: Font Awesome Free 6.7.2 solid icons
// (https://fontawesome.com, Copyright 2024 Fonticons, Inc.), licensed CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/); only these paths are copied, unchanged.
const SHAPE_PATHS = {
  'arrow-right': { viewBox: '0 0 448 512', d: 'M438.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-160-160c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L338.8 224 32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l306.7 0L233.4 393.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l160-160z' },
  'bolt': { viewBox: '0 0 448 512', d: 'M349.4 44.6c5.9-13.7 1.5-29.7-10.6-38.5s-28.6-8-39.9 1.8l-256 224c-10 8.8-13.6 22.9-8.9 35.3S50.7 288 64 288l111.5 0L98.6 467.4c-5.9 13.7-1.5 29.7 10.6 38.5s28.6 8 39.9-1.8l256-224c10-8.8 13.6-22.9 8.9-35.3s-16.6-20.7-30-20.7l-111.5 0L349.4 44.6z' },
  'circle': { viewBox: '0 0 512 512', d: 'M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z' },
  'diamond': { viewBox: '0 0 512 512', d: 'M284.3 11.7c-15.6-15.6-40.9-15.6-56.6 0l-216 216c-15.6 15.6-15.6 40.9 0 56.6l216 216c15.6 15.6 40.9 15.6 56.6 0l216-216c15.6-15.6 15.6-40.9 0-56.6l-216-216z' },
  'heart': { viewBox: '0 0 512 512', d: 'M47.6 300.4L228.3 469.1c7.5 7 17.4 10.9 27.7 10.9s20.2-3.9 27.7-10.9L464.4 300.4c30.4-28.3 47.6-68 47.6-109.5v-5.8c0-69.9-50.5-129.5-119.4-141C347 36.5 300.6 51.4 268 84L256 96 244 84c-32.6-32.6-79-47.5-124.6-39.9C50.5 55.6 0 115.2 0 185.1v5.8c0 41.5 17.2 81.2 47.6 109.5z' },
  'play': { viewBox: '0 0 384 512', d: 'M73 39c-14.8-9.1-33.4-9.4-48.5-.9S0 62.6 0 80L0 432c0 17.4 9.4 33.4 24.5 41.9s33.7 8.1 48.5-.9L361 297c14.3-8.7 23-24.2 23-41s-8.7-32.2-23-41L73 39z' },
  'plus': { viewBox: '0 0 448 512', d: 'M256 80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 144L48 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l144 0 0 144c0 17.7 14.3 32 32 32s32-14.3 32-32l0-144 144 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-144 0 0-144z' },
  'square': { viewBox: '0 0 448 512', d: 'M0 96C0 60.7 28.7 32 64 32H384c35.3 0 64 28.7 64 64V416c0 35.3-28.7 64-64 64H64c-35.3 0-64-28.7-64-64V96z' },
  'star': { viewBox: '0 0 576 512', d: 'M316.9 18C311.6 7 300.4 0 288.1 0s-23.4 7-28.8 18L195 150.3 51.4 171.5c-12 1.8-22 10.2-25.7 21.7s-.7 24.2 7.9 32.7L137.8 329 113.2 474.7c-2 12 3 24.2 12.9 31.3s23 8 33.8 2.3l128.3-68.5 128.3 68.5c10.8 5.7 23.9 4.9 33.8-2.3s14.9-19.3 12.9-31.3L438.5 329 542.7 225.9c8.6-8.5 11.7-21.2 7.9-32.7s-13.7-19.9-25.7-21.7L381.2 150.3 316.9 18z' },
} as const;
type Shape = keyof typeof SHAPE_PATHS;

// A route arrow is the one arrow drawing, turned to its direction (degrees, 0 = right).
const ARROWS: Record<string, number> = { '→': 0, '↘': 45, '↓': 90, '↙': 135, '←': 180, '↖': 225, '↑': 270, '↗': 315, '➜': 0 };
// The shape marks (see answerMark in the contracts): each its drawing; ▲ is the play triangle turned upwards.
const SHAPES: Record<string, { icon: Shape; turn?: number }> = { '★': { icon: 'star' }, '●': { icon: 'circle' }, '▲': { icon: 'play', turn: -90 }, '■': { icon: 'square' },
  '◆': { icon: 'diamond' }, '♥︎': { icon: 'heart' }, '♥': { icon: 'heart' }, '✚': { icon: 'plus' }, '⬟': { icon: 'bolt' } };

function Svg({ name, turn = 0 }: { name: Shape; turn?: number }) {
  const shape = SHAPE_PATHS[name]; const style: CSSProperties | undefined = turn ? { transform: `rotate(${turn}deg)` } : undefined;
  return <svg className="text-icon mark-icon" viewBox={shape.viewBox} focusable="false" style={style} aria-hidden><path fill="currentColor" d={shape.d} /></svg>;
}

/** What an answer mark shows: an arrow or shape drawing, or the text itself (letters, numbers, the author's own marks). */
export function Mark({ text }: { text: string }) {
  if (text in ARROWS) return <Svg name="arrow-right" turn={ARROWS[text] ?? 0} />;
  const shape = SHAPES[text]; if (shape) return <Svg name={shape.icon} turn={shape.turn ?? 0} />;
  return <>{text}</>;
}
