import { useEffect, useRef, useState } from 'react';
import './geo.css';
import { MinigameValueSchema, compassWord, geoAlong, geoBearing, geoCreditLine, geoDistanceKm, type GeoPoint, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { AnswerStatus } from '../../room/answer-status.js';
import { Icon } from '../../presentation/icons.js';
import type { Result } from '../shared/countdown.js';
import { GameMap, type MapApi, type MapDetail } from '../../maps/game-map.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { clueLine, geoPlaceLine, geoQuestion, playerPin, streetOf } from './people.js';
import { Compass, Street, useStreetFallback } from './street-view.js';
import { countryAt } from './place-lookup.js';
import { ENDING_MS, useRemaining } from '../../room/stage-timer.js';
import { fogLift, geoMapView, mapHelp, mapNames } from './map-view.js';
import type { MinigameLive } from '../shared/minigame-stage.js';
import { NumberSheet, startCount } from './number-step.js';
import { countQuestion } from './count.js';
import { useNumberStep } from './number-moment.js';
import { COMPASS_KEYS } from './compass.js';
import { questionSize, useWorldZoom, WORLD_AT } from './play-frame.js';
import { useClueRoom } from './clue-room.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
/** How long Which way?'s arrow is before it is moved: the same for every pair of cities. */
const FIRST_ARROW_KM = 900;

/**
 * The phone while guessing (boards GG “Phone · …”, GEO “Phone · drop a pin / pin placed / locked in”): the clue on
 * top, the map under it (spin or drag, pinch or + / −, the globe button flies back out), a tap drops the pin and
 * dragging fine-tunes it, the country under the pin bottom left, then Lock in. Until time is up, Move my pin unlocks it.
 * A dropped pin is sent at once, marked open (page 48): it counts when time is up, locked in or not. In the last five
 * seconds without a pin the phone says so (board WD “Five seconds left”).
 */
export function GeoPhone({ state, stage, offset = 0, disabled, canPlay, onResult, live }: { state: RoomSnapshot; stage: Stage; offset?: number; disabled: boolean; canPlay: boolean; onResult: (result: Result & { pin: GeoPoint }) => void; live?: MinigameLive | undefined }) {
  const g = useTexts('where-in-the-world');
  const settings = stage.minigame!.settings as Partial<MinigameSettings<'where-in-the-world'>>;
  const own = state.view.ownSubmission ? MinigameValueSchema.safeParse(state.view.ownSubmission.value).data : undefined;
  const sent = own?.pin;
  // Which way? (page 44, board 06): the pin is the arrow's tip, drawn from city A; the rings around A help judge it.
  const start = settings.play === 'compass' ? settings.start : undefined;
  // Where & how many (board 31): after the pin, the number. The pin stays open until the number is locked in too.
  const countView = settings.count && stage.minigame?.geoCount && !stage.minigame.geoCount.missing ? stage.minigame.geoCount : null;
  const numberNow = useNumberStep(stage, offset); const noClock = !stage.deadlineAt && stage.pausedRemainingMs == null;
  const [numberStep, setNumberStep] = useState(numberNow && Boolean(own?.pin));
  const [number, setNumber] = useState<number | null>(own?.geo?.number ?? null);
  const [pin, setPin] = useState<GeoPoint | null>(sent ?? null);
  // Halfway through the time the number is asked, on every phone and the shared screen at once; a pin that comes later goes on by itself.
  useEffect(() => { if (numberNow && !noClock && pin) setNumberStep(true); }, [numberNow, noClock]); // eslint-disable-line react-hooks/exhaustive-deps
  // Locked in when the server has this phone's pin without the open mark, until Move my pin opens it again.
  const [moving, setMoving] = useState(false);
  // Lock in pressed on this phone: locked at once, also while the connection is gone and the pin waits here (board 12).
  const [lockedHere, setLockedHere] = useState<string | null>(null);
  const locked = (Boolean(sent) && own?.open !== true && !moving) || lockedHere !== null;
  const asking = Boolean(countView) && numberStep && !locked;
  const offline = live?.connected === false;
  const [view, setView] = useState<'globe' | 'flat'>(settings.view ?? 'globe');
  // What players see (page 44, boards 26–29). Fog of war: every tap clears around it (and drops the pin there); the
  // clears are kept for this round on this phone, so a reload does not bring the fog back.
  // Which way?'s hard mode (No map, only a compass): the blind map, only the grid, north and the rings around city A.
  const look = geoMapView(settings.play === 'compass' && settings.rules?.compassOnly ? { ...settings.map, see: 'blind' } : settings.map);
  const fogKey = `geo-fog:${stage.id}`;
  const [clears, setClears] = useState<GeoPoint[]>(() => { try { return JSON.parse(sessionStorage.getItem(fogKey) ?? '[]') as GeoPoint[]; } catch { return []; } });
  useEffect(() => { if (look.see === 'fog') try { sessionStorage.setItem(fogKey, JSON.stringify(clears)); } catch { /* private mode: the fog only lasts this page */ } }, [clears, fogKey, look.see]);
  const taps = look.see === 'fog' ? { taps: clears.length } : {};
  const [zoom, setZoom] = useState(0); const [box, world] = useWorldZoom();
  const [country, setCountry] = useState<string | null>(null);
  const api = useRef<MapApi | null>(null);
  const language = asGameLanguage(useLanguage()) ?? 'en';
  // The detail did not come (or this phone has the simple map): say so once, the pin works the same (board WD “The map is slow”).
  const [detail, setDetail] = useState<MapDetail>('idle');
  const m = useTexts('maps');
  const startName = start ? start.names?.[language] ?? start.name : '';
  const clue = stage.minigame?.geoClue; const targetName = clue ? clue.names?.[language] ?? clue.name : '';
  const names = mapNames(settings.map, stage.minigame);
  // The country under the pin, only when the maker wants it (owner, 25 Dec 2026): not when a country is asked by its name, nor on a map that leaves the countries out.
  const naming = settings.showCountry === true && look.see !== 'coast' && look.see !== 'blind' && !(clue && names === false && look.names);
  const me = playerPin(state, state.selfPlayerId);
  // Joining halfway (page 48, board 03): with too little time left, this place is watched and the next one played.
  const join = stage.minigame?.geoJoin;
  const open = canPlay && stage.status === 'ACTIVE' && !disabled && join !== 'wait';
  // A team round (board 08): the teammates' pins with their names, and the spots they point at for three seconds.
  const team = state.view.stage?.teams && !state.view.stage.teams.forming ? state.view.stage.teams.teams.find(entry => entry.memberIds.includes(state.selfPlayerId ?? '')) : undefined;
  const mates = (stage.minigame?.geoTeam ?? []).map(mate => ({ ...mate, person: playerPin(state, mate.playerId) }));
  const now = Date.now();
  const pointing = team ? (live?.points ?? []).filter(point => point.stageRunId === stage.id && point.until > now) : [];
  const pointer = pointing.length ? playerPin(state, pointing[pointing.length - 1]!.playerId) : null;
  const point = (at: GeoPoint) => { if (!team || !open || locked) return; live?.sendPoint?.(stage.id, at); setOwnPoint({ at, until: Date.now() + 3000 }); };
  const [ownPoint, setOwnPoint] = useState<{ at: GeoPoint; until: number } | null>(null);
  useEffect(() => { if (!ownPoint) return; const timer = setTimeout(() => setOwnPoint(null), Math.max(0, ownPoint.until - Date.now())); return () => clearTimeout(timer); }, [ownPoint]);
  // The rings fade by themselves (use-room drops them after three seconds); this redraws when one is due to go.
  const [, setTick] = useState(0);
  useEffect(() => { if (!pointing.length) return; const timer = setTimeout(() => setTick(tick => tick + 1), Math.max(50, Math.min(...pointing.map(item => item.until)) - Date.now())); return () => clearTimeout(timer); }, [pointing.map(item => item.until).join()]);

  useEffect(() => { if (sent && own?.open !== true) { setPin(sent); setMoving(false); setLockedHere(null); } }, [sent?.lat, sent?.lon, own?.open]);
  // A dropped or moved pin goes to the server a moment after it settles, open (not locked in); it counts at time up.
  const drop = (at: GeoPoint) => { setPin(at); };
  useEffect(() => {
    if (!pin || locked || !open || (sent && own?.open && sent.lat === pin.lat && sent.lon === pin.lon)) return;
    const timer = setTimeout(() => onResult({ value: 0, pin, open: true, ...taps }), 450);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin?.lat, pin?.lon, locked, open]);
  const remaining = useRemaining(stage, offset);
  const lastSeconds = !pin && open && remaining !== null && remaining > 0 && remaining <= ENDING_MS;
  // The country under the pin (a setting, on by default), from our own server; the sea when there is none.
  useEffect(() => {
    if (!pin || !naming) { setCountry(null); return; }
    let current = true; const timer = setTimeout(() => void countryAt(pin, language).then(name => { if (current) setCountry(name); }), 180);
    return () => { current = false; clearTimeout(timer); };
  }, [pin?.lat, pin?.lon, naming, language]);

  const zoomedOut = zoom < 3.2;
  // Which way?: an arrow is there from the start, in the server's direction (never near the right one). It is no answer until it is moved.
  const arrow = start && stage.minigame?.geoArrow !== undefined ? geoAlong(start.at, stage.minigame.geoArrow, FIRST_ARROW_KM) : null;
  const tip = pin ?? (open && !locked ? arrow : null);
  const hint = locked || asking ? null : team ? g('holdToPoint') : look.see === 'fog' ? g('hintFog') : look.see === 'blind' ? g('hintBlind') : pin ? g('hintFine') : view === 'flat' ? g('hintDrag') : zoomedOut ? g('hintSpin') : g('hintTap');
  const mode = look.see === 'full' ? null : { coast: { icon: 'waves', text: g('seeCoast') }, fog: { icon: 'cloud', text: g('seeFog') }, blind: { icon: 'eye-off', text: g('seeBlind') } }[look.see];
  const fog = look.see === 'fog' ? { clears, km: look.fogKm, lift: look.fogLifts ? fogLift(stage.minigame?.startsAt, stage.deadlineAt, remaining) : 0, onGlobe: look.fogLines } : null;
  const help = mapHelp(look, { scale: true, compassOnly: settings.play === 'compass' && settings.rules?.compassOnly });
  const waiting = Math.max(0, stage.eligibleCount - stage.submittedCount);
  const teamLine = team ? g('teamPins', { team: team.name, count: mates.length + (pin ? 1 : 0), total: team.memberIds.length }) : undefined;
  const joinName = state.players.find(player => player.id === state.selfPlayerId)?.displayName ?? '';
  const placeOf = stage.minigame?.geoPlace && stage.minigame.geoPlace.count > 1 ? { n: stage.minigame.geoPlace.index + 1, count: stage.minigame.geoPlace.count } : null;
  // Coastlines only and blind never name the country under the pin: that is what they leave out (page 44, boards 27, 29).
  const place = !naming ? null : country ?? g('sea');
  const area = stage.minigame?.geoArea && stage.minigame.geoArea.kind !== 'spot' ? stage.minigame.geoArea.outline : null;
  // Street view (page 45): Look around and Map; a street that does not load becomes its still photo (page 48, board 11).
  const found = streetOf(stage);
  const fallback = useStreetFallback(stage.id, live?.sendStreetFail);
  const [tab, setTab] = useState<'look' | 'map'>('look');
  const [bearing, setBearing] = useState(0);
  const still = stage.media?.kind === 'image' ? stage.media : null;
  const looking = found.street && !fallback.still && tab === 'look' && !locked;
  const walk = settings.street?.walk !== false;

  return <div ref={box} className={`geo-phone geo-play${found.street ? ' has-street' : ''}`}>
    {world !== null && <GameMap view={view} label={g('mapLabel')} pinSize={[56, 56]} area={area} see={look.see} names={names} fog={fog} help={help}
      initial={start ? { center: start.at, zoom: 3 } : { center: WORLD_AT, zoom: world }} interactive={!locked}
      {...(start ? { flag: { at: start.at, scale: 0.7 }, rings: { center: start.at, opacity: 0.55, km: [500, 1000, 2000], color: '#ffffff' },
        tags: [{ id: 'start', at: start.at, text: startName, opacity: 1 }],
        paths: tip ? [{ id: 'arrow', from: start.at, to: tip, color: '#F5A524', progress: 1, opacity: pin ? 1 : 0.6, arrow: true, width: 6 }] : [] } : {})}
      pins={[...mates.map(mate => ({ id: mate.playerId, at: mate.pin, color: mate.person.color, label: mate.person.label, look: mate.person.look, name: mate.person.name, scale: 0.8 })),
        ...pointing.map(item => ({ id: `point:${item.playerId}`, at: item.at, color: playerPin(state, item.playerId).color, label: '', ring: true })),
        ...(ownPoint ? [{ id: 'point:own', at: ownPoint.at, color: me.color, label: '', ring: true }] : []),
        ...(tip ? [{ id: 'own', at: tip, color: me.color, label: me.label, look: me.look, own: !locked }] : [])]} dragPin={open && !locked && !asking ? 'own' : null}
      onTap={at => { if (!open || locked || asking) return; if (look.see === 'fog') setClears(current => [...current, at].slice(-999)); drop(at); }} onPinMove={at => drop(at)}
      {...(team && open && !locked ? { onHold: point } : {})}
      onReady={ready => { api.current = ready; ready.onZoom(setZoom); }} onDetail={setDetail}>
      <GeoClue stage={stage} state={state} street={found.street ? (fallback.still ? 'still' : 'look') : null} question={start ? g('playCompassQ', { to: targetName, from: startName }) : asking && countView && settings.count ? countQuestion(settings.count, countView.question, targetName, language) : undefined}
        how={start && !locked ? g('playCompassLine', { from: startName }) : undefined} playing>{lastSeconds ? g('noPinYet') : offline && lockedHere ? g('lockedOnPhone') : asking ? g('numStepLine') : teamLine}</GeoClue>
      {found.street && fallback.still && <div className="geo-street-fallback">
        <p className="geo-notice geo-notice-warn" role="status"><Icon name="image" /><span className="geo-notice-text"><strong>{g('streetStillTitle')}</strong><span>{g('streetStillText')}</span></span>
          <button type="button" className="geo-retry" onClick={fallback.retry}>{g('streetRetry')}</button></p>
        {still && <img className="geo-street-still" src={still.url} alt="" />}
      </div>}
      {looking && found.street && <div className="geo-street-layer">
        <Street key={fallback.attempt} street={found.street} token={found.token} stageRunId={stage.id} walk={walk} interactive onFail={fallback.fail} onBearing={setBearing} />
        <Compass bearing={bearing} />
        {found.credit && <p className="geo-credit">{geoCreditLine(found.credit)}</p>}
        <p className="geo-street-hint"><Icon name="move" /><span aria-hidden="true">{g('streetLook')}</span><span className="visually-hidden">{g(found.street.kind === 'google' ? 'streetHintTurn' : walk ? 'streetHintWalk' : 'streetHint')}</span></p>
      </div>}
      {found.street && !fallback.still && tab === 'map' && !locked && !asking && <button type="button" className={`geo-street-thumb${still ? '' : ' is-words'}`} aria-label={g('streetBack')} onClick={() => setTab('look')}>{still ? <img src={still.url} alt="" /> : <><Icon name="eye" />{g('streetLook')}</>}</button>}
      {stage.minigame?.geoOwn ? <p className="geo-notice geo-notice-ok" role="status"><Icon name="camera" /><span className="geo-notice-text"><strong>{g('photoOwnTitle')}</strong><span>{g('photoOwnText')}</span></span></p>
        : join && !pin && !lastSeconds ? <p className={`geo-notice${join === 'in' ? ' geo-notice-ok' : ''}`} role="status"><Icon name={join === 'in' ? 'check' : 'clock'} /><span className="geo-notice-text">
        <strong>{g('joinedTitle', { name: joinName })}</strong><span>{join === 'in' ? placeOf ? g('joinedPlay', placeOf) : g('joinedPlayOne') : placeOf && placeOf.n < placeOf.count ? g('joinedWait') : g('joinedWaitLast')}</span></span></p>
        : lastSeconds ? <p className="geo-notice geo-notice-urgent" role="alert"><Icon name="clock" /><span className="geo-notice-text"><strong>{g('secondsLeft', { count: Math.ceil(remaining! / 1000) })}</strong><span>{g('roughGuess')}</span></span></p>
        : (detail === 'slow' || detail === 'none') && !locked ? <p className="geo-notice" role="status"><Icon name="map" /><span className="geo-notice-text"><strong>{m('simpleTitle')}</strong><span>{m('simpleText')}</span></span></p>
        : hint && <p className="visually-hidden" role="status">{hint}</p>}
      {mode && !locked && !looking && <p className={`geo-mode${look.canSwitch ? '' : ' is-alone'}${look.see === 'coast' ? '' : ' is-first'}`}><Icon name={mode.icon as 'cloud'} />{mode.text}</p>}
      {look.see === 'blind' && !locked && <span className="geo-compass" role="img" aria-label={g('north')}><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 5l6 15h-12z" fill="#ef4444" /><path d="M20 35l-6-15h12z" fill="#f4f4f5" /></svg><b>N</b></span>}
      {!locked && !asking && !looking && look.canSwitch && <div className="geo-switch" role="group" aria-label={g('globe')}>
        <button type="button" className="geo-switch-option" aria-pressed={view === 'globe'} aria-label={g('globe')} title={g('globe')} onClick={() => setView('globe')}><Icon name="globe" /></button>
        <button type="button" className="geo-switch-option" aria-pressed={view === 'flat'} aria-label={g('flat')} title={g('flat')} onClick={() => setView('flat')}><Icon name="map" /></button>
      </div>}
      {!locked && !asking && !looking && <div className="geo-zoom">
        <button type="button" aria-label={g('zoomIn')} title={g('zoomIn')} onClick={() => api.current?.zoomBy(1.1)}><Icon name="plus" /></button>
        <button type="button" aria-label={g('zoomOut')} title={g('zoomOut')} onClick={() => api.current?.zoomBy(-1.1)}><Icon name="minus" /></button>
        <button type="button" aria-label={g('home')} title={g('home')} onClick={() => { const map = api.current; map?.flyTo({ center: map.camera().center, zoom: world }, 900); }}><Icon name="house" /></button>
      </div>}
      {pin && start && !locked && !asking && <p className="geo-readout" role="status"><b>{g('km', { km: Math.round(geoDistanceKm(start.at, pin)).toLocaleString('en-US') })}</b><span><Icon name="arrow-right" turn={geoBearing(start.at, pin) - 90} />{g(COMPASS_KEYS[compassWord(geoBearing(start.at, pin))])}</span></p>}
      {pin && place && !start && !locked && !asking && <p className="geo-country"><Icon name="map-pin" />{place}</p>}
      {pointer && !locked && <p className="geo-pointing" role="status"><i style={{ background: pointer.color }} aria-hidden="true" />{g('pointsHere', { name: pointer.name })}</p>}
      <div className="geo-action">
        {looking ? <button type="button" className="geo-lock" onClick={() => setTab('map')}>{g('streetToMap')}</button>
        : locked && offline && lockedHere ? <div className="geo-sheet geo-offline" role="status">
          <div className="geo-nopin-top"><span className="geo-offline-icon" aria-hidden="true"><Icon name="wifi-off" /></span>
            <span className="geo-sheet-text"><strong>{g('offlineTitle')}</strong><span>{g('offlineText')}</span></span></div>
          <p className="geo-result-note">{g('offlineNote', { time: clockAt(lockedHere, stage) })}</p>
        </div>
        // Locked in (step 10.9): Move my pin over page 53's answer row, who has locked in and how many.
        : locked ? <div className="geo-locked">
          {stage.status === 'ACTIVE' && <button type="button" className="geo-secondary" disabled={!open} onClick={() => { setMoving(true); setLockedHere(null); setNumberStep(false); if (pin) onResult({ value: 0, pin, open: true, ...taps }); }}><Icon name="move" />{g('movePin')}</button>}
          <AnswerStatus stage={stage} players={state.players} state={stage.status === 'CLOSED' ? 'locked' : 'in'} title={g('lockedIn')}
            sub={g(waiting ? 'waitingMore' : 'waitingNone', { place: place ?? '', count: waiting }).replace(/^ · /, '')} />
        </div>
          : asking && countView && settings.count ? <div className="geo-number-sheet">
            <NumberSheet count={settings.count} view={countView} language={language} question={countQuestion(settings.count, countView.question, targetName, language)}
              value={number ?? startCount(settings.count, countView)} onChange={setNumber} disabled={!open} />
            <button type="button" className="geo-lock" disabled={!pin || !open} onClick={() => {
              if (!pin) return; const lockedAt = new Date(Date.now() + offset).toISOString(); const guess = number ?? startCount(settings.count!, countView);
              setNumber(guess); onResult({ value: 0, pin, lockedAt, geo: { number: guess }, ...taps }); setMoving(false); setLockedHere(lockedAt); setNumberStep(false); }}>
              {g('lockIn')}</button></div>
          : countView && pin && !numberNow && !noClock ? <p className="geo-lock geo-lock-quiet" role="status">{g('numSoon')}</p>
          : <button type="button" className="geo-lock" disabled={!pin || !open} onClick={() => {
            if (!pin) return;
            if (countView) { setNumberStep(true); return; }
            // The moment of Lock in goes with the pin: should it reach the server after time is up (no connection), it still counts.
            const lockedAt = new Date(Date.now() + offset).toISOString();
            onResult({ value: 0, pin, lockedAt, ...taps }); setMoving(false); setLockedHere(lockedAt); }}>
            {pin ? (countView ? g('numNext') : g('lockIn')) : start ? g('aimFirst') : g('tapFirst')}</button>}
      </div>
    </GameMap>}
  </div>;
}

/** The clue on top: the round's picture (tap to see it big), its question, and the line under it. */
export function GeoClue({ stage, state, street = null, question, how, playing = false, children }: { stage: Stage; state?: RoomSnapshot; street?: 'look' | 'still' | null; question?: string | undefined; /** How it is done: only for screen readers. */ how?: string | undefined; /** Big on the map (page 68), its explanations only for screen readers; else a card. */ playing?: boolean; children?: React.ReactNode }) {
  const g = useTexts('where-in-the-world'); const [big, setBig] = useState(false); const language = useLanguage(); const place = geoPlaceLine(stage); const room = useClueRoom();
  // Street view: the street is the clue (its still shows under the clue when it did not load), so no picture button.
  const picture = stage.media?.kind === 'image' && !street ? stage.media : null;
  const about = street === 'look' ? g('streetLine') : street === 'still' ? g('streetStillLine') : clueLine(stage);
  const line = children ?? (playing ? null : about); const quiet = playing ? how ?? about : null; const asked = question ?? (street ? g('streetWhere') : geoQuestion(stage, language, state));
  return <>
    <div ref={room} className="geo-clue">
      {picture && <button type="button" className="geo-clue-picture" aria-label={g('seePicture')} onClick={() => setBig(true)}><img src={picture.url} alt="" /></button>}
      <span className="geo-clue-text"><strong style={playing ? questionSize(asked) : undefined}>{asked}</strong>{playing ? [place, line].map((text, at) => text && <span key={at} className="geo-clue-line" style={typeof text === 'string' ? { '--chars': text.length } as React.CSSProperties : undefined}>{text}</span>) : (line || place) && <span>{[place, line].filter(Boolean).join(' · ')}</span>}{quiet && <span className="visually-hidden">{quiet}</span>}</span>
    </div>
    {big && picture && <button type="button" className="geo-picture-big" aria-label={g('closePicture')} onClick={() => setBig(false)}><img src={picture.url} alt={picture.alt ?? ''} /></button>}
  </>;
}

/** The round's clock at a moment, as the phone showed it (“0:12” left): when Lock in was pressed. */
function clockAt(iso: string, stage: Stage): string {
  const deadline = stage.deadlineAt ? Date.parse(stage.deadlineAt) : null;
  const left = deadline === null ? 0 : Math.max(0, Math.ceil((deadline - Date.parse(iso)) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
