import type { GeoPoint } from '@party/contracts';
import type { MapPath } from '../../maps/types.js';

/** Hot and cold (page 74): somebody's taps as dots in how warm they were, with the accent line through them to the last one, where their face stands. `grown` 0 to 1 while it draws itself. */
export function tapDots(taps: readonly GeoPoint[], heat: readonly string[], colours: { accent: string; back: string }, wide: { line: number; dot: number; rim: number }, grown: number): MapPath[] {
  const legs = taps.length - 1; const straight = { opacity: 1, arrow: true, plain: true } as const;
  const lines = taps.slice(1).map((to, index): MapPath => ({ id: `leg${index}`, from: taps[index]!, to, color: colours.accent, width: wide.line, progress: Math.max(0, Math.min(1, grown * legs - index)), ...straight }));
  // A dot is a line of next to nothing with round ends.
  const dots = taps.slice(0, -1).flatMap((from, index): MapPath[] => { const dot = { from, to: { lat: from.lat + .001, lon: from.lon }, progress: grown * legs >= index - .05 ? 1 : 0, ...straight }; return [{ ...dot, id: `rim${index}`, color: colours.back, width: wide.dot + wide.rim }, { ...dot, id: `dot${index}`, color: heat[index]!, width: wide.dot - wide.rim }]; });
  return grown > 0 ? [...lines, ...dots] : [];
}
