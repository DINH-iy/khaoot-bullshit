import { GEO_REVEAL_END_S, GEO_STEP_START_S, geoInterpolate, geoStepAt, type GeoPoint } from '@party/contracts';

/**
 * The shared screen's reveal of Where in the world? as one timeline (seconds), with the prototype's timings (GeoGlobe
 * on page 42). The host's three steps start at 0, 4.2 and 7.4 s; the whole reveal ends at 11.5 s.
 * 1 Everyone's pins: the globe turns slowly past the pins while they drop in, one after another (held there, the
 *   host's step 1 shows them all; the prototype turned to the answer already, which hides pins far from it).
 * 2 The answer: the globe turns to the answer (4.2–5.1 s) as the flag (or the gold area) lands with a 0.3 s pop;
 *   the flight paths grow 5–7 s.
 * 3 Closest three: the camera flies in to the closest three (7.4–10 s) while the other paths fade; the ranked list
 *   slides in (8–9 s); the 300 and 1,000 km rings and the name tags fade in from 9.6 s (0.4 s).
 * Pure: the screen asks for a frame at a time, so the host's step buttons, Replay and reduced motion are all just times.
 */
export interface RevealPlayer { id: string; pin: GeoPoint; to: GeoPoint }
export interface RevealFrame {
  step: 1 | 2 | 3;
  /** 0–1 per pin, in the order given. */
  drops: number[];
  /** The flag's or area's pop, 0–1; 0 before it lands. */
  answer: number;
  /** How far each flight path has grown (0–1) and how strongly it shows (the closest three keep theirs). */
  paths: { progress: number; opacity: number }[];
  ranks: { opacity: number; shift: number };
  /** The rings and the name tags. */
  labels: number;
  /** 0 while the globe turns to the answer, then 0–1 as it flies in to the closest three. */
  fly: number;
  /** 0–1: the slow turn past the pins (step 1). */
  drift: number;
  /** 0–1: the turn from the pins to the answer (step 2). */
  turn: number;
}

export const ease = (k: number) => k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const clamp = (k: number) => Math.max(0, Math.min(1, k));

/** The frame at reveal time `t`; `players` sorted closest first (the first three are the closest three). */
export function revealFrame(t: number, players: readonly RevealPlayer[]): RevealFrame {
  const time = Math.max(0, Math.min(GEO_REVEAL_END_S, t));
  const pathK = ease((time - 5) / 2); const fade = 1 - ease((time - GEO_STEP_START_S[3]) / 2.6); const rank = ease(time - 8);
  return {
    step: geoStepAt(time),
    // Pins drop in over the first two seconds, a little after one another (the last one by 2.2 s at most).
    drops: players.map((_, index) => clamp((time - 0.2 - index * Math.min(0.25, 1.6 / Math.max(1, players.length))) / 0.4)),
    answer: time < GEO_STEP_START_S[2] ? 0 : clamp((time - GEO_STEP_START_S[2]) / 0.3),
    paths: players.map((_, index) => ({ progress: pathK, opacity: 0.95 * (index < 3 ? 1 : fade) })),
    ranks: { opacity: rank, shift: Math.round(40 * (1 - rank)) },
    labels: clamp((time - 9.6) / 0.4),
    drift: ease(time / GEO_STEP_START_S[2]),
    turn: ease((time - GEO_STEP_START_S[2]) / 0.9),
    fly: ease((time - GEO_STEP_START_S[3]) / 2.6),
  };
}

/** The end of the step a time is in: reduced motion shows a step's end state straight away. */
export const stepEnd = (step: 1 | 2 | 3) => step === 3 ? GEO_REVEAL_END_S : GEO_STEP_START_S[(step + 1) as 2 | 3];

/** A map that takes at most this long to come up still plays the reveal from its start. */
const LATE_START_MS = 4000;
/**
 * How much later (ms) this screen starts the reveal because its map was only ready at `readyAt`: the pins drop in on a
 * map that is there, not halfway. A screen opened well after the reveal joins it where the room is.
 */
export function lateStartMs(since: string, readyAt: number): number {
  const late = readyAt - Date.parse(since);
  return late > 0 && late <= LATE_START_MS ? late : 0;
}

/** Where step 1 looks: over the middle of the pins (with no pins, a third of the way round from the answer). */
export function turnStart(answer: GeoPoint, pins: readonly GeoPoint[]): GeoPoint {
  let x = 0, y = 0, z = 0;
  for (const pin of pins) {
    const lat = pin.lat * Math.PI / 180; const lon = pin.lon * Math.PI / 180;
    x += Math.cos(lat) * Math.cos(lon); y += Math.cos(lat) * Math.sin(lon); z += Math.sin(lat);
  }
  const length = Math.hypot(x, y, z);
  if (length > 1e-6) return { lat: Math.asin(z / length) * 180 / Math.PI, lon: Math.atan2(y, x) * 180 / Math.PI };
  return { lat: Math.max(-60, Math.min(60, answer.lat + 35)), lon: ((answer.lon + 120 + 540) % 360) - 180 };
}

/** A point moved east (or west, negative) by some degrees of longitude. */
export const eastOf = (point: GeoPoint, degrees: number): GeoPoint => ({ lat: point.lat, lon: ((point.lon + degrees + 540) % 360) - 180 });

/** The camera between two, along the great circle, with the zoom in between. */
export function cameraBetween(from: { center: GeoPoint; zoom: number }, to: { center: GeoPoint; zoom: number }, k: number) {
  return { center: geoInterpolate(from.center, to.center, k), zoom: from.zoom + (to.zoom - from.zoom) * k };
}
