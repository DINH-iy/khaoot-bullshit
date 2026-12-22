import { useEffect, useRef, useState } from 'react';
import './geo.css';
import { MinigameValueSchema, type GeoPoint, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import type { Result } from '../shared/countdown.js';
import { GameMap, WORLD_ZOOM, type MapApi, type MapDetail } from '../../maps/game-map.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { clueLine, playerPin } from './people.js';
import { countryAt } from './place-lookup.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * The phone while guessing (boards GG “Phone · …”, GEO “Phone · drop a pin / pin placed / locked in”): the clue on
 * top, the map under it (spin or drag, pinch or + / −, the globe button flies back out), a tap drops the pin and
 * dragging fine-tunes it, the country under the pin bottom left, then Lock in. Until time is up, Move my pin unlocks it.
 */
export function GeoPhone({ state, stage, disabled, canPlay, onResult }: { state: RoomSnapshot; stage: Stage; disabled: boolean; canPlay: boolean; onResult: (result: Result & { pin: GeoPoint }) => void }) {
  const g = useTexts('where-in-the-world');
  const settings = stage.minigame!.settings as Partial<MinigameSettings<'where-in-the-world'>>;
  const sent = state.view.ownSubmission ? MinigameValueSchema.safeParse(state.view.ownSubmission.value).data?.pin : undefined;
  const [pin, setPin] = useState<GeoPoint | null>(sent ?? null);
  // Locked in when the server has this phone's pin, until Move my pin unlocks it again (the sent pin counts meanwhile).
  const [moving, setMoving] = useState(false);
  const locked = Boolean(sent) && !moving;
  const [view, setView] = useState<'globe' | 'flat'>(settings.view ?? 'globe');
  const [zoom, setZoom] = useState<number>(WORLD_ZOOM.phone);
  const [country, setCountry] = useState<string | null>(null);
  const api = useRef<MapApi | null>(null);
  const language = asGameLanguage(useLanguage()) ?? 'en';
  // The detail did not come (or this phone has the simple map): say so once, the pin works the same (board WD “The map is slow”).
  const [detail, setDetail] = useState<MapDetail>('idle');
  const m = useTexts('maps');
  const me = playerPin(state, state.selfPlayerId);
  const open = canPlay && stage.status === 'ACTIVE' && !disabled;

  useEffect(() => { if (sent) { setPin(sent); setMoving(false); } }, [sent?.lat, sent?.lon]);
  // The country under the pin (a setting, on by default), from our own server; the sea when there is none.
  useEffect(() => {
    if (!pin || settings.showCountry === false) { setCountry(null); return; }
    let current = true; const timer = setTimeout(() => void countryAt(pin, language).then(name => { if (current) setCountry(name); }), 180);
    return () => { current = false; clearTimeout(timer); };
  }, [pin?.lat, pin?.lon, settings.showCountry, language]);

  const zoomedOut = zoom < 3.2;
  const hint = locked ? null : pin ? g('hintFine') : view === 'flat' ? g('hintDrag') : zoomedOut ? g('hintSpin') : g('hintTap');
  const waiting = Math.max(0, stage.eligibleCount - stage.submittedCount);
  const place = settings.showCountry === false ? null : country ?? g('sea');
  const area = stage.minigame?.geoArea && stage.minigame.geoArea.kind !== 'spot' ? stage.minigame.geoArea.outline : null;

  return <div className="geo-phone">
    <GameMap view={view} label={g('mapLabel')} pinSize={[44, 44]} area={area}
      initial={{ center: { lat: 22, lon: 10 }, zoom: WORLD_ZOOM.phone }} interactive={!locked}
      pins={pin ? [{ id: 'own', at: pin, color: me.color, label: me.label, own: !locked }] : []} dragPin={open && !locked ? 'own' : null}
      onTap={at => { if (open && !locked) setPin(at); }} onPinMove={at => setPin(at)}
      onReady={ready => { api.current = ready; ready.onZoom(setZoom); }} onDetail={setDetail}>
      <GeoClue stage={stage} />
      {(detail === 'slow' || detail === 'none') && !locked ? <p className="geo-notice" role="status"><Icon name="map" /><span className="geo-notice-text"><strong>{m('simpleTitle')}</strong><span>{m('simpleText')}</span></span></p>
        : hint && <p className="geo-hint" role="status"><Icon name="hand" />{hint}</p>}
      {!locked && <div className="geo-switch" role="group" aria-label={g('globe')}>
        <button type="button" className="geo-switch-option" aria-pressed={view === 'globe'} aria-label={g('globe')} title={g('globe')} onClick={() => setView('globe')}><Icon name="globe" /></button>
        <button type="button" className="geo-switch-option" aria-pressed={view === 'flat'} aria-label={g('flat')} title={g('flat')} onClick={() => setView('flat')}><Icon name="map" /></button>
      </div>}
      {!locked && <div className="geo-zoom">
        <button type="button" aria-label={g('zoomIn')} title={g('zoomIn')} onClick={() => api.current?.zoomBy(1.1)}><Icon name="plus" /></button>
        <button type="button" aria-label={g('zoomOut')} title={g('zoomOut')} onClick={() => api.current?.zoomBy(-1.1)}><Icon name="minus" /></button>
        <button type="button" aria-label={g('home')} title={g('home')} onClick={() => api.current?.home()}><Icon name="house" /></button>
      </div>}
      {pin && place && !locked && <p className="geo-country"><Icon name="map-pin" />{place}</p>}
      <div className="geo-action">
        {locked ? <div className="geo-sheet" role="status">
          <div className="geo-sheet-line"><span className="geo-sheet-check" aria-hidden="true"><Icon name="check" /></span>
            <span className="geo-sheet-text"><strong>{g('lockedIn')}</strong><span>{g(waiting ? 'waitingMore' : 'waitingNone', { place: place ?? '', count: waiting }).replace(/^ · /, '')}</span></span></div>
          {stage.status === 'ACTIVE' && <button type="button" className="geo-secondary" disabled={!open} onClick={() => setMoving(true)}><Icon name="move" />{g('movePin')}</button>}
        </div>
          : <button type="button" className="geo-lock" disabled={!pin || !open} onClick={() => { if (pin) { onResult({ value: 0, pin }); setMoving(false); } }}>
            <Icon name={pin ? 'lock' : 'map-pin'} />{pin ? g('lockIn') : g('dropFirst')}</button>}
      </div>
    </GameMap>
  </div>;
}

/** The clue on top: the round's picture (tap to see it big), its question, and the line under it. */
export function GeoClue({ stage, children }: { stage: Stage; children?: React.ReactNode }) {
  const g = useTexts('where-in-the-world'); const [big, setBig] = useState(false);
  const picture = stage.media?.kind === 'image' ? stage.media : null; const line = children ?? clueLine(stage);
  return <>
    <div className="geo-clue">
      {picture && <button type="button" className="geo-clue-picture" aria-label={g('seePicture')} onClick={() => setBig(true)}><img src={picture.url} alt="" /></button>}
      <span className="geo-clue-text"><strong>{stage.prompt}</strong>{line && <span>{line}</span>}</span>
    </div>
    {big && picture && <button type="button" className="geo-picture-big" aria-label={g('closePicture')} onClick={() => setBig(false)}><img src={picture.url} alt={picture.alt ?? ''} /></button>}
  </>;
}
