import { useEffect, useMemo, useRef, useState } from 'react';
import './geo.css';
import { borderHalveKm, geoAnswerName, type CountryShape, type GeoAnswer, type GeoOutline, type GeoPoint, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import type { MapLine, MapMark, MapPath } from '../../maps/game-map.js';
import { loadMapShapes, useBorder } from '../../maps/load-shapes.js';
import { mixHex } from '../../presentation/map-colours.js';
import { useStyleColours } from '../../presentation/read-hex.js';
import type { Answer, Stage } from '../../results/model.js';
import type { Spot } from '../../results/map/map-fit.js';
import { PhoneMapResult, PHONE_PIN, type PhoneSpots } from '../../results/map/phone-map.js';
import { seenPart } from '../../results/map/seen-part.js';
import { mainland, type GeoBox } from '../../while-playing/map-camera.js';
import { Spots } from '../../while-playing/map-spots.js';
import { drawnLine, realBorder, useDrawing } from './border-parts.js';
import { countryInSentence } from './country-words.js';
import { PaintTop } from './paint-top.js';
import { playerPin } from './people.js';
import { countryName } from './play-frame.js';
import { tapDots } from './tap-marks.js';
import { borderBox, labelOf, neighboursOf, tapKms } from './tap-scene.js';
import { counts, heatOf, isCountryPlay, phoneWords, type Did } from './tap-words.js';

const NO_ROOM = { left: 0, right: 0, top: 0, bottom: 0, apart: { x: 0, y: 0 } };
const spot = (at: GeoPoint, around: number): Spot => ({ at, up: around, down: around, side: around });
const ends = ({ west, south, east, north }: GeoBox, around: number) => [[south, west], [north, west], [south, east], [north, east]].map(([lat, lon]) => spot({ lat: lat!, lon: lon! }, around));
/** A country with some of its neighbours around it. */
const roomy = ({ west, south, east, north }: GeoBox): GeoBox => { const x = Math.max(1, (east - west) * .25); const y = Math.max(.8, (north - south) * .12); return { west: west - x, east: east + x, south: south - y, north: north + y }; };

/**
 * The phone's result of the map games where countries are tapped or something is drawn (canvas page 74): the answer in the accent
 * colour on your own map with what you did, and one card with your medal, your points and one fact. `place`: your place this round
 * (your team's in a team round).
 */
export function GeoPlayResult({ state, stage, answer, awardMilli, place, label }: { state: RoomSnapshot; stage: Stage; answer: Answer; awardMilli: string | undefined; place: number | null; label: string }) {
  const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en'; const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>; const play = settings.play ?? 'flag'; const root = useRef<HTMLDivElement>(null); const colours = useStyleColours(root);
  const target = answer.geoAnswer as GeoAnswer | undefined; const code = answer.geoCode ?? null; const own = answer.entries.find(entry => entry.playerId === state.selfPlayerId) ?? answer.entries.find(entry => !entry.playerId && entry.geo && entry.teamId && stage.teams?.teams.find(team => team.teamId === entry.teamId)?.memberIds.includes(state.selfPlayerId ?? ''));
  const did: Did = { value: own?.value ?? null, geo: own?.geo ?? null }; const { geo } = did; const me = playerPin(state, state.selfPlayerId);
  const [shapes, setShapes] = useState<CountryShape[] | null>(null); useEffect(() => { let current = true; void loadMapShapes().then(loaded => { if (current) setShapes(loaded.hi.shapes); }).catch(() => undefined); return () => { current = false; }; }, []);
  const outlineOf = (country: string): GeoOutline | undefined => shapes?.find(shape => shape.code === country)?.outline; const neighbours = neighboursOf(code); const codes = stage.minigame?.geoBorder; const pair = useBorder(play === 'border' ? codes : undefined); const drawing = useDrawing(Boolean(pair), 1000);
  const clue = stage.minigame?.geoClue; const area = (play === 'paint' ? clue?.names?.[language] ?? clue?.name : undefined) ?? (target && geoAnswerName(target, language)) ?? ''; const byCode = code && play !== 'hot-cold';
  const words = phoneWords(play, did, byCode ? { name: countryName(code, language), asked: countryInSentence(code, language) } : { name: area, asked: area }, neighbours.length, pair ? borderHalveKm(pair.km) * 7.5 : 0);
  const outline = play === 'paint' ? target && target.kind !== 'spot' ? target.outline : undefined : byCode && play !== 'border' ? outlineOf(code) : undefined; const box = useMemo(() => outline ? mainland(outline) : null, [outline]);

  const pin = isCountryPlay(play) ? geo?.country ? labelOf(geo.country) : null : play === 'hot-cold' ? geo?.probes?.at(-1) ?? null : null; const face: Spot[] = pin ? [{ at: pin, up: PHONE_PIN * 1.207 + 2, down: 5, side: PHONE_PIN / 2 }] : [];
  // What has to be seen: the answer, with what you did beside it when both fit.
  const spots: PhoneSpots | null = play === 'border' ? pair ? { keep: ends(borderBox(pair), 4), others: [], closest: 1 } : null
    : play === 'hot-cold' ? target ? { keep: [spot(target.at, 36), ...(geo?.found ? face : [])], others: [...(geo?.found ? [] : face), ...(geo?.probes ?? []).slice(0, -1).reverse().map(at => spot(at, 20))], closest: 9 } : null
      : box ? { keep: ends(play === 'neighbours' ? roomy(box) : box, play === 'paint' ? 12 : 8), others: face, closest: play === 'neighbours' ? 1.5 : 2, ...(play === 'paint' ? {} : { area: [{ lat: box.south, lon: box.west }, { lat: box.north, lon: box.east }] as [GeoPoint, GeoPoint] }) } : null;
  const solid = (id: string, country: string, color: string, edge = colours.back): MapMark[] => { const shape = outlineOf(country); return shape ? [{ id, outline: shape, color, fill: 1, line: 2.5, edge }] : []; }; const land = (part: number) => mixHex(colours.back, colours.text, part);
  const found = new Set(geo?.picks?.map(pick => pick.code)); const green = mixHex(colours.back, colours.ok, .62);
  const marks = play === 'neighbours' ? [...neighbours.flatMap(country => solid(country, country, found.has(country) ? green : land(.42))), ...(code ? solid('answer', code, colours.accent) : [])]
    : play === 'border' && codes ? [...solid('one', codes[0], land(.38), land(.38)), ...solid('two', codes[1], land(.3), land(.3))] : isCountryPlay(play) && code ? solid('answer', code, colours.accent) : [];
  const lines: MapLine[] = play === 'border' ? [...drawnLine('own', geo?.line, colours.text, { width: 5 }), ...realBorder(pair, colours, 9, 7, drawing)] : [];
  const probes = play === 'hot-cold' ? geo?.probes ?? [] : []; const paths: MapPath[] = target ? tapDots(probes, heatOf(tapKms(probes, target.at)), colours, { line: 5, dot: 30, rim: 5 }, 1) : [];
  const flagAt = play === 'hot-cold' ? geo?.found ? null : target?.at : isCountryPlay(play) || play === 'neighbours' ? code && labelOf(code) || target?.at : null;
  return <div ref={root} className="pm-root">
    <PhoneMapResult state={state} stage={stage} label={label} title={words.title} place={counts(play, did) || Number(awardMilli ?? 0) > 0 ? place : null} earned={BigInt(awardMilli ?? 0)} fact={words.fact} spots={spots}
      map={{ view: play === 'hot-cold' && settings.view !== 'flat' ? 'globe' : 'flat', label: g('screenMapLabel'), pinSize: [PHONE_PIN, PHONE_PIN], names: false, cluster: false, marks, lines, paths, flag: flagAt ? { at: flagAt, scale: 1 } : null,
        pins: pin ? [{ id: 'own', at: pin, color: me.color, label: me.label, look: me.look }] : [], paint: play === 'paint' && geo?.paint?.length ? { dots: geo.paint, color: colours.accent, opacity: .8 } : null }}
      over={(api, { view, size, free, flat }) => <>{play === 'paint' && outline && <PaintTop api={api} outline={outline} colour={colours.text} width={5} />}
        {play === 'border' && codes?.map(country => { const shape = outlineOf(country); const at = shape && seenPart(shape, null, view, size, flat, free); const middle = at && api.unproject(at.x, at.y); return middle ? <Spots key={country} api={api} size={size} at={[middle]} room={NO_ROOM}>{(_, { x, y }) => <b className="geo-map-name" style={{ left: x, top: y }}>{countryName(country, language)}</b>}</Spots> : null; })}</>} />
  </div>;
}
