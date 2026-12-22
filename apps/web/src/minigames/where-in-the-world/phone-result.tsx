import { useMemo } from 'react';
import './geo.css';
import { measurePin, type GeoAnswer, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { ordinal } from '../../i18n/ordinal.js';
import { GameMap, type MapApi } from '../../maps/game-map.js';
import { geoKm, geoPoints, playerPin } from './people.js';
import { GeoClue } from './phone.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;

/**
 * The phone's result (boards GG “how far off”, “area round”, GEO “how far off”): the map flies to your pin and the
 * answer with your flight path, and the card says how far off you were (or Spot on inside the area), your points,
 * your place and the closest player.
 */
export function GeoPhoneResult({ state, stage, answer, awardMilli, label }: { state: RoomSnapshot; stage: Stage; answer: Answer; awardMilli: string | undefined; label: string }) {
  const g = useTexts('where-in-the-world');
  const target = answer.geoAnswer as GeoAnswer | undefined;
  const inside = (stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>> | undefined)?.inside !== false;
  const players = answer.entries.filter(entry => entry.playerId);
  const own = players.find(entry => entry.playerId === state.selfPlayerId);
  const me = playerPin(state, state.selfPlayerId);
  const measured = useMemo(() => own?.pin && target ? measurePin(target, own.pin, inside) : null, [own?.pin, target, inside]);
  const closest = players.find(entry => entry.place === 1 && entry.value !== null);
  const closestName = closest ? playerPin(state, closest.playerId).name : null;
  const isArea = target && target.kind !== 'spot' && inside;
  const fit = (api: MapApi) => {
    if (!target) return;
    const points = [target.at, ...(own?.pin ? [own.pin] : []), ...(measured ? [measured.to] : [])];
    const camera = api.cameraFor(points, { top: 120, right: 50, bottom: 260, left: 50 }, isArea ? 12 : 8);
    if (camera) api.flyTo(camera, 1600);
  };
  return <div className="geo-phone geo-phone-result" role="region" aria-label={label}>
    <GameMap view={(stage.minigame?.settings['view'] as 'globe' | 'flat' | undefined) ?? 'globe'} label={g('screenMapLabel')} pinSize={[40, 44]} interactive
      area={isArea ? target.outline : null} flag={target && !isArea ? { at: target.at, scale: 1 } : null}
      pins={own?.pin ? [{ id: 'own', at: own.pin, color: me.color, label: me.label }] : []}
      paths={own?.pin && measured && !measured.inside ? [{ id: 'own', from: own.pin, to: measured.to, color: me.color, progress: 1, opacity: 0.95 }] : []}
      onReady={fit}>
      <GeoClue stage={stage}>{target?.name ?? null}</GeoClue>
      <div className="geo-action">
        <div className="geo-sheet geo-result-card">
          <div className="geo-result-top">
            <span className="geo-result-main">
              <span className="geo-result-label">{!own?.pin ? g('noPin') : measured?.inside ? g('insideOf', { name: target?.name ?? '' }) : isArea ? g('outsideBy') : g('offBy')}</span>
              <strong className="geo-result-km">{!own?.pin ? '—' : measured?.inside || own.value === 0 ? g('spotOn') : geoKm(own.value ?? 0)}</strong>
            </span>
            <span className={`geo-result-points${Number(awardMilli ?? 0) > 0 ? '' : ' is-zero'}`}>{geoPoints(awardMilli)}</span>
          </div>
          {own?.pin ? <dl className="geo-result-facts">
            <div><dt>{g('place')}</dt><dd>{own.place ? g('placeOf', { place: ordinal(own.place), total: players.length }) : '—'}</dd></div>
            <div><dt>{g('closest')}</dt><dd>{closest && closestName ? g('closestValue', { name: closestName, distance: closest.value === 0 ? g('spotOn') : geoKm(closest.value ?? 0) }) : '—'}</dd></div>
          </dl> : <p className="geo-result-note">{g('noPinNote')}</p>}
        </div>
      </div>
    </GameMap>
  </div>;
}
