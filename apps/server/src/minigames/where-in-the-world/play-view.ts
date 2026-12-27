import { createHash } from 'node:crypto';
import { COMPASS_ARROW_AWAY, decodeCountries, geoBearing, geoScaleOf, shapePath, shapeTurn, isMapGameName, type CountryTopology, type GeoSettings } from '@party/contracts';
import topology from '@party/contracts/data/countries.topo.json' with { type: 'json' };
import { askedAreaName } from '../../geo/packs.js';
import { flagExists } from './flags.js';

/**
 * What a screen gets of the other map games while a place is played (page 44), never the answer: the flag by the run's
 * own address (so it does not name the country), the country's outline as a picture without latitudes and longitudes
 * (turned when the round says so), the country whose neighbours are tapped (that is the question), and how the number
 * of Where & how many is asked (never the number).
 */
const lo = decodeCountries((topology as unknown as { lo: CountryTopology }).lo);
const shapes = new Map<string, string>();

/**
 * Which way?'s arrow before a player moves it: a direction by chance, the same on every phone of the run, and never close
 * to the right one (owner, 26 Dec 2026). The place goes into the draw too, so the run's id alone does not give the draws.
 */
export function startArrow(settings: GeoSettings, stageRunId: string): number {
  const right = geoBearing(settings.start!.at, settings.answer.at);
  for (let turn = 0; ; turn++) {
    const drawn = createHash('sha256').update(`${stageRunId}:${settings.answer.at.lat}:${settings.answer.at.lon}:${turn}`).digest().readUInt32BE(0) % 360;
    if (Math.abs(((drawn - right + 540) % 360) - 180) >= COMPASS_ARROW_AWAY) return drawn;
  }
}

export function playView(settings: GeoSettings, stageRunId: string) {
  const play = settings.play; const code = settings.secret?.code;
  const flag = code && (play === 'flag' || play === 'neighbours' || play === 'border') && flagExists(code) ? { geoFlag: `/api/geo/flags/${stageRunId}` } : {};
  let shape = {};
  if (play === 'shape' && code) {
    const key = `${stageRunId}:${code}`;
    let path = shapes.get(key);
    if (path === undefined) {
      const outline = lo.find(country => country.code === code)?.outline ?? (settings.answer.kind !== 'spot' ? settings.answer.outline : null);
      path = outline ? shapePath(outline, settings.rules?.turn ? shapeTurn(stageRunId) : 0) : '';
      shapes.set(key, path); if (shapes.size > 256) shapes.delete(shapes.keys().next().value!);
    }
    if (path) shape = { geoShape: path };
  }
  const border = play === 'border' && code && settings.secret?.with ? { geoBorder: [code, settings.secret.with] as [string, string] } : {};
  const country = play === 'neighbours' && code ? { geoCountry: code } : {};
  const arrow = play === 'compass' && settings.start ? { geoArrow: startArrow(settings, stageRunId) } : {};
  const count = settings.count ? { geoCount: { question: settings.secret?.question ?? '', scale: geoScaleOf(settings.count.ask), step: settings.count.step ?? 10,
    ...(settings.secret?.numberSource ? { source: settings.secret.numberSource } : {}),
    ...(settings.secret?.number === undefined ? { missing: true as const } : {}) } } : {};
  return { ...flag, ...shape, ...border, ...country, ...arrow, ...count };
}

/**
 * The name of the place asked for, when that is the question (never where it is the answer: a flag, a shape, hot and cold, a
 * border). A pin round with nothing to go on (no picture, no street, no text of the maker's) asks for its place by name too:
 * the game's name is no question. A maker's own text stays, and the name is not sent with it: it may be what it asks for.
 */
export function clueName(settings: GeoSettings, { prompt, several, picture, photo }: { prompt: string; /** One of several places. */ several: boolean; picture: boolean; /** A player's own photo, which is always the clue. */ photo: boolean }): { name: string; names?: GeoSettings['answer']['names'] } | null {
  const { play = 'pin', answer, clue, shown } = settings; const plain = { name: answer.name ?? '', ...(answer.names ? { names: answer.names } : {}) };
  if (play === 'paint') return askedAreaName(answer);
  if (play === 'neighbours' || play === 'compass') return plain;
  if (play !== 'pin') return null;
  if (clue === 'name' && several) return plain;
  return !photo && !picture && !shown?.street && answer.name && isMapGameName(prompt) ? plain : null;
}
