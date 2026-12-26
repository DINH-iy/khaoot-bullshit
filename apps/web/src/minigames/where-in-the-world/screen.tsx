import { useState } from 'react';
import { geoCreditLine, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { GameMap, WORLD_ZOOM } from '../../maps/game-map.js';
import { useRemaining } from '../../room/stage-timer.js';
import { fogLift, geoMapView, mapHelp, mapNames } from './map-view.js';
import { useTexts } from '../../i18n/texts.js';
import { Avatar } from '../../players/avatar.js';
import { clueLine, geoPlaceLine, geoQuestion, streetOf } from './people.js';
import { Compass, Street, useStreetFallback } from './street-view.js';
import type { MinigameLive } from '../shared/minigame-stage.js';
import { useLanguage } from '../../i18n/language.js';
import './geo.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * The shared screen while guessing (board GEO “Shared screen · 1 the clue”): the clue (its picture big), and who has
 * locked in, as a count, a bar and faces. Never the pins: nobody copies.
 */
export function GeoScreenGuessing({ state, stage, offset, live }: { state: RoomSnapshot; stage: Stage; offset: number; live?: MinigameLive }) {
  const g = useTexts('where-in-the-world'); const language = useLanguage();
  const found = streetOf(stage); const fallback = useStreetFallback(stage.id); const [bearing, setBearing] = useState(0);
  const picture = stage.media?.kind === 'image' ? stage.media : null;
  const answered = new Set(stage.answeredIds ?? []);
  const count = stage.answeredIds ? answered.size : stage.submittedCount; const total = stage.eligibleCount || state.players.length;
  const faces = [...state.players].sort((a, b) => Number(answered.has(b.id)) - Number(answered.has(a.id))).slice(0, 12);
  const line = clueLine(stage);
  // “Shared screen while guessing: the same map” (page 43): the map as the phones see it, without anyone's pins; the
  // fog has no clears (those are each phone's own) but lifts by itself when it does there.
  const settings = stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>> | undefined;
  const look = geoMapView(settings?.map);
  const remaining = useRemaining(stage, offset);
  const withMap = look.screen === 'map';
  // Street view (page 45, boards 01 and 02): the street fills the screen. With Only the host looking around, the host's
  // own preview is the one that moves and the shared screens follow it; otherwise the screen stays where it starts.
  if (found.street && !fallback.still) {
    const hostLooks = settings?.street?.who === 'host';
    const drives = hostLooks && state.role === 'host'; const follows = hostLooks && state.role !== 'host';
    const followed = follows && live?.look?.stageRunId === stage.id ? live.look : null;
    return <div className="geo-screen-street">
      <Street key={fallback.attempt} street={found.street} token={found.token} stageRunId={stage.id} walk={settings?.street?.walk !== false && drives} interactive={drives} look={followed}
        onLook={drives ? next => live?.sendLook?.({ ...next, stageRunId: stage.id }) : undefined} onFail={fallback.fail} onBearing={setBearing} />
      <Compass bearing={bearing} />
      {geoPlaceLine(stage) && <p className="geo-screen-place">{geoPlaceLine(stage)}</p>}
      <p className="geo-street-status" role="status">{hostLooks ? g('streetHostLooks') : g('streetEveryone', { count, total })}</p>
      {found.credit && <p className="geo-credit">{geoCreditLine(found.credit)}</p>}
    </div>;
  }
  return <div className={`geo-screen-clue${picture || withMap ? ' has-picture' : ''}${withMap ? ' has-map' : ''}`}>
    {withMap ? <div className="geo-screen-map">
      <GameMap view={settings?.view ?? 'globe'} label={g('mapLabel')} interactive={false} see={look.see} names={mapNames(settings?.map, stage.minigame)}
        fog={look.see === 'fog' ? { clears: [], km: look.fogKm, lift: look.fogLifts ? fogLift(stage.minigame?.startsAt, stage.deadlineAt, remaining) : 0, onGlobe: look.fogLines } : null} help={mapHelp(look, { scale: false })}
        initial={{ center: { lat: 22, lon: 10 }, zoom: WORLD_ZOOM.screen }} />
    </div> : picture && <img className="geo-screen-picture" src={picture.url} alt={picture.alt ?? ''} />}
    {picture && found.credit && <p className="geo-credit">{geoCreditLine(found.credit)}</p>}
    <div className="geo-screen-side">
      {withMap && picture && <img className="geo-screen-thumb" src={picture.url} alt={picture.alt ?? ''} />}
      {geoPlaceLine(stage) && <p className="geo-screen-place">{geoPlaceLine(stage)}</p>}
      <p className="geo-screen-title">{geoQuestion(stage, language, state)}</p>
      <p className="geo-screen-how">{line && line !== g('cluePicture') ? `${line}. ` : ''}{g('screenHow')}</p>
      <div className="geo-screen-locked" role="status">
        <p className="geo-screen-locked-line"><strong>{g('lockedCount', { count, total })}</strong><span>{g('pinsHidden')}</span></p>
        <span className="geo-screen-bar" aria-hidden="true"><span style={{ width: `${total ? Math.round(count / total * 100) : 0}%` }} /></span>
        <span className="geo-screen-faces" aria-hidden="true">{faces.map(player => <span key={player.id} className={answered.has(player.id) ? 'is-in' : undefined}><Avatar look={player.look} size={30} /></span>)}</span>
      </div>
    </div>
  </div>;
}
