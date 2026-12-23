import { GeoPointSchema, measurePin, type MinigameSettings } from '@party/contracts';
import { requireGame } from '../../game/errors.js';
import type { ResultJudge } from '../shared/judging.js';
import { judgePlay } from './modes.js';

/**
 * Where in the world?: the phone sends its pin; the server measures it against the answer saved in the game
 * (over the globe to a spot; for an area spot on inside, else to the nearest edge). The result is that distance
 * in tenths of a km, so every screen and the points read the same number. The other map games (modes.ts) send their
 * own answer (a country, taps, a painting); Which way?'s arrow tip is a pin, and Where & how many adds a number.
 */
export const whereInTheWorld: ResultJudge = ({ settings, value, at, started }) => {
  requireGame(at >= started, 'INVALID_SUBMISSION');
  const geoSettings = settings as MinigameSettings<'where-in-the-world'>;
  const play = geoSettings.play ?? 'pin';
  const open = value.open === true ? { open: true as const } : {};
  if (play !== 'pin' && play !== 'compass') return { ...judgePlay(geoSettings, value.geo, at, started), ...open };
  const pin = GeoPointSchema.safeParse(value.pin);
  requireGame(pin.success, 'INVALID_SUBMISSION');
  const { answer, inside, map } = geoSettings;
  // Fog taps are kept only when they cost points (the phone counts them; the fog is drawn on the phone).
  const taps = map?.see === 'fog' && map.tapCost && Number.isInteger(value.taps) ? { taps: Math.max(0, Math.min(999, value.taps!)) } : {};
  // Where & how many: the number guessed after the pin (scored with the reveal, modes.ts).
  const number = geoSettings.count && value.geo?.number !== undefined && Number.isFinite(value.geo.number) ? { geo: { number: value.geo.number } } : {};
  // A dropped pin that is not locked in yet keeps that mark (it scores the same; it only does not count as “in”).
  return { value: Math.round(measurePin(answer, pin.data, inside !== false).km * 10), pin: pin.data, ...open, ...taps, ...number };
};
