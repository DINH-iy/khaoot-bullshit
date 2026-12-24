import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import './geo.css';
import {
  COUNTRIES, countryAtPoint, geoNoBorders, geoRule, GEO_PROBES_MAX, MinigameValueSchema, type CountryShape, type GeoPlayValue, type GeoPoint, type HotWord, type MinigameSettings, type RoomSnapshot,
} from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { AnswerStatus } from '../../room/answer-status.js';
import { Icon, type IconName } from '../../presentation/icons.js';
import { GameMap, WORLD_ZOOM, type MapApi } from '../../maps/game-map.js';
import { kmPerPixel } from '../../maps/paint.js';
import { loadMapShapes } from '../../maps/load-shapes.js';
import type { MapMark, MapPin } from '../../maps/types.js';
import type { Result } from '../shared/countdown.js';
import type { MinigameLive } from '../shared/minigame-stage.js';
import { geoPlaceLine, playerPin } from './people.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (result: Result) => void;
interface PlayProps { state: RoomSnapshot; stage: Stage; offset: number; disabled: boolean; canPlay: boolean; onResult: Send; live?: MinigameLive | undefined }

/** Colours of the other map games (page 44): right green, wrong red, the asked country gold, the warm words. */
export const PLAY_COLORS = { right: '#4ADE80', wrong: '#F87171', gold: '#F5B93A' } as const;
export const HOT_COLORS: Record<HotWord, string> = { cold: '#60A5FA', colder: '#60A5FA', warm: '#FDBA74', warmer: '#FDBA74', hot: '#F87171' };
const HOT_KEYS: Record<HotWord, 'hotCold' | 'hotColder' | 'hotWarm' | 'hotWarmer' | 'hotHot'> = { cold: 'hotCold', colder: 'hotColder', warm: 'hotWarm', warmer: 'hotWarmer', hot: 'hotHot' };
export const hotKey = (word: HotWord) => HOT_KEYS[word];

/**
 * The phone in the other map games (page 44, boards 02, 04, 08, 10, 12): Whose flag? and Whose shape? (tap a country,
 * tap another to change), Neighbours (tap every country next door, a wrong tap costs time), Hot & cold (every tap says
 * warmer or colder, from the server) and Paint it (one finger paints, two move the map). Which way? and Where & how many
 * are the pin's phone (phone.tsx). Every answer goes to the server as it changes, marked open, so it counts at time up.
 */
export function GeoPlayPhone(props: PlayProps) {
  const play = (props.stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>>).play;
  if (play === 'neighbours') return <NeighboursPhone {...props} />;
  if (play === 'hot-cold') return <HotPhone {...props} />;
  if (play === 'paint') return <PaintPhone {...props} />;
  return <CountryPhone {...props} />;
}

/** What the server has of this phone's answer, and whether the round takes taps now. */
function usePlay({ state, stage, canPlay, disabled }: PlayProps) {
  const own = state.view.ownSubmission ? MinigameValueSchema.safeParse(state.view.ownSubmission.value).data : undefined;
  const join = stage.minigame?.geoJoin;
  return { own, geo: own?.geo as GeoPlayValue | undefined, sentOpen: own?.open === true, open: canPlay && stage.status === 'ACTIVE' && !disabled && join !== 'wait',
    settings: stage.minigame!.settings as Partial<MinigameSettings<'where-in-the-world'>>, me: playerPin(state, state.selfPlayerId) };
}

/** Our own country shapes (loaded once; borders only from our data, page 48). */
function useShapes(): CountryShape[] | null {
  const [shapes, setShapes] = useState<CountryShape[] | null>(null);
  useEffect(() => { let current = true; void loadMapShapes().then(loaded => { if (current) setShapes(loaded.hi.shapes); }).catch(() => undefined); return () => { current = false; }; }, []);
  return shapes;
}
const countryName = (code: string, language: string) => { const info = COUNTRIES.find(country => country.code === code); return info ? info.names[language as 'en'] ?? info.names.en : code; };
const answerable = (code: string) => COUNTRIES.find(country => country.code === code)?.answer === true;

/** The phone's frame: the map edge to edge, the clue on top (its picture, question and line), the action at the bottom. */
function PlayFrame({ stage, picture, question, line, hint, children, action, map }: { stage: Stage; picture: ReactNode; question: string; line?: string | null | undefined; hint?: string | null | undefined; children?: ReactNode; action: ReactNode; map: Omit<React.ComponentProps<typeof GameMap>, 'view' | 'label' | 'children'> }) {
  const g = useTexts('where-in-the-world'); const place = geoPlaceLine(stage);
  // No borders (an extra challenge): only the coastlines while playing.
  const settings = stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>> | undefined;
  return <div className="geo-phone">
    <GameMap view="globe" label={g('mapLabel')} pinSize={[34, 38]} initial={{ center: { lat: 22, lon: 10 }, zoom: WORLD_ZOOM.phone }} {...map}
      {...(geoNoBorders(settings?.play, settings?.map) ? { see: 'coast' as const } : {})}>
      <div className="geo-clue">
        {picture}
        <span className="geo-clue-text"><strong>{question}</strong>{(line || place) && <span>{[place, line].filter(Boolean).join(' · ')}</span>}</span>
      </div>
      {hint && <p className="geo-hint is-long" role="status"><Icon name="hand" />{hint}</p>}
      {children}
      <div className="geo-action">{action}</div>
    </GameMap>
  </div>;
}

/** The clue's picture: the flag (tap to see it big), the country's outline in white, or the game's icon. */
function ClueFlag({ src }: { src: string }) {
  const g = useTexts('where-in-the-world'); const [big, setBig] = useState(false);
  // The flag's address is the run's own (/api/geo/flags/<run>): it names no country; no alt text for the same reason.
  return <>
    <button type="button" className="geo-clue-picture geo-clue-flag" aria-label={g('seeFlag')} onClick={() => setBig(true)}><img src={src} alt="" /></button>
    {big && <button type="button" className="geo-picture-big" aria-label={g('closePicture')} onClick={() => setBig(false)}><img src={src} alt="" /></button>}
  </>;
}
const ClueShape = ({ path }: { path: string }) => <span className="geo-clue-picture geo-clue-shape" aria-hidden="true"><svg viewBox="0 0 1000 1000"><path d={path} /></svg></span>;
const ClueIcon = ({ icon }: { icon: IconName }) => <span className="geo-clue-picture geo-clue-icon" aria-hidden="true"><Icon name={icon} /></span>;

/** Locked in (step 10.9): a way back while the round runs, over page 53's answer row (who has locked in, the title and what is waited for read out). */
function LockedSheet({ state, stage, title, text, change, onChange }: { state: RoomSnapshot; stage: Stage; title: string; text: string; change?: string | undefined; onChange?: (() => void) | undefined }) {
  return <div className="geo-locked">
    {change && onChange && <button type="button" className="geo-secondary" onClick={onChange}><Icon name="pencil" />{change}</button>}
    <AnswerStatus stage={stage} players={state.players} state={stage.status === 'CLOSED' ? 'locked' : 'in'} title={title} sub={text} />
  </div>;
}
function useWaiting(stage: Stage) { const g = useTexts('where-in-the-world'); const waiting = Math.max(0, stage.eligibleCount - stage.submittedCount); return g(waiting ? 'waitingMore' : 'waitingNone', { place: '', count: waiting }).replace(/^ · /, ''); }

// ---------- Whose flag? / Whose shape? (boards 02, 04) ----------
function CountryPhone(props: PlayProps) {
  const { stage, onResult } = props; const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const { geo, sentOpen, open, settings, me, own } = usePlay(props);
  const shapes = useShapes();
  const [pick, setPick] = useState<string | null>(geo?.country ?? null);
  const [changing, setChanging] = useState(false);
  const locked = Boolean(own) && !sentOpen && !changing;
  useEffect(() => { if (own && !sentOpen) { setPick(geo?.country ?? null); setChanging(false); } }, [own?.open, geo?.country]);
  const waiting = useWaiting(stage);
  // No borders: the tapped country lights up but is not named (as with Coastlines in the pin game).
  const named = !geoNoBorders(settings.play, settings.map);
  const tap = (at: GeoPoint) => {
    if (!open || locked || !shapes) return;
    const code = countryAtPoint(shapes, at); if (!code || !answerable(code)) return;
    setPick(code); onResult({ value: 0, geo: { country: code }, open: true });
  };
  const outline = pick ? shapes?.find(shape => shape.code === pick)?.outline : undefined;
  const marks: MapMark[] = outline ? [{ id: 'pick', outline, color: me.color, fill: 0.45, line: 2.5 }] : [];
  const flag = stage.minigame?.geoFlag; const shape = stage.minigame?.geoShape;
  const picture = settings.play === 'shape' ? (shape ? <ClueShape path={shape} /> : <ClueIcon icon="shapes" />) : flag ? <ClueFlag src={flag} /> : <ClueIcon icon="flag" />;
  return <PlayFrame stage={stage} picture={picture} question={g(settings.play === 'shape' ? 'playShapeQ' : 'playFlagQ')} line={locked ? null : g('playCountryLine')}
    map={{ marks, interactive: !locked, onTap: tap }}
    action={locked ? <LockedSheet state={props.state} stage={stage} title={g('lockedIn')} text={[pick && named ? countryName(pick, language) : '', waiting].filter(Boolean).join(' · ')} change={stage.status === 'ACTIVE' && open ? g('playChange') : undefined}
      onChange={() => { setChanging(true); onResult({ value: 0, geo: { country: pick }, open: true }); }} />
      : <button type="button" className="geo-lock" disabled={!pick || !open} onClick={() => { if (!pick) return; onResult({ value: 0, geo: { country: pick }, lockedAt: new Date(Date.now() + props.offset).toISOString() }); setChanging(false); }}>
        <Icon name={pick ? 'lock' : 'pointer'} />{pick ? g('lockIn') : g('playTapCountry')}</button>}>
    {pick && !locked && named && <p className="geo-country"><i className="geo-country-swatch" style={{ background: me.color }} aria-hidden="true" />{countryName(pick, language)}</p>}
  </PlayFrame>;
}

// ---------- Neighbours (board 08) ----------
function NeighboursPhone(props: PlayProps) {
  const { stage, onResult, offset } = props; const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const { geo, own, sentOpen, open, settings } = usePlay(props); const waiting = useWaiting(stage);
  const shapes = useShapes();
  const target = stage.minigame?.geoCountry ?? null;
  const right = useMemo(() => new Set(COUNTRIES.find(country => country.code === target)?.neighbours ?? []), [target]);
  const [picks, setPicks] = useState<{ code: string; ms: number }[]>(geo?.picks ?? []);
  const done = Boolean(own) && !sentOpen;
  const wrongMs = geoRule(settings.rules, 'wrongMs');
  const found = picks.filter(pick => right.has(pick.code)).length; const wrong = picks.length - found;
  const startsAt = stage.minigame?.startsAt ? Date.parse(stage.minigame.startsAt) : null;
  const deadline = stage.deadlineAt ? Date.parse(stage.deadlineAt) : null;
  const send = (next: typeof picks, finish = false) => onResult({ value: 0, geo: { picks: next, ...(finish ? { done: true as const } : {}) }, ...(finish ? { lockedAt: new Date(Date.now() + offset).toISOString() } : { open: true }) });
  const tap = (at: GeoPoint) => {
    if (!open || done || !shapes || !target || startsAt === null) return;
    const code = countryAtPoint(shapes, at); if (!code || code === target || picks.some(pick => pick.code === code)) return;
    const now = Date.now() + offset;
    // Every wrong tap so far takes its seconds off the clock: past it, taps no longer count.
    if (deadline !== null && now + wrong * wrongMs > deadline) return;
    const next = [...picks, { code, ms: Math.max(picks.at(-1)?.ms ?? 0, Math.round(now - startsAt)) }];
    setPicks(next);
    const all = next.filter(pick => right.has(pick.code)).length === right.size;
    send(next, all);
  };
  const outline = (code: string) => shapes?.find(shape => shape.code === code)?.outline;
  const marks: MapMark[] = [
    ...(target && outline(target) ? [{ id: 'target', outline: outline(target)!, color: PLAY_COLORS.gold, fill: 0.4, line: 2.5 }] : []),
    ...picks.flatMap(pick => { const shape = outline(pick.code); return shape ? [{ id: pick.code, outline: shape, color: right.has(pick.code) ? PLAY_COLORS.right : PLAY_COLORS.wrong, fill: 0.45, line: 1.5 }] : []; }),
  ];
  const flag = stage.minigame?.geoFlag;
  const name = target ? countryName(target, language) : '';
  const line = wrongMs ? g('playNeighboursLine', { found, total: right.size, seconds: Math.round(wrongMs / 100) / 10 }) : g('playNeighboursLineFree', { found, total: right.size });
  return <PlayFrame stage={stage} picture={flag ? <ClueFlag src={flag} /> : <ClueIcon icon="flag" />} question={g('playNeighboursQ', { country: name })} line={line}
    map={{ marks, interactive: true, onTap: tap }}
    action={done ? <LockedSheet state={props.state} stage={stage} title={found === right.size ? g('playAllFound', { total: right.size }) : g('playDoneTitle', { found, total: right.size })} text={waiting} />
      : <button type="button" className="geo-lock geo-lock-quiet" disabled={!open} onClick={() => send(picks, true)}><Icon name="check" />{g('playDone')}</button>}>
    {picks.length > 0 && <ul className="geo-picks" aria-label={g('playPicks')}>
      {picks.slice(-6).map(pick => <li key={pick.code} className={right.has(pick.code) ? 'is-right' : 'is-wrong'}><Icon name={right.has(pick.code) ? 'check' : 'x'} />{countryName(pick.code, language)}</li>)}
    </ul>}
  </PlayFrame>;
}

// ---------- Hot & cold (board 10) ----------
interface HotTap { at: GeoPoint; word?: HotWord | undefined; km?: number | undefined }
function HotPhone(props: PlayProps) {
  const { stage, onResult, live, offset } = props; const g = useTexts('where-in-the-world');
  const { geo, own, sentOpen, open } = usePlay(props); const waiting = useWaiting(stage);
  // The words come from the server tap by tap; they are kept on this phone for the round, so a reload keeps the list.
  const key = `geo-hot:${stage.id}`;
  const [taps, setTaps] = useState<HotTap[]>(() => { try { const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as HotTap[] | null; if (saved) return saved; } catch { /* none saved */ } return (geo?.probes ?? []).map(at => ({ at })); });
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(taps)); } catch { /* private mode */ } }, [taps, key]);
  const [busy, setBusy] = useState(false); const [failed, setFailed] = useState(false);
  const found = taps.some(tap => tap.word === 'hot');
  const out = taps.length >= GEO_PROBES_MAX;
  const finished = found || out || (Boolean(own) && !sentOpen);
  const tap = async (at: GeoPoint) => {
    if (!open || finished || busy || !live?.sendProbe) return;
    setBusy(true); setFailed(false);
    const reply = await live.sendProbe(stage.id, at);
    setBusy(false);
    if (!reply) { setFailed(true); return; }
    const next = [...taps, { at, word: reply.word, km: reply.km }];
    setTaps(next);
    const hot = reply.word === 'hot';
    onResult({ value: 0, geo: { probes: next.map(item => item.at) }, ...(hot || next.length >= GEO_PROBES_MAX ? { lockedAt: new Date(Date.now() + offset).toISOString() } : { open: true }) });
  };
  const last = taps.at(-1);
  const pins: MapPin[] = taps.map((item, index) => ({ id: `tap:${index}`, at: item.at, color: item.word ? HOT_COLORS[item.word] : '#A1A1AA', label: String(index + 1), scale: 0.75 }));
  const hits = taps.findIndex(item => item.word === 'hot') + 1;
  return <PlayFrame stage={stage} picture={<ClueIcon icon="flame" />} question={g('playHotQ')} line={g('playHotLine')} hint={failed ? g('playHotRetry') : null}
    map={{ pins, rings: last?.km && last.word ? { center: last.at, opacity: 0.7, km: [last.km], color: HOT_COLORS[last.word] } : null, interactive: true, onTap: at => void tap(at), cluster: false }}
    action={finished ? <LockedSheet state={props.state} stage={stage} title={found ? (hits === 1 ? g('playHotFoundOne') : g('playHotFound', { count: hits })) : out ? g('playHotOut') : g('lockedIn')} text={waiting} />
      : <p className="geo-lock geo-lock-quiet" role="status" aria-busy={busy}><Icon name={busy ? 'loader-circle' : 'hand'} />{g('playHotTry')}</p>}>
    {taps.length > 0 && !finished && <ol className="geo-hot-list" aria-label={g('playHotTaps')}>
      {taps.slice(-4).map((item, index, shown) => { const n = taps.length - shown.length + index + 1; return <li key={n}>
        <b style={{ background: item.word ? HOT_COLORS[item.word] : '#A1A1AA' }}>{n}</b>
        <span style={{ color: item.word ? HOT_COLORS[item.word] : undefined }}>{item.word ? g(HOT_KEYS[item.word]) : '…'}</span>
        {item.km !== undefined && <em>{g('km', { km: Math.round(item.km).toLocaleString('en-US') })}</em>}</li>; })}
    </ol>}
  </PlayFrame>;
}

// ---------- Paint it (board 12) ----------
type Dot = [number, number, number];
type Brush = 'small' | 'big' | 'rubber';
const BRUSH_PX: Record<Brush, number> = { small: 9, big: 22, rubber: 18 };
const MAX_DOTS = 1500;
const kmBetween = (a: GeoPoint, b: GeoPoint) => {
  const r = Math.PI / 180; const x = (b.lon - a.lon) * r * Math.cos((a.lat + b.lat) / 2 * r); const y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371;
};
function PaintPhone(props: PlayProps) {
  const { stage, onResult, offset } = props; const g = useTexts('where-in-the-world');
  const { geo, own, sentOpen, open, settings, me } = usePlay(props); const waiting = useWaiting(stage);
  const [dots, setDots] = useState<Dot[]>((geo?.paint ?? []) as Dot[]);
  const [history, setHistory] = useState<Dot[][]>([]);
  const brushes = settings.rules?.brushes !== false;
  const [brush, setBrush] = useState<Brush>('big');
  const [changing, setChanging] = useState(false);
  const locked = Boolean(own) && !sentOpen && !changing;
  useEffect(() => { if (own && !sentOpen) setChanging(false); }, [own?.open]);
  const api = useRef<MapApi | null>(null);
  const latest = useRef(dots); latest.current = dots;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ mid: { x: number; y: number }; distance: number } | null>(null);
  const painting = useRef(false);
  const name = stage.minigame?.geoClue?.name ?? '';
  const sendDraft = (next: Dot[]) => onResult({ value: 0, geo: { paint: next }, open: true });

  const paintAt = (x: number, y: number) => {
    const map = api.current; if (!map) return;
    const at = map.unproject(x, y); if (!at) return;
    const km = BRUSH_PX[brushes ? brush : 'big'] * kmPerPixel(map, at);
    const current = latest.current;
    if (brush === 'rubber' && brushes) { const next = current.filter(([lat, lon, radius]) => kmBetween(at, { lat, lon }) > km + radius * 0.5); if (next.length !== current.length) setDots(latest.current = next); return; }
    const previous = current.at(-1);
    if (previous && kmBetween(at, { lat: previous[0], lon: previous[1] }) < km * 0.45) return;
    if (current.length >= MAX_DOTS) return;
    const next: Dot[] = [...current, [Math.round(at.lat * 1e4) / 1e4, Math.round(at.lon * 1e4) / 1e4, Math.max(5, Math.min(2000, Math.round(km)))]];
    setDots(latest.current = next);
  };
  const local = (event: React.PointerEvent<HTMLDivElement>) => { const box = event.currentTarget.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  const twoFingers = () => { const [a, b] = [...pointers.current.values()]; return a && b ? { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(a.x - b.x, a.y - b.y) } : null; };
  const down = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!open || locked) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, local(event));
    const pan = event.pointerType === 'mouse' && (event.button !== 0 || event.shiftKey);
    if (pointers.current.size >= 2 || pan) { if (painting.current) endStroke(); gesture.current = pan ? { mid: local(event), distance: 0 } : twoFingers(); return; }
    painting.current = true; setHistory(list => [...list.slice(-29), latest.current]);
    const { x, y } = local(event); paintAt(x, y);
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, local(event));
    const map = api.current; if (!map) return;
    if (gesture.current) {
      const now = gesture.current.distance ? twoFingers() : { mid: local(event), distance: 0 }; if (!now) return;
      const size = map.size(); const camera = map.camera();
      const center = map.unproject(size.width / 2 - (now.mid.x - gesture.current.mid.x), size.height / 2 - (now.mid.y - gesture.current.mid.y)) ?? camera.center;
      const zoom = gesture.current.distance && now.distance ? camera.zoom + Math.log2(now.distance / gesture.current.distance) : camera.zoom;
      map.jumpTo({ center, zoom: Math.max(0.5, Math.min(8, zoom)) });
      gesture.current = now; return;
    }
    if (painting.current) { const { x, y } = local(event); paintAt(x, y); }
  };
  const endStroke = () => { if (!painting.current) return; painting.current = false; sendDraft(latest.current); };
  const up = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (gesture.current) { if (pointers.current.size === 0) gesture.current = null; else gesture.current = pointers.current.size >= 2 ? twoFingers() : null; return; }
    endStroke();
  };
  const undo = () => { const previous = history.at(-1); if (!previous) return; setHistory(list => list.slice(0, -1)); setDots(latest.current = previous); sendDraft(previous); };
  const tools: { id: Brush; icon: ReactNode; label: string }[] = brushes ? [
    { id: 'small', icon: <i className="geo-brush-dot is-small" />, label: g('paintSmall') },
    { id: 'big', icon: <i className="geo-brush-dot" />, label: g('paintBig') },
    { id: 'rubber', icon: <Icon name="eraser" />, label: g('paintRubber') }] : [];
  return <PlayFrame stage={stage} picture={<ClueIcon icon="brush" />} question={g('playPaintQ', { name })} line={g('playPaintLine')} hint={locked ? null : g('playPaintHint')}
    map={{ paint: { dots, color: me.color }, interactive: false, onReady: ready => { api.current = ready; } }}
    action={locked ? <LockedSheet state={props.state} stage={stage} title={g('lockedIn')} text={waiting} change={stage.status === 'ACTIVE' && open ? g('playChange') : undefined} onChange={() => { setChanging(true); sendDraft(dots); }} />
      : <button type="button" className="geo-lock" disabled={!open || dots.length === 0} onClick={() => { onResult({ value: 0, geo: { paint: dots }, lockedAt: new Date(Date.now() + offset).toISOString() }); setChanging(false); }}>
        <Icon name="lock" />{g('lockIn')}</button>}>
    {!locked && <div className="geo-paint-input" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={event => event.preventDefault()}
      onWheel={event => api.current?.zoomBy(event.deltaY < 0 ? 0.5 : -0.5)} aria-label={g('playPaintHint')} role="application" />}
    {!locked && <div className="geo-tools" role="toolbar" aria-label={g('paintTools')}>
      {tools.map(tool => <button key={tool.id} type="button" aria-pressed={brush === tool.id} aria-label={tool.label} title={tool.label} onClick={() => setBrush(tool.id)}>{tool.icon}</button>)}
      <button type="button" aria-label={g('paintUndo')} title={g('paintUndo')} disabled={!history.length} onClick={undo}><Icon name="rotate-ccw" /></button>
    </div>}
  </PlayFrame>;
}
