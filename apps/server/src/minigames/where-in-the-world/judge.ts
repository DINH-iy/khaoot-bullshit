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
  const { answer, inside } = settings as MinigameSettings<'where-in-the-world'>;
  return { value: Math.round(measurePin(answer, pin.data, inside !== false).km * 10), pin: pin.data };
};
