import { decodeCountries, geoScaleOf, shapePath, shapeTurn, type CountryTopology, type GeoSettings } from '@party/contracts';
import topology from '@party/contracts/data/countries.topo.json' with { type: 'json' };
import { flagExists } from './flags.js';

/**
 * What a screen gets of the other map games while a place is played (page 44), never the answer: the flag by the run's
 * own address (so it does not name the country), the country's outline as a picture without latitudes and longitudes
 * (turned when the round says so), the country whose neighbours are tapped (that is the question), and how the number
 * of Where & how many is asked (never the number).
 */
const lo = decodeCountries((topology as unknown as { lo: CountryTopology }).lo);
const shapes = new Map<string, string>();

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
  const count = settings.count ? { geoCount: { question: settings.secret?.question ?? '', scale: geoScaleOf(settings.count.ask), step: settings.count.step ?? 10,
    ...(settings.secret?.numberSource ? { source: settings.secret.numberSource } : {}),
    ...(settings.secret?.number === undefined ? { missing: true as const } : {}) } } : {};
  return { ...flag, ...shape, ...border, ...country, ...count };
}
