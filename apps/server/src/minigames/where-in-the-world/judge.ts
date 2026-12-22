import { GeoPointSchema, measurePin, type MinigameSettings } from '@party/contracts';
import { requireGame } from '../../game/errors.js';
import type { ResultJudge } from '../shared/judging.js';

/**
 * Where in the world?: the phone sends its pin; the server measures it against the answer saved in the game
 * (over the globe to a spot; for an area spot on inside, else to the nearest edge). The result is that distance
 * in tenths of a km, so every screen and the points read the same number.
 */
export const whereInTheWorld: ResultJudge = ({ settings, value, at, started }) => {
  const pin = GeoPointSchema.safeParse(value.pin);
  requireGame(at >= started && pin.success, 'INVALID_SUBMISSION');
  const { answer, inside, map } = settings as MinigameSettings<'where-in-the-world'>;
  // Fog taps are kept only when they cost points (the phone counts them; the fog is drawn on the phone).
  const taps = map?.see === 'fog' && map.tapCost && Number.isInteger(value.taps) ? { taps: Math.max(0, Math.min(999, value.taps!)) } : {};
  // A dropped pin that is not locked in yet keeps that mark (it scores the same; it only does not count as “in”).
  return { value: Math.round(measurePin(answer, pin.data, inside !== false).km * 10), pin: pin.data, ...(value.open === true ? { open: true as const } : {}), ...taps };
};
