import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import './geo.css';
import { COUNTRIES, countryAtPoint, geoNoBorders, geoRule, GEO_PROBES_MAX, type GeoPoint, type HotWord, type MinigameSettings } from '@party/contracts';
import { translate, useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { Icon } from '../../presentation/icons.js';
import type { MapApi } from '../../maps/game-map.js';
import { kmPerPixel } from '../../maps/paint.js';
import type { MapMark, MapPin } from '../../maps/types.js';
import { useDrawInput } from './draw-input.js';
import { PLAY_COLORS } from './play-colors.js';
import { BorderPhone } from './phone-border.js';
import { answerable, ClueFlag, ClueShape, countryName, LockedSheet, PlayFrame, usePlay, useShapes, useWaiting, type PlayProps } from './play-frame.js';

export const HOT_COLORS: Record<HotWord, string> = { cold: '#60A5FA', colder: '#60A5FA', warm: '#FDBA74', warmer: '#FDBA74', hot: '#F87171' };
const HOT_KEYS: Record<HotWord, 'hotCold' | 'hotColder' | 'hotWarm' | 'hotWarmer' | 'hotHot'> = { cold: 'hotCold', colder: 'hotColder', warm: 'hotWarm', warmer: 'hotWarmer', hot: 'hotHot' };
export const hotKey = (word: HotWord) => HOT_KEYS[word];

/**
 * The phone in the other map games (page 44, boards 02, 04, 08, 10, 12): Whose flag? and Whose shape? (tap a country,
 * tap another to change), Neighbours (tap every country next door, a wrong tap costs time), Hot & cold (every tap says
 * warmer or colder, from the server) Paint it (one finger paints, two move the map) and Draw the border (phone-border.tsx). Which way? and Where & how many
 * are the pin's phone (phone.tsx). Every answer goes to the server as it changes, marked open, so it counts at time up.
 */
export function GeoPlayPhone(props: PlayProps) {
  const play = (props.stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>>).play;
  if (play === 'neighbours') return <NeighboursPhone {...props} />;
  if (play === 'hot-cold') return <HotPhone {...props} />;
  if (play === 'paint') return <PaintPhone {...props} />;
  if (play === 'border') return <BorderPhone {...props} />;
  return <CountryPhone {...props} />;
}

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
  const picture = settings.play === 'shape' ? shape && <ClueShape path={shape} /> : flag && <ClueFlag src={flag} />;
  return <PlayFrame stage={stage} picture={picture} question={g(settings.play === 'shape' ? 'playShapeQ' : 'playFlagQ')} how={locked ? null : g('playCountryLine')}
    map={{ marks, interactive: !locked, onTap: tap }}
    action={locked ? <LockedSheet state={props.state} stage={stage} title={g('lockedIn')} text={[pick && named ? countryName(pick, language) : '', waiting].filter(Boolean).join(' · ')} change={stage.status === 'ACTIVE' && open ? g('playChange') : undefined}
      onChange={() => { setChanging(true); onResult({ value: 0, geo: { country: pick }, open: true }); }} />
      : <button type="button" className="geo-lock" disabled={!pick || !open} onClick={() => { if (!pick) return; onResult({ value: 0, geo: { country: pick }, lockedAt: new Date(Date.now() + props.offset).toISOString() }); setChanging(false); }}>
        {/* The button says what happens: the country that is locked in (not where the map leaves names out). */}
        {!pick ? g('playTapCountry') : named ? <><span className="visually-hidden">{g('lockIn')}: </span>{countryName(pick, language)}</> : g('lockIn')}</button>} />;
}

// ---------- Neighbours (board 08) ----------
// Finding the country is half the game: it is not shown, and the map has no names and (unless the scene
// says otherwise) no borders. A tap on the country itself is a wrong tap; it turns gold once every neighbour is found.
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
    const code = countryAtPoint(shapes, at); if (!code || picks.some(pick => pick.code === code)) return;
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
    ...(target && found === right.size && outline(target) ? [{ id: 'target', outline: outline(target)!, color: PLAY_COLORS.gold, fill: 0.4, line: 2.5 }] : []),
    ...picks.filter(pick => pick.code !== target || found < right.size).flatMap(pick => { const shape = outline(pick.code); return shape ? [{ id: pick.code, outline: shape, color: right.has(pick.code) ? PLAY_COLORS.right : PLAY_COLORS.wrong, fill: 0.45, line: 1.5 }] : []; }),
  ];
  const flag = stage.minigame?.geoFlag;
  const name = target ? countryName(target, language) : '';
  const line = wrongMs ? g('playNeighboursLine', { found, total: right.size, seconds: Math.round(wrongMs / 100) / 10 }) : g('playNeighboursLineFree', { found, total: right.size });
  return <PlayFrame stage={stage} picture={flag && <ClueFlag src={flag} />} question={g('playNeighboursQ', { country: name })} line={line} how={open && !done && !picks.length ? g('playNeighboursFind') : null}
    map={{ marks, names: false, interactive: true, onTap: tap }}
    action={done ? <LockedSheet state={props.state} stage={stage} title={found === right.size ? g('playAllFound', { total: right.size }) : g('playDoneTitle', { found, total: right.size })} text={waiting} />
      : <button type="button" className={`geo-lock${found ? '' : ' geo-lock-quiet'}`} disabled={!open} onClick={() => send(picks, true)}>{found ? g('playFoundDone', { count: found }) : g('playDone')}</button>}>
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
  return <PlayFrame stage={stage} question={g('playHotQ')} how={g('playHotLine')} hint={failed ? g('playHotRetry') : null}
    map={{ pins, rings: last?.km && last.word ? { center: last.at, opacity: 0.7, km: [last.km], color: HOT_COLORS[last.word] } : null, interactive: true, onTap: at => void tap(at), cluster: false }}
    action={finished ? <LockedSheet state={props.state} stage={stage} title={found ? (hits === 1 ? g('playHotFoundOne') : g('playHotFound', { count: hits })) : out ? g('playHotOut') : g('lockedIn')} text={waiting} />
      : <p className="geo-lock geo-lock-quiet" role="status" aria-busy={busy}>{busy && <Icon name="loader-circle" />}{g(taps.length ? 'playHotElse' : 'playHotTry')}</p>}>
    {/* The last answer big on the map; the taps before it are the numbered pins. */}
    {last?.word && !finished && <p key={taps.length} className="geo-hot-word" style={{ background: HOT_COLORS[last.word] }}><strong>{g(HOT_KEYS[last.word])}</strong>{last.km !== undefined && <span>{g('km', { km: Math.round(last.km).toLocaleString('en-US') })}</span>}</p>}
    {taps.length > 0 && !finished && <ol className="visually-hidden" aria-label={g('playHotTaps')}>
      {taps.slice(-4).map((item, index, shown) => { const n = taps.length - shown.length + index + 1; return <li key={n}>
        <b>{n}</b> <span>{item.word ? g(HOT_KEYS[item.word]) : '…'}</span>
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
  const [changing, setChanging] = useState(false); const [moving, setMoving] = useState(false);
  const locked = Boolean(own) && !sentOpen && !changing;
  useEffect(() => { if (own && !sentOpen) setChanging(false); }, [own?.open]);
  const api = useRef<MapApi | null>(null);
  const latest = useRef(dots); latest.current = dots;
  const language = asGameLanguage(useLanguage()) ?? 'en'; const clue = stage.minigame?.geoClue; const name = clue?.names?.[language] ?? clue?.name ?? '';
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
  const input = useDrawInput(api, { enabled: open && !locked, onStart: (x, y) => { setHistory(list => [...list.slice(-29), latest.current]); paintAt(x, y); }, onPoint: paintAt, onEnd: () => sendDraft(latest.current) });
  const undo = () => { const previous = history.at(-1); if (!previous) return; setHistory(list => list.slice(0, -1)); setDots(latest.current = previous); sendDraft(previous); };
  const tools: { id: Brush; icon: ReactNode; label: string }[] = brushes ? [
    { id: 'small', icon: <i className="geo-brush-dot is-small" />, label: g('paintSmall') },
    { id: 'big', icon: <i className="geo-brush-dot" />, label: g('paintBig') },
    { id: 'rubber', icon: <Icon name="eraser" />, label: g('paintRubber') }] : [];
  return <PlayFrame stage={stage} question={g('playPaintQ', { name })} how={g('playPaintLine')}
    map={{ paint: { dots, color: me.color }, interactive: moving && !locked, onReady: ready => { api.current = ready; } }}
    action={locked ? <LockedSheet state={props.state} stage={stage} title={g('lockedIn')} text={waiting} change={stage.status === 'ACTIVE' && open ? g('playChange') : undefined} onChange={() => { setChanging(true); sendDraft(dots); }} />
      : <button type="button" className="geo-lock" disabled={!open || dots.length === 0} onClick={() => { onResult({ value: 0, geo: { paint: dots }, lockedAt: new Date(Date.now() + offset).toISOString() }); setChanging(false); }}>
        {translate('draw-together', 'done')}</button>}>
    {!locked && !moving && <div className="geo-paint-input" {...input} aria-label={g('playPaintHint')} role="application" />}
    {!locked && <div className="geo-tools" role="toolbar" aria-label={g('paintTools')}>
      <button type="button" className="geo-move" aria-pressed={moving} onClick={() => setMoving(!moving)}><Icon name={moving ? 'pencil' : 'hand'} />{g(moving ? 'drawAgain' : 'moveMap')}</button>
      {!moving && tools.map(tool => <button key={tool.id} type="button" aria-pressed={brush === tool.id} aria-label={tool.label} title={tool.label} onClick={() => setBrush(tool.id)}>{tool.icon}</button>)}
      <button type="button" aria-label={g('paintUndo')} title={g('paintUndo')} disabled={!history.length} onClick={undo}><Icon name="undo-2" /></button>
    </div>}
  </PlayFrame>;
}
