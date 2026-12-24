import { useEffect, useState } from 'react';
import './geo.css';
import { COUNTRIES, type CountryShape, type GeoAnswer, type GeoPlayValue, type GeoPoint, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { PlaceCard } from '../../room/place-card.js';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { ordinal } from '../../i18n/ordinal.js';
import { GameMap, type MapApi, type MapMark, type MapPin } from '../../maps/game-map.js';
import { loadMapShapes, useBorder } from '../../maps/load-shapes.js';
import { geoKm, geoPoints, playerPin } from './people.js';
import { drawnLine, pairMarks, realBorder, useDrawing } from './border-parts.js';
import { PLAY_COLORS } from './play-colors.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;
const countryName = (code: string, language: string) => { const info = COUNTRIES.find(country => country.code === code); return info ? info.names[language as 'en'] ?? info.names.en : code; };

/**
 * The phone's result in the other map games (page 44): the answer in gold on the map with your own answer on it (your
 * country, your taps, your painting), and the card with what it was worth, your points and your place.
 */
export function GeoPlayResult({ state, stage, answer, awardMilli, label }: { state: RoomSnapshot; stage: Stage; answer: Answer; awardMilli: string | undefined; label: string }) {
  const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const play = ((stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>).play ?? 'flag';
  const target = answer.geoAnswer as GeoAnswer | undefined; const code = answer.geoCode ?? null;
  const players = answer.entries.filter(entry => entry.playerId);
  const own = players.find(entry => entry.playerId === state.selfPlayerId);
  const geo: GeoPlayValue | null = own?.geo ?? null; const me = playerPin(state, state.selfPlayerId);
  const [shapes, setShapes] = useState<CountryShape[] | null>(null);
  useEffect(() => { let current = true; void loadMapShapes().then(loaded => { if (current) setShapes(loaded.hi.shapes); }).catch(() => undefined); return () => { current = false; }; }, []);
  const shapeOf = (country: string) => shapes?.find(shape => shape.code === country);
  const neighbours = code ? COUNTRIES.find(country => country.code === code)?.neighbours ?? [] : [];

  const codes = stage.minigame?.geoBorder; const pair = useBorder(play === 'border' ? codes : undefined); const drawing = useDrawing(Boolean(pair), 1000);
  const [map, setMap] = useState<MapApi | null>(null);
  useEffect(() => { const camera = pair && map?.cameraFor([...pair.frame], { top: 130, right: 36, bottom: 270, left: 36 }, 8); if (camera) map?.flyTo(camera, 900); }, [pair, map]);

  const marks: MapMark[] = []; const pins: MapPin[] = [];
  const answerShape = code ? shapeOf(code) : undefined;
  if (play === 'border') marks.push(...pairMarks(pair));
  else if (answerShape) marks.push({ id: 'answer', outline: answerShape.outline, color: PLAY_COLORS.gold, fill: 0.35, line: 3 });
  if ((play === 'flag' || play === 'shape') && geo?.country && geo.country !== code) { const shape = shapeOf(geo.country); if (shape) marks.push({ id: 'own', outline: shape.outline, color: me.color, fill: 0.4, line: 2 }); }
  if (play === 'neighbours') for (const neighbour of neighbours) {
    const shape = shapeOf(neighbour); const found = geo?.picks?.some(pick => pick.code === neighbour);
    if (shape) marks.push({ id: neighbour, outline: shape.outline, color: found ? PLAY_COLORS.right : '#A1A1AA', fill: found ? 0.45 : 0.15, line: 1.5 });
  }
  if (play === 'neighbours') for (const pick of geo?.picks ?? []) if (pick.code !== code && !neighbours.includes(pick.code)) { const shape = shapeOf(pick.code); if (shape) marks.push({ id: `wrong:${pick.code}`, outline: shape.outline, color: PLAY_COLORS.wrong, fill: 0.4, line: 1.5 }); }
  if (play === 'hot-cold') (geo?.probes ?? []).forEach((at, index) => pins.push({ id: `tap:${index}`, at, color: me.color, label: String(index + 1), scale: 0.7 }));

  const fit = (api: MapApi) => {
    if (play === 'border') { setMap(api); return; }
    const corners = (shape: CountryShape | undefined): GeoPoint[] => shape && shape.box[2] - shape.box[0] < 180 ? [{ lat: shape.box[1], lon: shape.box[0] }, { lat: shape.box[3], lon: shape.box[2] }] : [];
    const points = [...(target ? [target.at] : []), ...corners(answerShape), ...(geo?.country ? corners(shapeOf(geo.country)) : []), ...(play === 'hot-cold' ? geo?.probes ?? [] : [])];
    const camera = points.length ? api.cameraFor(points, { top: 120, right: 40, bottom: 260, left: 40 }, 7) : null;
    if (camera) api.flyTo(camera, 1400);
  };
  const name = play === 'border' && codes ? codes.map(one => countryName(one, language)).join(' | ') : code ? countryName(code, language) : target?.names?.[language] ?? target?.name ?? '';
  const main = !geo ? g('noAnswer')
    : play === 'flag' || play === 'shape' ? (!geo.country ? g('noAnswer') : geo.steps === 0 ? g('resultRight') : geo.steps === 1 ? g('resultNextDoor', { country: countryName(geo.country, language) }) : g('resultAway', { country: countryName(geo.country, language), count: geo.steps ?? 99 }))
      : play === 'neighbours' ? g('foundOf', { found: geo.right ?? 0, total: geo.total ?? neighbours.length })
        : play === 'hot-cold' ? (geo.found ? (geo.taps === 1 ? g('playHotFoundOne') : g('playHotFound', { count: geo.taps ?? 0 })) : g('hotNotFound', { count: geo.probes?.length ?? 0 }))
          : play === 'border' ? (geo.line?.length && own?.value != null ? g('kmOff', { distance: geoKm(own.value) }) : g('noAnswer'))
          : g('paintRight', { share: Math.round((geo.share ?? 0) / 10) });
  return <div className="geo-phone geo-phone-result" role="region" aria-label={label}>
    <GameMap view="globe" label={g('screenMapLabel')} pinSize={[30, 34]} interactive onReady={fit} marks={marks} pins={pins} cluster={false}
      lines={play === 'border' ? [...realBorder(pair, 5, drawing), ...drawnLine('own', geo?.line, me.color, { width: 4, edge: '#ffffff' })] : []}
      flag={play === 'hot-cold' && target ? { at: target.at, scale: 1 } : null} area={play === 'paint' && target && target.kind !== 'spot' ? target.outline : null}
      paint={play === 'paint' && geo?.paint?.length ? { dots: geo.paint, color: me.color, opacity: 0.7 } : null}>
      <div className="geo-clue"><span className="geo-clue-text"><strong>{name}</strong><span>{play === 'neighbours' ? g('revealNeighboursTitle', { country: name }) : play === 'border' ? g('revealBorderSub') : g('wasAnswer')}</span></span></div>
      <div className="geo-action">
        <div className="geo-sheet geo-result-card">
          <div className="geo-result-top">
            <span className="geo-result-main"><strong className="geo-result-km">{main}</strong></span>
            <span className={`geo-result-points${Number(awardMilli ?? 0) > 0 ? '' : ' is-zero'}`}>{geoPoints(awardMilli)}</span>
          </div>
          <dl className="geo-result-facts">
            <div><dt>{g('place')}</dt><dd>{own?.place ? g('placeOf', { place: ordinal(own.place), total: players.length }) : '—'}</dd></div>
            {play === 'neighbours' && geo?.wrong ? <div><dt>{g('wrongLabel')}</dt><dd>{geo.wrong}</dd></div> : null}
            {play === 'paint' && geo?.outside ? <div><dt>{g('outsideLabel')}</dt><dd>{g('paintOutside', { share: Math.round(geo.outside / 10) })}</dd></div> : null}
          </dl>
        </div>
        {!state.arcade && <PlaceCard state={state} stage={stage} />}
      </div>
    </GameMap>
  </div>;
}
