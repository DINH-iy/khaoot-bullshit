import type { GeoPoint } from '@party/contracts';

/** A line drawn on the phone (Draw the border), as [lat, lon] points. */
export type DrawnLine = [number, number][];
/** A stroke that starts this close to an end of the line goes on from it, in CSS pixels (a finger is not precise). */
const NEAR_PX = 32;
const round = (value: number) => Math.round(value * 1e4) / 1e4;
const pointOf = ({ lat, lon }: GeoPoint): [number, number] => [round(lat), round(lon)];

/** What the line is when a stroke starts at `at`: the same line (turned round when it goes on from its start), or a new one. */
export function startLine(line: DrawnLine, at: GeoPoint, pixelsTo: (point: GeoPoint) => number): DrawnLine {
  const first = line[0]; const last = line.at(-1); if (!first || !last || line.length < 2) return [pointOf(at)];
  const toLast = pixelsTo({ lat: last[0], lon: last[1] }); const toFirst = pixelsTo({ lat: first[0], lon: first[1] });
  if (Math.min(toLast, toFirst) > NEAR_PX) return [pointOf(at)];
  return toLast <= toFirst ? line : [...line].reverse();
}

/** The line with one more point; at its most points every second one goes, so a long line gets coarser instead of stopping. */
export function addPoint(line: DrawnLine, at: GeoPoint, most: number): DrawnLine {
  const room = line.length < most ? line : line.filter((_, index) => index % 2 === 0 || index === line.length - 1);
  return [...room, pointOf(at)];
}
