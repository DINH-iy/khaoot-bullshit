import type { GeoScale } from '@party/contracts';
import { along, scaleFor, spread } from '../measure.js';

// The line of Where and how many: everybody's number where it belongs. No DOM: tested with numbers (test/results/map-fit.test.ts).

export const TRACK = { from: 160, to: 1280 } as const;
/** So many people have their number next to their face; with more the others stand small under the line. */
export const NAMED = 6; export const NAMED_MANY = 5; export const SMALL_FACE = 40; const SMALL_MOST = 25;

/** Where every number stands on the board. Sizes far apart (a village and a country) go in steps of ten, so nobody stands on top of the others. */
export function numberSpots(numbers: readonly number[], real: number, scale: GeoScale): { real: number; spots: number[] } {
  const all = [real, ...numbers]; const low = Math.min(...all); const high = Math.max(...all); const steps = scale === 'log' && low > 0 && high / low > 12;
  const read = (value: number) => steps ? Math.log10(value) : value; const range = scaleFor(numbers.map(read), read(real), scale === 'log' && !steps ? 0 : -Infinity);
  const x = (value: number) => Math.round(along(read(value), range, TRACK.from + 14, TRACK.to - 14) * 10) / 10;
  return { real: x(real), spots: numbers.map(x) };
}

export interface CountPlaces { /** The middle of each named person, in the order given. */ named: number[]; /** The middle of each small face. */ small: number[]; more: number }
/** `spots`: the best first. */
export function countPlaces(spots: readonly number[]): CountPlaces {
  const count = spots.length > NAMED ? NAMED_MANY : spots.length; const rest = spots.slice(count); const shown = rest.slice(0, rest.length > SMALL_MOST ? SMALL_MOST - 1 : SMALL_MOST);
  const place = (list: readonly number[], gap: number, from: number, to: number) => { const order = list.map((spot, index) => ({ spot, index })).sort((a, b) => a.spot - b.spot); const at = spread(order.map(entry => entry.spot), gap, from, to); const result: number[] = []; order.forEach((entry, index) => { result[entry.index] = at[index]!; }); return result; };
  return { named: place(spots.slice(0, count), 208, 184, 1256), small: place(shown, SMALL_FACE + 6, 110, rest.length > shown.length ? 1230 : 1330), more: rest.length - shown.length };
}
