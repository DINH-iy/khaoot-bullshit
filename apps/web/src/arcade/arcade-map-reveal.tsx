import { useEffect, useMemo, useState } from 'react';
import { geoDistanceKm, measurePin, type GeoAnswer, type GeoPoint, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { GameMap, type MapApi } from '../maps/game-map.js';
import { geoKm, geoPoints, playerPin } from '../minigames/where-in-the-world/people.js';
import { GeoClue } from '../minigames/where-in-the-world/phone.js';
import { Icon } from '../presentation/icons.js';
import { useLeaderStep } from './arcade-round.js';
import './arcade-map.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;

/** How long the answer of a place stays on every phone (the server moves on after the same time, page 49). */
export const PLACE_ANSWER_MS = 8000;

/**
 * Seconds until the round moves on after this place's answer: the time left when the reveal reached this phone (the
 * server's own clock, so a phone set wrong counts the same), then counted down here. Null without a reveal time.
 */
export function usePlaceCountdown(stage: Stage, serverTime: string): number | null {
  const at = stage.reveal?.at;
  const [start] = useState(() => ({ here: Date.now(), left: at ? Date.parse(at) + PLACE_ANSWER_MS - Date.parse(serverTime) : null }));
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer); }, []);
  return start.left === null ? null : Math.max(0, Math.ceil((start.left - (now - start.here)) / 1000));
}

/** Whether a map round's place is the last one (its answer leads to the round's results, not another place). */
export const lastPlace = (stage: Stage) => { const place = stage.minigame?.geoPlace; return !place || place.index + 1 >= place.count; };

/**
 * The answer flies in on the phone (page 49, board 09): without a host and a shared screen every phone shows what the
 * screen would: everyone's pins with their lines to the answer, how far off you were and your points, the closest three
 * with their totals, and when the next place starts. The leader may start it now.
 */
export function ArcadeMapReveal({ state, stage, answer, awardMilli, label }: { state: RoomSnapshot; stage: Stage; answer: Answer; awardMilli: string | undefined; label: string }) {
  const g = useTexts('where-in-the-world'); const t = useTexts('arcade-round');
  const target = answer.geoAnswer as GeoAnswer | undefined;
  const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>;
  const inside = settings.inside !== false; const isArea = Boolean(target && target.kind !== 'spot' && inside);
  const players = answer.entries.filter(entry => entry.playerId);
  const own = players.find(entry => entry.playerId === state.selfPlayerId);
  const pins = useMemo(() => players.flatMap(entry => { const pin = entry.pin as GeoPoint | undefined; if (!pin) return [];
    const person = playerPin(state, entry.playerId); return [{ id: entry.playerId!, at: pin, color: person.color, label: person.label, look: person.look, own: entry.playerId === state.selfPlayerId }]; }), [players, state]);
  const paths = target ? pins.flatMap(pin => { const measured = measurePin(target, pin.at, inside); return measured.inside ? [] : [{ id: pin.id, from: pin.at, to: measured.to, color: pin.color, progress: 1, opacity: pin.own ? 0.95 : 0.6 }]; }) : [];
  const total = (playerId: string) => state.view.standings.find(row => row.playerId === playerId)?.amountMilli ?? '0';
  const points = new Map((stage.reveal?.awards ?? []).map(award => [award.playerId, award.amountMilli]));
  const ranked = [...players].filter(entry => entry.value !== null).sort((a, b) => (a.place ?? 999) - (b.place ?? 999) || (a.value ?? 0) - (b.value ?? 0));
  const top = ranked.slice(0, 3); const mine = own && !top.includes(own) && own.value !== null ? own : null;
  const left = usePlaceCountdown(stage, state.view.serverTime); const last = lastPlace(stage);
  const place = stage.minigame?.geoPlace;
  const { act, busy } = useLeaderStep(state);
  const fit = (api: MapApi) => {
    if (!target) return;
    const near = pins.filter(pin => geoDistanceKm(pin.at, target.at) < 4000).map(pin => pin.at);
    const camera = api.cameraFor([target.at, ...near], { top: 110, right: 40, bottom: 300, left: 40 }, isArea ? 10 : 7);
    if (camera) api.flyTo(camera, 1600);
  };
  const row = (entry: Answer['entries'][number], at: number) => { const person = playerPin(state, entry.playerId); const you = entry.playerId === state.selfPlayerId;
    return <li key={entry.playerId} className={you ? 'is-own' : undefined}>
      <span className="amr-place">{at}</span>
      <Avatar look={person.look} size={30} />
      <span className="amr-who"><strong>{you ? t('mapYou') : person.name}</strong><small>{t('mapInAll', { points: geoPoints(total(entry.playerId!)).replace(/^\+/, '') })}</small></span>
      <span className="amr-points">{geoPoints(points.get(entry.playerId!))}</span>
    </li>; };
  return <div className="geo-phone geo-phone-result amr" role="region" aria-label={label}>
    <GameMap view={(settings.view as 'globe' | 'flat' | undefined) ?? 'flat'} label={g('screenMapLabel')} pinSize={[34, 38]} interactive
      area={isArea && target?.kind !== 'spot' ? target!.outline : null} flag={target && !isArea ? { at: target.at, scale: 1 } : null} pins={pins} paths={paths} onReady={fit}>
      <GeoClue stage={stage} state={state} question={target?.name ?? ''}>{t('mapWasAnswer')}</GeoClue>
      {place && <span className="amr-count" aria-label={t('mapPlaceOf', { index: place.index + 1, count: place.count })}>{place.index + 1} / {place.count}</span>}
      <div className="geo-action amr-action">
        {state.arcade?.leader && !last && <button type="button" className="amr-next" disabled={busy} onClick={() => act('next')}><Icon name="skip-forward" />{t('mapNext')}</button>}
        <div className="geo-sheet amr-sheet" role="status">
          <strong className="amr-title">{own?.pin ? t('mapOffPoints', { distance: own.value === 0 ? g('spotOn') : geoKm(own.value ?? 0), points: geoPoints(awardMilli) }) : g('noPinTitle')}</strong>
          <span className="amr-sub">{[own?.place === 1 && own.value !== null ? t('mapClosest') : '',
            left === null ? '' : last ? t('mapResultsIn', { count: left }) : t('mapNextIn', { count: left })].filter(Boolean).join(' ')}</span>
          <ol className="amr-list">{top.map(entry => row(entry, ranked.indexOf(entry) + 1))}{mine && row(mine, ranked.indexOf(mine) + 1)}</ol>
          {top.length === 0 && <p className="amr-sub">{t('mapNoPins')}</p>}
        </div>
      </div>
    </GameMap>
  </div>;
}

/**
 * The other map games keep their own result on the phone; in the arcade a pill on top says when the next place starts,
 * with the leader's Next beside it.
 */
export function ArcadePlaceBar({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const t = useTexts('arcade-round');
  const left = usePlaceCountdown(stage, state.view.serverTime); const last = lastPlace(stage); const { act, busy } = useLeaderStep(state);
  return <div className="amr-bar" role="status">
    {left !== null && <span>{last ? t('mapResultsIn', { count: left }) : t('mapNextIn', { count: left })}</span>}
    {state.arcade?.leader && !last && <button type="button" className="amr-next" disabled={busy} onClick={() => act('next')}><Icon name="skip-forward" />{t('mapNext')}</button>}
  </div>;
}
