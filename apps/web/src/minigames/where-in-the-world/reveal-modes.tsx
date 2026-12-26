import { useEffect, useMemo, useRef, useState } from 'react';
import './geo.css';
import { COUNTRIES, geoRule, type CountryShape, type GeoAnswer, type GeoPlayValue, type GeoPoint, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { Avatar } from '../../players/avatar.js';
import { GameMap, type MapApi, type MapCamera, type MapMark, type MapPin, type MapTag } from '../../maps/game-map.js';
import { loadMapShapes, useBorder } from '../../maps/load-shapes.js';
import { geoKm, geoPoints, playerPin } from './people.js';
import { useHostTurn, type TurnLink } from './host-turn.js';
import { lastView } from '../../while-playing/map-camera.js';
import { useScreenBleed } from './screen-bleed.js';
import { drawnLine, pairMarks, realBorder, useDrawing } from './border-parts.js';
import { PLAY_COLORS } from './play-colors.js';
import { mapTitle, MapTitle, RankPoints } from './reveal-title.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;
interface Row { id: string; name: string; look: RoomSnapshot['players'][number]['look']; color: string; label: string; geo: GeoPlayValue | null; points: bigint; value: number | null }
const RANK_ROWS = 9;
const PAINT_EACH_MS = 4000;
/** How long the camera stays on the answer before it widens to show everyone's answers. */
const REVEAL_HOLD_MS = 1500;

const countryName = (code: string, language: string) => { const info = COUNTRIES.find(country => country.code === code); return info ? info.names[language as 'en'] ?? info.names.en : code; };
const labelOf = (code: string): GeoPoint | null => COUNTRIES.find(country => country.code === code)?.label ?? null;

/**
 * The shared screen's reveal of the other map games (page 44, boards 03, 04, 09, 13): the answer in gold on the map,
 * everyone's answers on it, the answer's name top left and the ranked list right. Whose flag? / shape?: the faces on
 * the countries they tapped. Neighbours: every neighbour green with how many found it (“Luxembourg 3/9”). Hot & cold:
 * the hidden city and everyone's last tap. Paint it: the gold area with one painting at a time over it. Draw the border:
 * everyone's lines in their colours, then the real border draws itself in gold.
 */
export function GeoPlayReveal({ state, stage, answer, offset, link }: { state: RoomSnapshot; stage: Stage; answer: Answer; offset: number; link?: TurnLink | undefined }) {
  const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>;
  const play = settings.play ?? 'flag';
  const target = answer.geoAnswer as GeoAnswer | undefined;
  const code = answer.geoCode ?? null;
  const [shapes, setShapes] = useState<CountryShape[] | null>(null);
  useEffect(() => { let current = true; void loadMapShapes().then(loaded => { if (current) setShapes(loaded.hi.shapes); }).catch(() => undefined); return () => { current = false; }; }, []);
  const shapeOf = (country: string) => shapes?.find(shape => shape.code === country);

  const rows = useMemo<Row[]>(() => {
    const points = new Map<string, bigint>();
    for (const award of stage.reveal?.awards ?? []) points.set(award.playerId, (points.get(award.playerId) ?? 0n) + BigInt(award.amountMilli));
    const seen = new Set<string>();
    const played = answer.entries.filter(entry => entry.playerId).map(entry => { seen.add(entry.playerId!); const person = playerPin(state, entry.playerId);
      return { id: entry.playerId!, name: person.name, look: person.look, color: person.color, label: person.label, geo: entry.geo ?? null, points: points.get(entry.playerId!) ?? 0n, value: entry.value }; });
    const rest = state.players.filter(player => !seen.has(player.id)).map(player => { const person = playerPin(state, player.id);
      return { id: player.id, name: person.name, look: person.look, color: person.color, label: person.label, geo: null, points: 0n, value: null }; });
    return [...played.sort((a, b) => Number(b.points - a.points) || (a.value ?? 999) - (b.value ?? 999) || a.name.localeCompare(b.name)), ...rest];
  }, [answer.entries, stage.reveal?.awards, state.players]);

  // Neighbours: how many found each neighbour (the tags), and the one most missed (the foot line).
  const neighbours = useMemo(() => code ? COUNTRIES.find(country => country.code === code)?.neighbours ?? [] : [], [code]);
  const players = rows.filter(row => row.geo).length;
  const foundBy = new Map(neighbours.map(neighbour => [neighbour, rows.filter(row => row.geo?.picks?.some(pick => pick.code === neighbour)).length]));
  const missed = neighbours.length ? [...neighbours].sort((a, b) => foundBy.get(a)! - foundBy.get(b)!)[0]! : null;

  // Paint it: one painting at a time, best first, the same on every screen (counted from when the reveal began).
  const painted = rows.filter(row => row.geo?.paint?.length);
  const since = stage.geoReveal?.since ? Date.parse(stage.geoReveal.since) : null;
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => { if (play !== 'paint' || painted.length < 2) return; const timer = setInterval(() => setNow(Date.now() + offset), 500); return () => clearInterval(timer); }, [play, painted.length, offset]);
  const shownPainting = painted.length ? painted[Math.floor(Math.max(0, now - (since ?? now)) / PAINT_EACH_MS) % painted.length]! : null;

  const codes = stage.minigame?.geoBorder; const pair = useBorder(play === 'border' ? codes : undefined); const drawing = useDrawing(Boolean(pair), 2600);
  const marks: MapMark[] = pairMarks(pair); const pins: MapPin[] = []; const tags: MapTag[] = [];
  const answerShape = code ? shapeOf(code) : undefined;
  if (play === 'flag' || play === 'shape' || play === 'neighbours') {
    if (answerShape) marks.push({ id: 'answer', outline: answerShape.outline, color: PLAY_COLORS.gold, fill: 0.35, line: 3 });
  }
  if (play === 'flag' || play === 'shape') {
    const picked = new Set(rows.flatMap(row => row.geo?.country && row.geo.country !== code ? [row.geo.country] : []));
    for (const country of picked) { const shape = shapeOf(country); if (shape) marks.push({ id: `pick:${country}`, outline: shape.outline, color: '#A78BFA', fill: 0.08, line: 1.2 }); }
    for (const row of rows) { const at = row.geo?.country ? labelOf(row.geo.country) : null; if (at) pins.push({ id: row.id, at, color: row.color, label: row.label }); }
  }
  if (play === 'neighbours') for (const neighbour of neighbours) {
    const shape = shapeOf(neighbour); if (shape) marks.push({ id: neighbour, outline: shape.outline, color: PLAY_COLORS.right, fill: 0.4, line: 1.5 });
    const at = labelOf(neighbour); if (at) tags.push({ id: neighbour, at, text: countryName(neighbour, language), points: `${foundBy.get(neighbour) ?? 0}/${players}`, opacity: 1 });
  }
  if (play === 'hot-cold') for (const row of rows) {
    const last = row.geo?.probes?.at(-1); if (last && !row.geo?.found) pins.push({ id: row.id, at: last, color: row.color, label: row.label });
  }

  // The camera: the answer and what was tapped around it, left of the ranked list.
  const { card, bleed, box } = useScreenBleed(); const [before] = useState(() => { const seen = lastView(stage.id); return seen?.flat ? seen : null; });
  const api = useRef<MapApi | null>(null); const [ready, setReady] = useState(false);
  const hand = useHostTurn({ host: state.role === 'host', stageRunId: stage.id, since: stage.reveal?.at ?? '', link, api, ready, height: box.height });
  const focus = useMemo<GeoPoint[]>(() => {
    const corners = (shape: CountryShape | undefined) => shape && shape.box[2] - shape.box[0] < 180 ? [{ lat: shape.box[1], lon: shape.box[0] }, { lat: shape.box[3], lon: shape.box[2] }] : [];
    if (play === 'border') return pair ? [...pair.frame] : [];
    if (play === 'neighbours') return [...corners(answerShape), ...neighbours.flatMap(neighbour => corners(shapeOf(neighbour)))];
    if (play === 'paint' && target && target.kind !== 'spot') { const rings = target.outline.type === 'Polygon' ? target.outline.coordinates : target.outline.coordinates.flat(); return rings.flat().filter((_, index) => index % 8 === 0).map(([lon, lat]) => ({ lat: lat!, lon: lon! })); }
    const near = pins.map(pin => pin.at).filter(at => !target || Math.abs(at.lat - target.at.lat) < 30 && Math.abs(at.lon - target.at.lon) < 40);
    return [...corners(answerShape), ...(target ? [target.at] : []), ...near];
  }, [play, Boolean(shapes), answerShape, target, pins.length, pair]);
  // From the whole world it flies in to the answer close up, holds there, then widens just enough for everyone's answers.
  const answerBox = useMemo<GeoPoint[]>(() => answerShape && answerShape.box[2] - answerShape.box[0] < 180
    ? [{ lat: answerShape.box[1], lon: answerShape.box[0] }, { lat: answerShape.box[3], lon: answerShape.box[2] }] : target ? [target.at] : [], [answerShape, target]);
  // The sequence runs once; a resize or late data during the close-up only updates where the camera widens to.
  const phase = useRef<'start' | 'close' | 'done'>('start'); const widenTo = useRef<MapCamera | null>(null); const widen = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (widen.current) clearTimeout(widen.current); }, []);
  useEffect(() => {
    const countries = play === 'flag' || play === 'shape' || play === 'neighbours';
    if (hand.held()) return;
    if (!ready || !api.current || !box.height || !focus.length || countries && code && !shapes) return;
    const padding = { top: Math.round(box.height * 0.22), right: Math.min(380, Math.round(box.width * 0.3)), bottom: Math.round(box.height * 0.14), left: Math.round(box.width * 0.06) };
    const all = api.current.cameraFor(focus, padding, play === 'hot-cold' ? 5 : play === 'border' ? 8 : 7); if (!all) return;
    widenTo.current = all;
    if (phase.current === 'close') return;
    const close = phase.current === 'start' && countries ? api.current.cameraFor(answerBox, padding, 6) : null;
    if (!close) { phase.current = 'done'; api.current.flyTo(all, 1600); return; }
    phase.current = 'close'; api.current.flyTo(close, 2600);
    widen.current = setTimeout(() => { phase.current = 'done'; if (hand.held()) return; const to = widenTo.current;
      if (to && Math.abs(to.zoom - close.zoom) >= 0.3) api.current?.flyTo(to, 1400); }, 2600 + REVEAL_HOLD_MS);
  }, [ready, box.width, box.height, focus, answerBox, Boolean(shapes)]);

  const name = play === 'border' && codes ? codes.map(one => countryName(one, language)).join(' | ') : code ? countryName(code, language) : target?.names?.[language] ?? target?.name ?? g('theAnswer');
  const title = play === 'neighbours' ? g('revealNeighboursTitle', { country: name }) : name;
  const sub = play === 'neighbours' ? g('revealNeighboursSub') : play === 'hot-cold' ? g('revealHotSub') : play === 'paint' ? g('revealPaintSub') : play === 'border' ? g('revealBorderSub') : g('wasAnswer');
  const near = geoRule(settings.rules, 'near');
  const chip = play === 'neighbours' ? g('revealCountries', { count: neighbours.length }) : play === 'paint' ? g('revealPaintChip') : play === 'border' ? g('revealBorderChip') : play === 'hot-cold' ? g('revealHotChip') : near ? g('revealNextDoor') : null;
  const foot = play === 'flag' || play === 'shape' ? g('revealCountryFoot', { near, two: Math.round(near * 5 / 7) })
    : play === 'neighbours' && missed && players ? g('revealMissed', { country: countryName(missed, language) })
      : play === 'paint' && shownPainting ? g('revealShowing', { name: shownPainting.name }) : null;
  const line = (row: Row): string => {
    const geo = row.geo; if (!geo) return g('noAnswer');
    if (play === 'flag' || play === 'shape') {
      if (!geo.country) return g('noAnswer');
      const steps = geo.steps ?? 99; const where = countryName(geo.country, language);
      return `${where} · ${g(steps === 0 ? 'stepsRight' : steps === 1 ? 'stepsNext' : steps < 99 ? 'stepsAway' : 'stepsFar', { count: steps })}`;
    }
    if (play === 'neighbours') return [g('foundOf', { found: geo.right ?? 0, total: geo.total ?? neighbours.length }), geo.wrong ? g('wrongCount', { count: geo.wrong }) : ''].filter(Boolean).join(' · ');
    if (play === 'hot-cold') return geo.found ? (geo.taps === 1 ? g('playHotFoundOne') : g('playHotFound', { count: geo.taps ?? 0 })) : g('hotNotFound', { count: geo.probes?.length ?? 0 });
    if (play === 'border') return geo.line?.length && row.value !== null ? g('kmOff', { distance: geoKm(row.value) }) : g('noAnswer');
    if (play === 'paint') return [g('paintRight', { share: Math.round((geo.share ?? 0) / 10) }), geo.outside ? g('paintOutside', { share: Math.round(geo.outside / 10) }) : '',
      shownPainting?.id === row.id && painted.length > 1 ? g('paintThisOne') : ''].filter(Boolean).join(' · ');
    return '';
  };
  const shown = rows.length > RANK_ROWS ? rows.slice(0, RANK_ROWS - 1) : rows; const more = rows.length - shown.length;
  const flag = (play === 'flag' || play === 'neighbours') && stage.minigame?.geoFlag;
  return <section ref={card} className="results-card mg-results-board geo-reveal geo-play-reveal" aria-label={g('screenMapLabel')} {...hand.take}>
    <GameMap view="flat" label={g('screenMapLabel')} interactive={hand.interactive} names={false} pinSize={[28, 34]} style={bleed} initial={before ?? { center: { lat: 20, lon: target?.at.lon ?? 10 }, zoom: 1.4 }}
      onReady={map => { api.current = map; setReady(true); }} cluster={{}} marks={marks}
      lines={play === 'border' ? [...rows.flatMap(row => drawnLine(row.id, row.geo?.line, row.color, { width: 4, opacity: rows.length > 12 ? 0.45 : 0.85 })), ...realBorder(pair, 7, drawing)] : []} pins={pins} tags={tags}
      flag={play === 'hot-cold' && target ? { at: target.at, scale: 1 } : null}
      rings={play === 'hot-cold' && target ? { center: target.at, opacity: 0.8, km: [geoRule(settings.rules, 'within')], color: PLAY_COLORS.gold } : null}
      area={play === 'paint' && target && target.kind !== 'spot' ? target.outline : null}
      paint={play === 'paint' && shownPainting?.geo?.paint ? { dots: shownPainting.geo.paint, color: shownPainting.color, opacity: 0.75 } : null} />
    <div className="geo-reveal-title is-stacked is-ranked">
      <MapTitle text={mapTitle(rows.map(row => ({ name: row.name, rank: row.geo ? `${row.points}:${row.value}` : null })), (play === 'flag' || play === 'shape') && rows[0]?.geo?.steps === 0)} /><span>{title}{play === 'flag' || play === 'shape' ? ' ' : ' · '}{sub}</span>
      {flag && play === 'flag' && <img className="geo-reveal-flag" src={flag} alt="" />}
      {play === 'shape' && stage.minigame?.geoShape && <svg className="geo-reveal-shape" viewBox="0 0 1000 1000" aria-hidden="true"><path d={stage.minigame.geoShape} /></svg>}
    </div>
    {chip && <p className="geo-reveal-chip">{chip}</p>}
    <ol className="geo-ranks">
      {shown.map((row, index) => <li key={row.id} className={index === 0 && row.points > 0n ? 'is-first' : undefined}>
        <span className="geo-rank-number">{row.geo ? index + 1 : '–'}</span><Avatar look={row.look} size={30} />
        <span className="geo-rank-who"><strong>{row.name}</strong><span>{line(row)}</span></span>
        <RankPoints text={geoPoints(row.points)} /></li>)}
      {more > 0 && <li className="geo-rank-more">{g('rankMore', { count: more })}</li>}
    </ol>
    {foot && <div className="geo-reveal-foot"><p className="geo-area-chip">{foot}</p></div>}
  </section>;
}
