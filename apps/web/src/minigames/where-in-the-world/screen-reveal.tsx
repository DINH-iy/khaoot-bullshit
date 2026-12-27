import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { geoAnswerName, geoCreditLine, geoDistanceKm, GEO_REVEAL_END_S, GEO_STEP_START_S, geoCircle, geoRevealTime, measurePin, type GeoAnswer, type GeoPoint, type GeoReveal, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { GameMap, type MapApi, type MapPath, type MapPin } from '../../maps/game-map.js';
import { useStyleColours } from '../../presentation/read-hex.js';
import { withRound } from '../../room/question-stage.js';
import { howTint } from '../../how-it-works/shown.js';
import { personOf, resultOf, type Answer, type Entrant, type Stage } from '../../results/model.js';
import { at, Ranking, ResultScreen } from '../../results/parts.js';
import { CountLine, type Counted } from '../../results/map/count-line.js';
import { fitMost, fitView, onScreen, viewBetween, type Box, type MapView, type Size, type Spot } from '../../results/map/map-fit.js';
import { BEST_CARDS, MapRow, MOST_CARDS, type RowEntry } from '../../results/map/map-row.js';
import { boardScale, flatAt, globeView, GLOBES, lastView, mainland, wholeWorld } from '../../while-playing/map-camera.js';
import { mapIcon, mapQuestion } from '../../while-playing/maps.js';
import { howItWorks } from '../shared/frame/how-steps.js';
import { formatCount } from './count.js';
import { useHostTurn, type TurnLink } from './host-turn.js';
import { geoKm, geoPlaceLine, streetOf } from './people.js';
import { PlaceNames, type PlaceName } from './place-names.js';
import { closestTitle, numberTitle } from './reveal-words.js';
import { cameraBetween, ease, eastOf, lateStartMs, revealFrame, stepEnd, turnStart } from './reveal-timeline.js';
import '../../while-playing/while-playing.css';
import '../../results/map/map-result.css';

/** A player's pin and where its line ends (inside an area: nowhere). */
interface Pinned { id: string; pin: GeoPoint; to: GeoPoint; inside: boolean; tenths: number }

/** How long the map takes from where it was during the question to the reveal's own place. */
const SETTLE_S = 1.6;
/** The slow turn past the pins, to both sides (degrees). */
const DRIFT = 12;
/** How close the map may come: km per pixel of the board. An area may be a town. */
const CLOSEST_KM = 1.2; const CLOSEST_AREA_KM = .04;
/** The board's numbers: how wide a face's pin is, small ones, and the free part of the screen. */
const PIN = 88; const PIN_AIM = 84; const PIN_FIRST = 76; const PIN_SMALL = 57; const FREE = { left: 90, top: 188, right: 1350, bottom: 636 }; const STREET = { left: 64, top: 214, width: 360, height: 216 };
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/**
 * The shared screen's result of Where in the world, Street view, Which way and Where and how many (canvas page 74), on the
 * round's own map over the whole screen: everyone's face drops in where they said; then the place, with a line from
 * every face; then the map flies in to who was closest, and everybody comes up in one row. The host moves the three
 * steps (or Replays) from their own controls; every screen plays the same time from the room's step and its start, so
 * they stay together. Reduced motion shows each step's end.
 */
export function GeoScreenReveal({ state, stage, answer, offset, link }: { state: RoomSnapshot; stage: Stage; answer: Answer; offset: number; link?: TurnLink | undefined }) {
  const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en'; const target = answer.geoAnswer as GeoAnswer | undefined;
  const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>; const insideCounts = settings.inside !== false; const area = target && target.kind !== 'spot' && insideCounts ? target.outline : null;
  const start = settings.play === 'compass' ? settings.start ?? null : null; const count = settings.count && answer.geoNumber && stage.minigame?.geoCount ? { ...settings.count, real: answer.geoNumber.value, scale: stage.minigame.geoCount.scale } : null;
  const name = target ? geoAnswerName(target, language) : undefined;

  // Who has a pin, closest first; and everybody (or every team) as the row shows them, best first.
  const pinned = useMemo<Pinned[]>(() => answer.entries.flatMap(entry => { if (!entry.playerId || !entry.pin || !target) return []; const { to, inside } = measurePin(target, entry.pin, insideCounts); return [{ id: entry.playerId, pin: entry.pin, to, inside, tenths: entry.value ?? 0 }]; })
    .sort((a, b) => a.tenths - b.tenths), [answer.entries, target, insideCounts]);
  const result = useMemo(() => resultOf(state, stage, answer), [state, stage, answer]); const { combined } = result; const best = combined && (stage.minigame?.teamResult ?? 'best') === 'best';
  const late = stage.minigame?.geoLate;
  const rows = useMemo<(RowEntry & { off: number | null; said: number | null })[]>(() => {
    const said = (id: string | undefined) => answer.entries.find(entry => entry.playerId === id)?.geo?.number ?? null; const distance = (off: number, inside: boolean) => inside ? g('inside') : off === 0 ? g('spotOn') : start ? g('kmOff', { distance: geoKm(off) }) : geoKm(off);
    const listed = result.entrants.map(entrant => {
      const mine = entrant.person ? pinned.find(pin => pin.id === entrant.person!.id) : pinned.find(pin => entrant.team!.members.some(member => member.id === pin.id)); const off = entrant.person ? mine?.tenths ?? null : entrant.entry.value ?? mine?.tenths ?? null;
      const numbers = entrant.person ? [said(entrant.person.id)] : entrant.team!.members.map(member => said(member.id)); const real = count?.real ?? 0; const number = numbers.filter(value => value !== null).sort((a, b) => Math.abs(a - real) - Math.abs(b - real))[0] ?? null;
      return { entrant, off, said: number, none: off === null, how: off === null ? g('noPin') : entrant.team && !best ? g('teamAverage', { distance: geoKm(off) }) : distance(off, Boolean(mine?.inside)) };
    });
    // Whoever has no answer closes the row; who came too late for this place comes last of all.
    const known = new Set(listed.map(row => row.entrant.key)); const rest = combined ? [] : state.players.filter(player => !known.has(player.id)).map(player => {
      const entrant: Entrant = { key: player.id, name: player.displayName, person: personOf(state, player.id), team: null, place: null, winner: false, milli: null, entry: { playerId: player.id, teamId: null, value: null, place: null } };
      return { entrant, off: null, said: null, none: true, how: g(late?.includes(player.id) ? 'joinedJustNow' : 'noPin'), late: late?.includes(player.id) }; }).sort((a, b) => Number(a.late ?? false) - Number(b.late ?? false));
    return [...listed.filter(row => !row.none), ...listed.filter(row => row.none), ...rest];
  }, [result, pinned, best, combined, state, late, count?.real, start, g]);
  const nobody = pinned.length === 0; const many = pinned.length > MOST_CARDS;
  // The faces that stand out: a team's best pin when that one counts; with many players those with a card.
  const large = useMemo(() => new Set(best ? result.entrants.flatMap(({ team }) => pinned.find(pin => team?.members.some(member => member.id === pin.id))?.id ?? []) : many ? (combined ? pinned : rows.flatMap(row => row.entrant.person ? pinned.filter(pin => pin.id === row.entrant.key) : [])).slice(0, BEST_CARDS).map(pin => pin.id) : pinned.map(pin => pin.id)), [best, combined, many, pinned, result, rows]);
  const first = pinned.filter(pin => large.has(pin.id)).filter((pin, _, all) => pin.tenths === all[0]!.tenths);

  // The reveal's clock: the room's step and when it started, played on this screen's own frames.
  // (The server always sends it to shared screens once revealed; an older room plays from when this screen saw it.)
  const [seen] = useState(() => new Date(Date.now() + offset).toISOString()); const reveal: GeoReveal = stage.geoReveal ?? { step: 1, since: seen };
  // The author's reveal (page 46, board 03): its speed, and which of pins dropping in, lines and the fly-in it plays.
  const own = settings.reveal ?? {}; const pace = own.speed === 'slow' ? 0.7 : own.speed === 'fast' ? 1.5 : 1; const stop = reveal.through ? GEO_REVEAL_END_S : stepEnd(reveal.step);
  // The step this screen came in on waits for its map (null: not there yet); the host's later steps find the map ready.
  const [cameIn] = useState(reveal.since); const [behind, setBehind] = useState<number | null>(null); const wait = reveal.since === cameIn ? behind : 0;
  const timeAt = () => { if (reducedMotion()) return stop; if (wait === null) return GEO_STEP_START_S[reveal.step]; const now = Date.now() + offset - wait;
    return pace === 1 ? geoRevealTime(reveal, now) : Math.min(stop, GEO_STEP_START_S[reveal.step] + Math.max(0, now - Date.parse(reveal.since)) / 1000 * pace); };
  const [time, setTime] = useState(timeAt);
  useEffect(() => { let frame = 0; const tick = () => { const now = timeAt(); setTime(now); if (now < stop) frame = requestAnimationFrame(tick); }; tick(); return () => cancelAnimationFrame(frame); }, [reveal.step, reveal.since, reveal.through, offset, wait]); // eslint-disable-line react-hooks/exhaustive-deps
  const held = !reveal.through && reveal.step === 1; const frame = held && time >= stop ? { ...revealFrame(time, pinned.length), answer: 0 } : revealFrame(time, pinned.length);
  // Fog of war (page 44, board 30): step 1 is the fog lifting from the answer outward; a pin pops in as it reaches it,
  // so the closest come first. From step 2 the full map shows, as in every reveal.
  // (The host's step decides, not the frame's: step 1 holds at its end, where the frame already counts as step 2.)
  const fogged = settings.map?.see === 'fog' && (reveal.through ? frame.step === 1 : held) && Boolean(target); const farthest = Math.max(1000, ...pinned.map(pin => target ? geoDistanceKm(pin.pin, target.at) : 0));
  // How far the fog has cleared (fully clear, km from the answer): past the farthest pin by the end of the step.
  const reachKm = fogged ? 250 + Math.min(1, Math.max(0, time / (stepEnd(1) - 0.6))) * (farthest + 200) : 0;
  const drop = (pin: Pinned, index: number) => fogged ? geoDistanceKm(pin.pin, target!.at) <= reachKm ? 1 : 0 : own.pins === false ? 1 : frame.drops[index] ?? 1;

  // The map fills the whole screen; it begins where the map of the question was, so nothing jumps.
  const layer = useRef<HTMLDivElement>(null); const colours = useStyleColours(layer); const [size, setSize] = useState<Size | null>(null); const api = useRef<MapApi | null>(null); const [ready, setReady] = useState<MapApi | null>(null);
  useLayoutEffect(() => { const element = layer.current; if (!element) return; const measure = () => { const { clientWidth: width, clientHeight: height } = element; if (width && height) setSize(old => old?.width === width && old.height === height ? old : { width, height }); };
    measure(); const observer = new ResizeObserver(measure); observer.observe(element); return () => observer.disconnect(); }, []);
  // The host may turn the globe with the mouse; the shared screens follow until the next step.
  const hand = useHostTurn({ host: state.role === 'host', stageRunId: stage.id, since: reveal.since, link, api, ready: Boolean(ready), height: size?.height ?? 0 });
  const kind = settings.view === 'flat' || start ? 'flat' : 'globe'; const flat = ready ? ready.flat() : kind === 'flat'; const [before] = useState(() => { const last = lastView(stage.id); return last && last.flat === (kind === 'flat') ? { camera: { center: last.center, zoom: last.zoom }, padding: last.padding } satisfies MapView : null; });
  const s = size ? boardScale(size) : 1; const pin = start ? PIN_AIM : PIN; const hasStreet = streetOf(stage).street !== null || settings.clue === 'street'; const picture = hasStreet && stage.media?.kind === 'image' ? stage.media.url : null;
  const views = useMemo(() => {
    if (!size || !target) return null;
    const edge = { x: (size.width - 1440 * s) / 2, y: (size.height - 810 * s) / 2 }; const box = (bottom: number, left = FREE.left): Box => ({ left: edge.x + left * s, right: edge.x + FREE.right * s, top: edge.y + FREE.top * s, bottom: edge.y + bottom * s });
    const spots: Spot[] = pinned.map(entry => { const wide = (large.has(entry.id) ? pin : PIN_SMALL) * s; return { at: entry.pin, up: wide * 1.207 + 2, down: 5 * s, side: wide / 2 }; });
    const bounds = area ? mainland(area) : null; const mark: Spot = { at: target.at, up: 46 * s, down: 46 * s, side: 46 * s }; const place: Spot[] = bounds ? [mark, ...[[bounds.south, bounds.west], [bounds.north, bounds.west], [bounds.south, bounds.east], [bounds.north, bounds.east]].map(([lat, lon]) => ({ at: { lat: lat!, lon: lon! }, up: 8 * s, down: 8 * s, side: 8 * s }))] : [mark];
    const keep = start ? [...place, { at: start.at, up: 30 * s, down: 30 * s, side: 150 * s }, { ...place[0]!, side: 190 * s }] : place; const closest = (area ? CLOSEST_AREA_KM : CLOSEST_KM) / s;
    const overview = (center: GeoPoint): MapView => flat ? { camera: wholeWorld(size), padding: { top: 0, right: 0, bottom: 0, left: 0 } } : globeView({ ...GLOBES.whole, start: center }, size);
    // The street's picture keeps its corner: with a face or the flag under it, the map moves to the right.
    const corner = { right: edge.x + (STREET.left + STREET.width + 16) * s, bottom: edge.y + (STREET.top + STREET.height + 16) * s };
    const see = (others: readonly Spot[]): MapView => { const fit = (left?: number) => fitMost(keep, others, box(FREE.bottom, left), size, flat, closest); const view = fit() ?? overview(target.at); if (!picture) return view;
      const covered = [...place, ...others].some(spot => { const { x, y } = onScreen(view, size, flat, spot.at); return x - spot.side < corner.right && y - spot.up < corner.bottom && y > 0 && x > 0; }); return covered ? fit(STREET.left + STREET.width + 30) ?? view : view; };
    const around = (km: number): Spot[] => geoCircle(target.at, km, 8).map(([lon, lat]) => ({ at: { lat, lon }, up: 0, down: 0, side: 0 }));
    if (nobody) { const alone = fitView([...keep, ...around(1100)], box(FREE.bottom), size, flat, closest) ?? overview(target.at); return { from: alone, past: alone, answer: alone, close: alone, number: alone, edge }; }
    const over = turnStart(target.at, pinned.map(entry => entry.pin)); const all = see(spots);
    // Step 3 flies in from a little further out; every face that fits stays on the map (page 74).
    const wider = own.fly === false || start ? all : { ...all, camera: { ...all.camera, zoom: Math.max(flat ? Math.log2(size.width / 512) : 0, all.camera.zoom - .35) } };
    // The number stands on a panel: the place comes up in the middle above it.
    const lat = Math.max(-80, target.at.lat - 14); const wide = bounds ? fitView(place, box(530, 330), size, flat, closest) : null;
    const number = flat ? { camera: flatAt(target.at, 3 + Math.log2(s), size, { x: .5, y: .6 }), padding: { top: 0, right: 0, bottom: 0, left: 0 } } : globeView({ ...GLOBES.large, start: { lat, lon: target.at.lon } }, size);
    const from = fogged ? overview(target.at) : start ? all : overview(eastOf(over, -DRIFT)); const past = fogged ? from : start ? all : overview(eastOf(over, DRIFT));
    return { from, past, answer: wider, close: all, number: wide && wide.camera.zoom < number.camera.zoom ? wide : number, edge };
  }, [size, s, target, pinned, large, area, flat, fogged, nobody, picture, start, own.fly, pin]);
  const settled = !before || reveal.since !== cameIn || reveal.step !== 1 ? 1 : ease(time / SETTLE_S); const counting = count && !nobody ? frame.number : 0;
  const view = useMemo((): MapView | null => { if (!views) return null; const between = (from: MapView, to: MapView, share: number) => viewBetween(from, to, share, cameraBetween);
    const goal = counting > 0 ? between(views.close, views.number, counting) : frame.fly > 0 ? between(views.answer, views.close, frame.fly) : frame.answer > 0 && frame.turn > 0 ? between(views.past, views.answer, frame.turn) : between(views.from, views.past, held && time >= stop ? 1 : frame.drift);
    return settled < 1 ? between(before!, goal, settled) : goal; }, [views, counting, frame.fly, frame.turn, frame.drift, frame.answer, held, time >= stop, settled, before]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useRef<MapView | null>(null); if (view && !hand.held()) shown.current = view; const { current } = shown;
  useEffect(() => { if (ready && view && !hand.held()) ready.jumpTo(view.camera); }, [ready, view]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!target) return null;
  // Nobody's face stands under the title or the row: where the map comes to rest without room for it, it goes.
  const rest = !views ? null : counting > 0 ? 'all' : frame.fly > 0 ? views.close : frame.answer > 0 ? views.answer : null;
  const away = (entry: Pinned) => { if (!rest || !size || !views || hand.held()) return false; if (rest === 'all') return true; const { y } = onScreen(rest, size, flat, entry.pin); const wide = (large.has(entry.id) ? pin : PIN_SMALL) * s; return y - wide * 1.207 < views.edge.y + (FREE.top - 14) * s || y > views.edge.y + (FREE.bottom + 12) * s; };
  const grow = frame.answer > 0 ? frame.turn : 0; const pinOf = (entry: Pinned) => mix(many ? PIN_SMALL : PIN_FIRST, large.has(entry.id) ? pin : PIN_SMALL, grow) / PIN;
  // The best on top of the others.
  const pins: MapPin[] = pinned.map((entry, index) => { const { look } = personOf(state, entry.id); return { id: entry.id, at: entry.pin, color: colours.text, label: '', look, drop: drop(entry, index), scale: pinOf(entry), away: away(entry) }; }).sort((a, b) => Number(large.has(a.id)) - Number(large.has(b.id)) || pinned.findIndex(entry => entry.id === b.id) - pinned.findIndex(entry => entry.id === a.id));
  const leads = frame.ranks > 0; const only = many && leads; const lined = !start && own.lines === false ? [] : pinned.filter(entry => (start || !entry.inside) && (!best || large.has(entry.id)));
  const line = (entry: Pinned): MapPath => { const lead = leads && first.includes(entry) && !start; return { id: entry.id, from: start ? start.at : entry.pin, to: start ? entry.pin : entry.to, color: lead ? colours.accent : colours.text, progress: frame.lines, opacity: (lead ? 1 : only && !first.includes(entry) ? 1 - frame.ranks : .75) * (1 - counting), plain: true, arrow: Boolean(start), width: (lead ? 8 : 5) * s }; };
  const paths = [...lined.map(line).reverse(), ...(start && frame.answer > 0 ? [{ id: 'real', from: start.at, to: target.at, color: colours.accent, progress: frame.answer, opacity: 1, arrow: true, plain: true, width: 12 * s } satisfies MapPath] : [])];
  // An area too small to see from here gets the flag as well.
  const tiny = area && view && size ? (() => { const { west, south, east, north } = mainland(area); const a = onScreen(view, size, flat, { lat: south, lon: west }); const b = onScreen(view, size, flat, { lat: north, lon: east }); return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < 34 * s; })() : false;
  const landed = nobody || fogged ? 1 : frame.answer; const flag = landed > 0 && (!area || tiny) ? { at: target.at, scale: landed } : null;
  const ringKm = views && size && !area && !start && !nobody ? 88 * s * (flat ? 2 * Math.PI * 6371 * Math.cos(target.at.lat * Math.PI / 180) / (512 * 2 ** views.close.camera.zoom) : 2 * Math.PI * 6371 * Math.cos(views.close.camera.center.lat * Math.PI / 180) / (512 * 2 ** views.close.camera.zoom)) : 0;
  const rings = ringKm > 0 && frame.labels > 0 ? [ringKm, ringKm * 2].filter(km => km < 9000).map((km, index) => ({ id: `ring${index}`, points: geoCircle(target.at, km), color: colours.text, width: 3 * s, dots: true, opacity: .35 * frame.labels * (1 - counting) })) : [];

  const title = nobody ? g(start ? 'nobodyAimed' : 'nobodyPinned') : fogged ? g('fogLifts') : frame.answer === 0 ? mapQuestion(stage, state) : counting > 0 && count ? numberTitle(count, count.real, count.scale, language)
    : leads ? closestTitle(rows.map(row => ({ name: row.entrant.name, off: row.off })).sort((a, b) => (a.off ?? Infinity) - (b.off ?? Infinity)), Boolean(start)) : name ? g('hereIs', { name }) : g('hereItIs');
  const names: PlaceName[] = [...(start ? [{ at: start.at, text: geoStartName(start, language), away: target.at, start: true }] : []), ...(name && (start ? frame.answer > 0 : nobody || counting > 0) ? [{ at: target.at, text: name, ...(start && !nobody ? { away: start.at } : { below: nobody ? 84 : -62 }) }] : [])];
  const how = howItWorks('where-in-the-world', settings as Record<string, unknown>, false); const place = geoPlaceLine(stage); const { credit } = streetOf(stage);
  const people = rows.flatMap((row): Counted[] => row.said === null ? [] : [{ entrant: row.entrant, number: row.said }]);
  return <ResultScreen icon={mapIcon(stage)} name={[withRound(stage, how.name), place].filter(Boolean).join(' · ')} title={title} look={{ top: 92, size: 72 }} fresh paused={state.view.status === 'PAUSED'} tint={howTint(how)} className="is-map geo-reveal" hand={hand.take}
    ranking={leads || nobody || reveal.step === 3 ? <><p>{title}</p>{name && <p>{name}</p>}<Ranking entrants={rows.map(row => row.entrant)} value={entrant => rows.find(row => row.entrant === entrant)?.how ?? ''} /></> : <p>{title}</p>}
    under={<div ref={layer} className="mr-map" style={{ '--mr-flag': `${Math.round(mix(nobody ? 84 : 84, 70, nobody ? 0 : frame.fly) * s)}px` } as CSSProperties}>
      {size && view && current && <GameMap view={kind} label={g('screenMapLabel')} interactive={hand.interactive} names={false} pinSize={[PIN * s, PIN * s]} cluster={false} initial={current.camera} viewPadding={current.padding}
        onReady={map => { api.current = map; setReady(map); setBehind(old => old ?? lateStartMs(cameIn, Date.now() + offset)); }}
        fog={fogged ? { clears: [], km: 0, from: { at: target.at, km: reachKm / 0.55 }, onGlobe: settings.map?.fogLines !== false } : null}
        pins={pins} flag={flag} paths={paths} lines={rings} marks={area && landed > 0 ? [{ id: 'answer', outline: area, color: colours.accent, fill: mix(.45, .9, counting) * landed, line: 3 }] : []} />}
      <i className="mr-fade" /><i className="mr-fade is-low" />
      {ready && size && names.length > 0 && <PlaceNames api={ready} size={size} scale={s} names={names} pins={pinned.map(entry => entry.pin)} />}
    </div>}>
    {picture && <figure className="mr-street" style={at(STREET.left, STREET.top, STREET.width, STREET.height)}><img src={picture} alt="" />{credit && <p className="geo-credit">{geoCreditLine(credit)}</p>}</figure>}
    {!nobody && (count ? <CountLine people={people} real={count.real} scale={count.scale} write={value => formatCount(value, count.scale, count.ask, language)} shown={counting} /> : <MapRow entries={rows} shown={frame.ranks} shift={40 * (1 - frame.ranks)} />)}
  </ResultScreen>;
}
const geoStartName = (start: { name: string; names?: Partial<Record<string, string>> | undefined }, language: string) => start.names?.[language] ?? start.name;
