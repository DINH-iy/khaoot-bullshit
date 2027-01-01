import { mapNames } from './map-view.js';
import { smoothShape } from './smooth-shape.js';
import { useEffect, useState } from 'react';
import './geo.css';
import { COUNTRIES, geoNoBorders, geoRule, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { Avatar } from '../../players/avatar.js';
import { GameMap, WORLD_ZOOM, type MapApi, type MapPin } from '../../maps/game-map.js';
import { useBorder } from '../../maps/load-shapes.js';
import { askedMap, BorderNames } from './border-parts.js';
import type { MinigameLive } from '../shared/minigame-stage.js';
import { geoPlaceLine, playerPin } from './people.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * The shared screen while one of the other map games is played (page 44, boards 01, 04, 05, 11): the question top left
 * and the map. Whose flag?: the flag big beside the globe; Whose shape?: the outline in white. Which way?: city A with
 * its 500 / 1,000 / 2,000 km rings. Neighbours: the whole world without names (finding the country is part of the game). Hot & cold: everyone's last tap and how many taps,
 * never the warm words and never where someone found it. Paint it: the area's name over the map. Draw the border: the two countries as
 * one shape. Never anyone's answer.
 */
export function GeoPlayScreen({ state, stage, live }: { state: RoomSnapshot; stage: Stage; live?: MinigameLive | undefined }) {
  const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>;
  const play = settings.play ?? 'pin';
  const answered = new Set(stage.answeredIds ?? []);
  const count = stage.answeredIds ? answered.size : stage.submittedCount; const total = stage.eligibleCount || state.players.length;
  const clue = stage.minigame?.geoClue; const name = clue ? clue.names?.[language] ?? clue.name : '';
  const code = stage.minigame?.geoCountry; const country = code ? COUNTRIES.find(entry => entry.code === code) : undefined;
  const countryName = country ? country.names[language] ?? country.names.en : '';
  const start = play === 'compass' ? settings.start : undefined; const startName = start ? start.names?.[language] ?? start.name : '';
  const pair = useBorder(play === 'border' ? stage.minigame?.geoBorder : undefined); const [map, setMap] = useState<MapApi | null>(null);
  useEffect(() => {
    if (!pair || !map) return; const { width, height } = map.size();
    const camera = map.cameraFor([...pair.frame], { top: Math.round(height * 0.3), right: Math.round(width * 0.08), bottom: Math.round(height * 0.1), left: Math.round(width * 0.08) }, 8); if (camera) map.flyTo(camera, 1200);
  }, [pair, map]);
  const title = play === 'border' ? <BorderNames stage={stage} language={language} /> : play === 'flag' ? g('playFlagQ') : play === 'shape' ? g('playShapeQ') : play === 'neighbours' ? g('playNeighboursQ', { country: countryName })
    : play === 'hot-cold' ? g('playHotQ') : play === 'paint' ? g('playPaintQ', { name }) : g('screenCompassQ', { from: startName, to: name });
  const how = play === 'border' ? g('playBorderLine') : play === 'flag' || play === 'shape' ? g('screenCountryHow') : play === 'neighbours' ? g('screenNeighboursHow')
    : play === 'hot-cold' ? g('screenHotHow', { km: geoRule(settings.rules, 'within') }) : play === 'paint' ? g('playPaintLine') : g('screenCompassHow', { from: startName });
  const status = play === 'compass' ? g('screenArrows', { count, total }) : play === 'neighbours' || play === 'hot-cold' || play === 'paint' || play === 'border' ? g('screenPlaying', { count, total }) : g('screenPicked', { count, total });

  // Hot & cold: the taps come live from the server (where each tapped last, how many, found or not).
  const taps = live?.probes?.stageRunId === stage.id ? live.probes.taps : {};
  const hotRows = play === 'hot-cold' ? state.players.map(player => ({ player, tap: taps[player.id] }))
    .sort((a, b) => Number(Boolean(b.tap?.found)) - Number(Boolean(a.tap?.found)) || (a.tap?.found ? (a.tap.n - (b.tap?.n ?? 0)) : (b.tap?.n ?? 0) - (a.tap?.n ?? 0)) || a.player.displayName.localeCompare(b.player.displayName)) : [];
  const pins: MapPin[] = hotRows.flatMap(({ player, tap }) => tap?.at && !tap.found ? [{ id: player.id, at: tap.at, color: playerPin(state, player.id).color, label: playerPin(state, player.id).label }] : []);
  const side = play === 'flag' || play === 'shape';
  const initial = start ? { center: start.at, zoom: 3.6 } : { center: { lat: 22, lon: side ? -40 : 10 }, zoom: WORLD_ZOOM.screen };
  return <div className={`geo-play-screen is-${play}`}>
    <div className="geo-play-screen-map">
      <GameMap view={play === 'compass' || play === 'paint' || play === 'border' ? 'flat' : 'globe'} label={g('mapLabel')} interactive={false} initial={initial} pins={pins} cluster={false}
        {...(play === 'border' ? { ...askedMap(pair), onReady: setMap } : { names: mapNames(settings.map, stage.minigame) })}
        {...(geoNoBorders(play, settings.map) ? { see: 'coast' as const } : {})}
        {...(side ? { viewPadding: { top: 0, right: 0, bottom: 0, left: 720 } } : {})}
        {...(start ? { flag: { at: start.at, scale: 0.8 }, rings: { center: start.at, opacity: 0.55, km: [500, 1000, 2000], color: '#ffffff' }, tags: [{ id: 'start', at: start.at, text: startName, opacity: 1 }] } : {})} />
    </div>
    <div className="geo-play-screen-text">
      {geoPlaceLine(stage) && <p className="geo-screen-place">{geoPlaceLine(stage)}</p>}
      <p className="geo-screen-title">{title}</p>
      <p className="geo-screen-how">{how}</p>
      {play === 'flag' && stage.minigame?.geoFlag && <img className="geo-play-flag" src={stage.minigame.geoFlag} alt="" />}
      {play === 'shape' && stage.minigame?.geoShape && <svg className="geo-play-shape" viewBox="0 0 1000 1000" aria-hidden="true"><path d={smoothShape(stage.minigame.geoShape)} /></svg>}
    </div>
    {play === 'hot-cold' && <ol className="geo-ranks geo-hot-ranks">
      {hotRows.slice(0, 9).map(({ player, tap }, index) => <li key={player.id} className={tap?.found ? 'is-found' : undefined}>
        <span className="geo-rank-number">{index + 1}</span><Avatar look={player.look} size={30} />
        <span className="geo-rank-who"><strong>{player.displayName}</strong><span>{!tap ? g('noTapsYet') : tap.found ? (tap.n === 1 ? g('playHotFoundOne') : g('playHotFound', { count: tap.n })) : g('tapsSoFar', { count: tap.n })}</span></span>
        {tap?.found && <span className="geo-hot-found">{g('found')}</span>}</li>)}
    </ol>}
    <p className="geo-play-status" role="status">{status}</p>
  </div>;
}
