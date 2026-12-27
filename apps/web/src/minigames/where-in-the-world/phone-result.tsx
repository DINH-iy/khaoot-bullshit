import { useMemo } from 'react';
import './geo.css';
import { geoDistanceKm, geoInterpolate, measurePin, type GeoAnswer, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { PlaceCard } from '../../room/place-card.js';
import { useTexts } from '../../i18n/texts.js';
import { ordinal } from '../../i18n/ordinal.js';
import { GameMap, WORLD_ZOOM, type MapApi } from '../../maps/game-map.js';
import { geoKm, geoPoints, playerPin } from './people.js';
import { GeoClue } from './phone.js';
import { Icon } from '../../presentation/icons.js';
import { formatCount } from './count.js';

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
  const count = (stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>> | undefined)?.count;
  const fit = (api: MapApi) => {
    if (!target) return;
    const points = [target.at, ...(own?.pin ? [own.pin] : []), ...(measured ? [measured.to] : [])];
    // Far apart (a pin on the other side of the world), no box holds both: look at the middle of the flight path instead.
    const far = own?.pin && measured ? geoDistanceKm(own.pin, measured.to) > 7000 : false;
    const camera = far && own?.pin && measured ? { center: geoInterpolate(own.pin, measured.to, 0.5), zoom: WORLD_ZOOM.phone }
      : api.cameraFor(points, { top: 120, right: 50, bottom: 260, left: 50 }, isArea ? 12 : 8);
    if (camera) api.flyTo(camera, 1600);
  };
  return <div className="geo-phone geo-phone-result" role="region" aria-label={label}>
    <GameMap view={(stage.minigame?.settings['view'] as 'globe' | 'flat' | undefined) ?? 'globe'} label={g('screenMapLabel')} pinSize={[40, 44]} interactive
      area={isArea ? target.outline : null} flag={target && !isArea ? { at: target.at, scale: 1 } : null}
      pins={own?.pin ? [{ id: 'own', at: own.pin, color: me.color, label: me.label, look: me.look }] : []}
      paths={own?.pin && measured && !measured.inside ? [{ id: 'own', from: own.pin, to: measured.to, color: me.color, progress: 1, opacity: 0.95 }] : []}
      onReady={fit}>
      <GeoClue stage={stage} state={state}>{target?.name ?? null}</GeoClue>
      <div className="geo-action">
        {!own?.pin ? <NoPinCard state={state} /> : players.length > BIG_GROUP ? <NeighboursCard state={state} stage={stage} players={players} awardMilli={awardMilli} km={measured?.inside || own.value === 0 ? g('spotOn') : geoKm(own.value ?? 0)} /> : <div className="geo-sheet geo-result-card">
          <div className="geo-result-top">
            <span className="geo-result-main">
              <span className="geo-result-label">{!own?.pin ? g('noPin') : measured?.inside ? g('insideOf', { name: target?.name ?? '' }) : isArea ? g('outsideBy') : g('offBy')}</span>
              <strong className="geo-result-km">{!own?.pin ? '—' : measured?.inside || own.value === 0 ? g('spotOn') : geoKm(own.value ?? 0)}</strong>
            </span>
            <span className={`geo-result-points${Number(awardMilli ?? 0) > 0 ? '' : ' is-zero'}`}>{geoPoints(awardMilli)}</span>
          </div>
          <dl className="geo-result-facts">
            <div><dt>{g('place')}</dt><dd>{own.place ? g('placeOf', { place: ordinal(own.place), total: players.length }) : '—'}</dd></div>
            {count && answer.geoNumber && stage.minigame?.geoCount && <div><dt>{g('numberLabel')}</dt><dd>{[own.geo?.number !== undefined ? g('said', { number: formatCount(own.geo.number, stage.minigame.geoCount.scale, count.ask) }) : '—', formatCount(answer.geoNumber.value, stage.minigame.geoCount.scale, count.ask)].join(' · ')}</dd></div>}
            <div><dt>{g('closest')}</dt><dd>{closest && closestName ? g('closestValue', { name: closestName, distance: closest.value === 0 ? g('spotOn') : geoKm(closest.value ?? 0) }) : '—'}</dd></div>
          </dl>
        </div>}
        {/* Your place in the game under the round's card (step 10.9; not in the arcade, which has its own standing). */}
        {!state.arcade && <PlaceCard state={state} stage={stage} />}
      </div>
    </GameMap>
  </div>;
}

/** More players than this: the phone shows your own place with the player above and below you (page 48, board 07). */
const BIG_GROUP = 9;

/** A big group's result (board 07): how far off and your points, your place of how many, and the players around you. */
function NeighboursCard({ state, stage, players, awardMilli, km }: { state: RoomSnapshot; stage: Stage; players: Answer['entries']; awardMilli: string | undefined; km: string }) {
  const g = useTexts('where-in-the-world');
  const points = new Map((stage.reveal?.awards ?? []).map(award => [award.playerId, award.amountMilli]));
  const order = [...players].filter(entry => entry.value !== null).sort((a, b) => (a.place ?? 999) - (b.place ?? 999) || (a.value ?? 0) - (b.value ?? 0));
  const at = order.findIndex(entry => entry.playerId === state.selfPlayerId);
  const around = order.slice(Math.max(0, Math.min(at - 1, order.length - 3)), Math.max(0, Math.min(at - 1, order.length - 3)) + 3);
  return <div className="geo-sheet geo-result-card geo-around">
    <strong className="geo-around-title">{g('offPoints', { distance: km, points: geoPoints(awardMilli) })}</strong>
    <span className="geo-around-sub">{g('placeFor', { place: ordinal(at + 1), total: players.length })}</span>
    <ol className="geo-around-list">{around.map(entry => { const person = playerPin(state, entry.playerId); const mine = entry.playerId === state.selfPlayerId;
      return <li key={entry.playerId} className={mine ? 'is-own' : undefined}>
        <span className="geo-around-place">{order.indexOf(entry) + 1}</span>
        <span className="geo-nopin-face" style={{ background: person.color }} aria-hidden="true">{person.label}</span>
        <span className="geo-around-who"><strong>{mine ? g('you') : person.name}</strong><span>{entry.value === 0 ? g('spotOn') : geoKm(entry.value ?? 0)}</span></span>
        <span className="geo-around-points">{geoPoints(mine ? awardMilli : points.get(entry.playerId!))}</span>
      </li>; })}</ol>
  </div>;
}

/**
 * No pin when time was up (board WD “Time’s up without a pin”): 0 points, your place in the game with your total,
 * and that a dropped pin counts next time even without Lock in.
 */
function NoPinCard({ state }: { state: RoomSnapshot }) {
  const g = useTexts('where-in-the-world');
  const me = playerPin(state, state.selfPlayerId);
  const order = [...state.view.standings].sort((a, b) => Number(BigInt(b.amountMilli) - BigInt(a.amountMilli)));
  const at = order.findIndex(row => row.playerId === state.selfPlayerId);
  const total = at >= 0 ? order[at]!.amountMilli : '0';
  return <div className="geo-sheet geo-nopin" role="status">
    <div className="geo-nopin-top"><span className="geo-nopin-icon" aria-hidden="true"><Icon name="clock" /></span>
      <span className="geo-sheet-text"><strong>{g('noPinTitle')}</strong><span>{g('noPinZero')}</span></span></div>
    <div className="geo-nopin-you">
      <span className="geo-nopin-place">{at >= 0 ? at + 1 : '—'}</span>
      <span className="geo-nopin-face" style={{ background: me.color }} aria-hidden="true">{me.label}</span>
      <span className="geo-nopin-name">{g('you')}</span>
      <span className="geo-nopin-total">{geoPoints(total).replace(/^\+/, '')}</span>
    </div>
    <p className="geo-result-note">{g('noPinNext')}</p>
  </div>;
}
