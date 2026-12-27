import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import './geo.css';
import { geoAnswerName, type CountryShape, type GeoAnswer, type GeoPoint, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { GameMap, type MapApi, type MapLine, type MapMark, type MapPath, type MapPin } from '../../maps/game-map.js';
import { loadMapShapes, useBorder } from '../../maps/load-shapes.js';
import { mixHex } from '../../presentation/map-colours.js';
import { useStyleColours } from '../../presentation/read-hex.js';
import { withRound } from '../../room/question-stage.js';
import { howTint } from '../../how-it-works/shown.js';
import { personOf, resultOf, type Answer, type Entrant, type Stage } from '../../results/model.js';
import { at, Ranking, ResultScreen, u } from '../../results/parts.js';
import { NO_PADDING, viewBetween, type Box, type MapView, type Size } from '../../results/map/map-fit.js';
import { BEST_CARDS, MapRow, MOST_CARDS, type RowEntry } from '../../results/map/map-row.js';
import { notPlayed } from '../../results/map/not-played.js';
import { boardScale, globeView, GLOBES, lastView, wholeWorld } from '../../while-playing/map-camera.js';
import { mapIcon } from '../../while-playing/maps.js';
import { howItWorks } from '../shared/frame/how-steps.js';
import { drawnLine, realBorder } from './border-parts.js';
import { countryInSentence } from './country-words.js';
import { useHostTurn, type TurnLink } from './host-turn.js';
import { geoPlaceLine, playerPin } from './people.js';
import { PaintTop } from './paint-top.js';
import { MapNames, PlaceNames } from './place-names.js';
import { countryName } from './play-frame.js';
import { cameraBetween, ease, lateStartMs } from './reveal-timeline.js';
import { labelOf, neighboursOf, paintEdge, tapKms, tapScene, type Answered } from './tap-scene.js';
import { tapDots } from './tap-marks.js';
import { answered, counts, heatOf, howClose, tapTitle, type Did } from './tap-words.js';
import '../../while-playing/while-playing.css';
import '../../results/map/map-result.css';

const PAINT_EACH_MS = 4000;
/** The board's free part of the map, and the flag's picture on it. */
const FREE = { left: 64, top: 190, right: 1376, bottom: 640 }; const FLAG = { left: 64, top: 214, width: 270, height: 180 }; const PAINTER = 86;
/** When (s) the map has come to its place, everything has been drawn, and the real border comes. */
const SETTLE_S = 1.6; const BORDER_S = 3.4; const END_S = 5;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const share = (time: number, from: number, takes: number) => Math.max(0, Math.min(1, (time - from) / takes));

/**
 * The shared screen's result of the map games where countries are tapped or something is drawn (canvas page 74), on the round's
 * own map over the whole screen, at once and without steps: the country, border or area in the accent colour with what everybody
 * did on it, one title, and one row with everybody. Every screen counts from when the round was revealed, so they stay together.
 */
export function GeoPlayReveal({ state, stage, answer, offset, link }: { state: RoomSnapshot; stage: Stage; answer: Answer; offset: number; link?: TurnLink | undefined }) {
  const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en'; const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>; const play = settings.play ?? 'flag';
  const target = answer.geoAnswer as GeoAnswer | undefined; const code = answer.geoCode ?? null; const codes = stage.minigame?.geoBorder; const pair = useBorder(play === 'border' ? codes : undefined);
  const [shapes, setShapes] = useState<CountryShape[] | null>(null); useEffect(() => { let current = true; void loadMapShapes().then(loaded => { if (current) setShapes(loaded.hi.shapes); }).catch(() => undefined); return () => { current = false; }; }, []);
  const clue = stage.minigame?.geoClue; const asked = play === 'paint' ? clue?.names?.[language] ?? clue?.name : undefined; const area = asked ?? (target && geoAnswerName(target, language)) ?? ''; const areaName = area.charAt(0).toLocaleUpperCase(language) + area.slice(1);

  // Everybody (or every team) as the row shows them, best first, and what they did: a team what its best player did.
  const result = useMemo(() => resultOf(state, stage, answer), [state, stage, answer]); const { combined } = result; const neighbours = useMemo(() => neighboursOf(code), [code]); const total = neighbours.length;
  const did = useMemo(() => new Map(answer.entries.flatMap(entry => entry.playerId ? [[entry.playerId, { value: entry.value, geo: entry.geo ?? null } satisfies Did] as const] : [])), [answer.entries]);
  const rows = useMemo<(RowEntry & { by: string | null; did: Did })[]>(() => {
    const listed = result.entrants.map(entrant => { const own: Did = { value: entrant.entry.value ?? null, geo: entrant.entry.geo ?? null }; const best = entrant.team ? entrant.team.members.filter(member => { const theirs = did.get(member.id); return theirs && answered(play, theirs); }).sort((a, b) => (did.get(a.id)!.value ?? Infinity) - (did.get(b.id)!.value ?? Infinity))[0] : undefined;
      const mine = own.geo ? own : best ? did.get(best.id)! : own; const good = counts(play, mine); return { entrant: { ...entrant, winner: entrant.winner && good } satisfies Entrant, did: mine, by: entrant.person?.id ?? best?.id ?? null, none: play === 'hot-cold' ? !good : !answered(play, mine), how: howClose(play, mine, total) }; });
    const nothing: Did = { value: null, geo: null }; const rest = combined ? [] : notPlayed(state, stage, new Set(listed.map(row => row.entrant.key))).map(({ entrant, late }) => ({ entrant, did: nothing, by: entrant.key, none: true, how: late ? g('joinedJustNow') : howClose(play, nothing, total) }));
    return [...listed.filter(row => !row.none), ...listed.filter(row => row.none), ...rest];
  }, [result, did, play, total, combined, state, stage, g]);
  const people = useMemo<Answered[]>(() => { const shown = rows.filter(row => row.by && answered(play, row.did)); const many = shown.length > MOST_CARDS; const first = shown.map((row, index) => ({ id: row.by!, did: row.did, big: !many || index < BEST_CARDS })); const known = new Set(first.map(person => person.id));
    return [...first, ...(combined ? [...did].filter(([id, theirs]) => !known.has(id) && answered(play, theirs)).map(([id, theirs]) => ({ id, did: theirs, big: false })) : [])]; }, [rows, did, combined, play]);
  const best = rows.filter(row => row.entrant.winner); const place = play === 'paint' ? areaName : code && play !== 'hot-cold' ? countryInSentence(code, language) : areaName; const title = tapTitle(play, best.map(row => row.entrant.name), best[0]?.did ?? null, place, people.length > 0, total);

  // The clock: from the reveal on, or from when this screen's map was ready.
  const [seen] = useState(() => new Date(Date.now() + offset).toISOString()); const since = stage.geoReveal?.since ?? seen; const [behind, setBehind] = useState<number | null>(null);
  const secondsAt = () => reducedMotion() ? END_S : behind === null ? 0 : (Date.now() + offset - behind - Date.parse(since)) / 1000; const [time, setTime] = useState(() => Math.min(END_S, secondsAt()));
  useEffect(() => { let frame = 0; const tick = () => { const now = Math.min(END_S, secondsAt()); setTime(now); if (now < END_S && behind !== null) frame = requestAnimationFrame(tick); }; tick(); return () => cancelAnimationFrame(frame); }, [since, offset, behind]); // eslint-disable-line react-hooks/exhaustive-deps
  // Paint it: one painting at a time, best first, the same on every screen; each paints itself in its first second.
  const painted = play === 'paint' ? people : []; const [now, setNow] = useState(() => Date.now() + offset); const turning = painted.length > 0; useEffect(() => { if (!turning) return; const timer = setInterval(() => setNow(Date.now() + offset), 80); return () => clearInterval(timer); }, [turning, offset]);
  const passed = Math.max(0, now - Date.parse(since) - (behind ?? 0) - SETTLE_S * 1000 * .6); const painter = painted[painted.length ? Math.floor(passed / PAINT_EACH_MS) % painted.length : 0]; const drawn = reducedMotion() ? 1 : Math.min(1, Math.ceil(share(passed % PAINT_EACH_MS, 0, 1000) * 14) / 14);

  // The map fills the whole screen; it begins where the map of the question was, so nothing jumps.
  const layer = useRef<HTMLDivElement>(null); const colours = useStyleColours(layer); const [size, setSize] = useState<Size | null>(null); const api = useRef<MapApi | null>(null); const [ready, setReady] = useState<MapApi | null>(null);
  useLayoutEffect(() => { const element = layer.current; if (!element) return; const measure = () => { const { clientWidth: width, clientHeight: height } = element; if (width && height) setSize(old => old?.width === width && old.height === height ? old : { width, height }); }; measure(); const observer = new ResizeObserver(measure); observer.observe(element); return () => observer.disconnect(); }, []);
  const hand = useHostTurn({ host: state.role === 'host', stageRunId: stage.id, since: stage.reveal?.at ?? '', link, api, ready: Boolean(ready), height: size?.height ?? 0 });
  const kind = play === 'hot-cold' && settings.view !== 'flat' ? 'globe' : 'flat'; const flat = ready ? ready.flat() : kind === 'flat'; const s = size ? boardScale(size) : 1; const flag = play === 'flag' ? stage.minigame?.geoFlag : undefined; const [noFlag, setNoFlag] = useState(false);
  const free = useMemo<Box>(() => { const x = ((size?.width ?? 0) - 1440 * s) / 2; const y = ((size?.height ?? 0) - 810 * s) / 2; return { left: x + FREE.left * s, right: x + FREE.right * s, top: y + FREE.top * s, bottom: y + FREE.bottom * s }; }, [size, s]);
  const played = [...did.values()].filter(one => answered(play, one)).length;
  const scene = useMemo(() => size && tapScene({ play, size, flat, scale: s, free, people, target, code, pair, codes, corner: flag && !noFlag ? { right: free.left + (FLAG.width + 16) * s, bottom: free.top + (FLAG.top - FREE.top + FLAG.height + 16) * s } : null,
    outlineOf: country => shapes?.find(shape => shape.code === country)?.outline, nameOf: country => country ? countryName(country, language) : areaName, foundText: country => played ? g('foundOf', { found: [...did.values()].filter(one => one.geo?.picks?.some(pick => pick.code === country)).length, total: played }) : null }), [play, size, flat, s, free, people, target, code, pair, codes, flag, noFlag, shapes, language, areaName, played, did, g]);
  const [from] = useState(() => { const last = lastView(stage.id); return last && last.flat === (kind === 'flat') ? { camera: { center: last.center, zoom: last.zoom }, padding: last.padding } satisfies MapView : null; });
  const start = useMemo(() => size && (from ?? (flat ? { camera: wholeWorld(size), padding: NO_PADDING } : globeView(GLOBES.whole, size))), [size, flat, from]); const settled = ease(share(time, 0, SETTLE_S));
  const view = useMemo(() => start && scene ? viewBetween(start, scene.view, settled, cameraBetween) : start, [start, scene, settled]); const shown = useRef<MapView | null>(null); if (view && !hand.held()) shown.current = view; const { current } = shown;
  useEffect(() => { if (ready && view && !hand.held()) ready.jumpTo(view.camera); }, [ready, view]); // eslint-disable-line react-hooks/exhaustive-deps

  const grown = share(time, SETTLE_S, 1.3); const placed = ease(share(time, SETTLE_S - .2, .5)); const rowed = ease(share(time, SETTLE_S, .6)); const solid = (id: string, country: string, color: string, fill = 1): MapMark[] => { const shape = shapes?.find(one => one.code === country); return shape ? [{ id, outline: shape.outline, color, fill, line: 2.5 * s, edge: fill < 1 ? color : colours.back }] : []; };
  const green = mixHex(colours.back, colours.ok, .62); const land = (part: number) => mixHex(colours.back, colours.text, part);
  const marks = play === 'neighbours' ? [...neighbours.flatMap(country => solid(country, country, green, Math.max(.02, placed))), ...(code ? solid('answer', code, colours.accent) : [])] : play === 'border' && codes ? [...solid('one', codes[0], land(.38)), ...solid('two', codes[1], land(.3))].map(mark => ({ ...mark, edge: mark.color })) : (play === 'flag' || play === 'shape') && code ? solid('answer', code, colours.accent) : [];
  const lines: MapLine[] = play === 'border' ? [...people.flatMap(({ id, did: { geo }, big }) => drawnLine(id, geo?.line, playerPin(state, id).color, { width: (big ? 7 : 4) * s, opacity: big ? 1 : .6, progress: grown })).reverse(), ...realBorder(pair, colours, 14 * s, 10 * s, share(time, people.length ? BORDER_S : SETTLE_S, 1.4))] : [];
  const lead = play === 'hot-cold' ? people.find(person => person.did.geo?.found) : undefined; const taps = lead?.did.geo?.probes ?? []; const paths: MapPath[] = target ? tapDots(taps, heatOf(tapKms(taps, target.at)), colours, { line: 6 * s, dot: 30 * s, rim: 5 * s }, grown) : [];
  const pins: MapPin[] = (scene?.faces ?? []).map(({ id, at: spot, width }, index, all) => ({ id, at: spot, color: colours.text, label: '', look: personOf(state, id).look, scale: width / s / 88, drop: share(time, SETTLE_S - .2 + index * Math.min(.12, 1.2 / Math.max(1, all.length)), .4), away: !hand.held() && scene ? outside(spot, width) : false })).reverse();
  // Nobody's face stands under the title or the row.
  function outside(spot: GeoPoint, width: number) { if (!ready || settled < 1) return false; const { y } = ready.project(spot); return y - width * 1.207 < free.top - 30 * s || y > free.bottom + 14 * s; }
  const mark = target && (play === 'hot-cold' || (play === 'flag' || play === 'shape') && scene?.tiny) ? { at: play === 'hot-cold' ? target.at : (code && labelOf(code)) || target.at, scale: placed } : null; const edge = painter?.did.geo?.paint && size && scene && settled >= 1 ? paintEdge(painter.did.geo.paint, scene.view, size, flat, free) : null;
  const how = howItWorks('where-in-the-world', settings as Record<string, unknown>, false); const placeLine = geoPlaceLine(stage); const outline = play === 'paint' && target && target.kind !== 'spot' ? target.outline : null;
  return <ResultScreen icon={mapIcon(stage)} name={[withRound(stage, how.name), placeLine].filter(Boolean).join(' · ')} title={title} look={{ top: 92, size: 72 }} fresh paused={state.view.status === 'PAUSED'} tint={howTint(how)} className="is-map geo-reveal" hand={hand.take}
    ranking={<><p>{title}</p>{place && <p>{place}</p>}<Ranking entrants={rows.map(row => row.entrant)} value={entrant => rows.find(row => row.entrant === entrant)?.how ?? ''} /></>}
    under={<div ref={layer} className="mr-map" style={{ '--mr-flag': `${Math.round(62 * s)}px` } as CSSProperties}>
      {size && current && <GameMap view={kind} label={g('screenMapLabel')} interactive={hand.interactive} names={false} pinSize={[88 * s, 88 * s]} cluster={false} initial={current.camera} viewPadding={current.padding}
        onReady={map => { api.current = map; setReady(map); setBehind(old => old ?? lateStartMs(since, Date.now() + offset)); }} marks={marks} lines={lines} paths={paths} pins={pins} flag={mark}
        paint={painter?.did.geo?.paint ? { dots: painter.did.geo.paint.slice(0, Math.ceil(painter.did.geo.paint.length * drawn)), color: colours.accent, opacity: .8 } : null}>
        {ready && outline && <PaintTop api={ready} outline={outline} colour={colours.text} width={9 * s} pin={PAINTER * s} face={painter && edge ? { key: painter.id, at: edge, look: personOf(state, painter.id).look } : null} />}
      </GameMap>}
      <i className="mr-fade" /><i className="mr-fade is-low" />
      {ready && size && scene && <div className="mr-names" style={{ opacity: placed }}>{play === 'hot-cold' && target && areaName ? <PlaceNames api={ready} size={size} scale={s} letters={32} names={[{ at: target.at, text: areaName, away: { lat: target.at.lat, lon: target.at.lon - 3 } }]} pins={scene.faces.map(face => face.at)} /> : <MapNames api={ready} size={size} names={scene.names} />}</div>}
    </div>}>
    {flag && !noFlag && <span className="mr-flag" style={{ left: at(FLAG.left, 0, 0, 0).left, top: at(0, FLAG.top, 0, 0).top }}><img src={flag} alt="" style={{ maxWidth: u(FLAG.width), maxHeight: u(FLAG.height) }} onError={() => setNoFlag(true)} /></span>}
    {people.length > 0 && <MapRow entries={rows} shown={rowed} shift={40 * (1 - rowed)} />}
  </ResultScreen>;
}
