import { COUNTRIES, geoCreditLine, geoNoBorders, type GeoPoint, type RoomSnapshot, type MinigameSettings } from '@party/contracts';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Label, Pic } from '../before-results/parts.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { useLanguage } from '../i18n/language.js';
import { useTexts } from '../i18n/texts.js';
import { GameMap, type MapApi, type MapCamera, type MapMark } from '../maps/game-map.js';
import { useBorder } from '../maps/load-shapes.js';
import { reducedMotion, type Padding } from '../maps/types.js';
import { askedMap } from '../minigames/where-in-the-world/border-parts.js';
import { fogLift, geoMapView, mapHelp, mapNames } from '../minigames/where-in-the-world/map-view.js';
import { streetOf } from '../minigames/where-in-the-world/people.js';
import type { MinigameLive } from '../minigames/shared/minigame-stage.js';
import { Avatar } from '../players/avatar.js';
import type { Stage } from '../results/model.js';
import { u } from '../results/parts.js';
import { boardScale, flatAt, flatBox, globeView, GLOBES, lastView, mainland, rememberView, secondsTurned, shapeBox, turned, wholeWorld, type Size } from './map-camera.js';
import { playText as t } from './words.js';
import './while-playing.css';

// A map round on the shared screen (canvas page 64): the round's real map, globe, photo or street over the whole screen, with
// everything else on top of it. One layer from the first second to the result, so the map never starts again in between.

type Settings = Partial<MinigameSettings<'where-in-the-world'>>;
export const isMapRound = (stage: Stage | null | undefined): boolean => stage?.minigame?.game === 'where-in-the-world';
const settingsOf = (stage: Stage) => (stage.minigame!.settings ?? {}) as Settings;
/** The place itself is the picture: the maker's photo, unless the screen shows the map for it. */
const photoOf = (stage: Stage) => { const { play = 'pin', map } = settingsOf(stage); return play === 'pin' && stage.media?.kind === 'image' && geoMapView(map).screen !== 'map' ? stage.media : null; };

interface Props { stage: Stage; /** The round's own street, which only the round can show. */ live: ReactNode; remaining: number | null; /** Paused: nothing moves. */ held?: boolean; /** Everybody stands beside it (page 63). */ asking?: boolean; /** Who is who, for the faces on the map. */ players: RoomSnapshot['players']; /** Hot and cold: where everybody tapped last, live from the server. */ probes?: MinigameLive['probes'] }
export function MapLayer({ stage, live, remaining: left, held = false, asking = false, players, probes }: Props) {
  // Closed: the fog stays as far as it had lifted.
  const { closing, deadlineAt } = stage; const remaining = closing && deadlineAt ? Math.max(0, Date.parse(deadlineAt) - Date.parse(closing.at)) : left;
  const { play = 'pin' } = settingsOf(stage); const photo = photoOf(stage); const { geoShape, geoFlag, geoCountry } = stage.minigame!; const street = play === 'pin' && Boolean(streetOf(stage).street);
  return <div className={`play-map-layer is-${street ? 'street' : photo ? 'photo' : play}${asking ? ' is-asking' : ''}`}>
    {street ? <div className="play-street">{live}</div> : photo ? <Photo url={photo.url} alt={photo.alt ?? ''} credit={streetOf(stage).credit} /> : play === 'shape' ? <span className="play-sea" /> : <LiveMap key={stage.id} stage={stage} remaining={remaining} held={held} players={players} probes={probes} />}
    <i className="play-fade" />{asking && <i className="play-fade is-side" />}
    {play === 'flag' && geoFlag && <Flag url={geoFlag} />}
    {play === 'shape' && geoShape && <Shape path={geoShape} />}
    {play === 'neighbours' && geoCountry && <CountryTag code={geoCountry} flag={geoFlag} />}
    {play === 'hot-cold' && !asking && <span className="play-heat"><b>{t('cold')}</b><i /><b>{t('hot')}</b></span>}
    {play === 'paint' && !asking && <span className="play-brush"><Pic name="brush" size={84} /></span>}
  </div>;
}

function Photo({ url, alt, credit }: { url: string; alt: string; credit: ReturnType<typeof streetOf>['credit'] }) {
  // A photo about as wide as the screen fills it; a tall one stays whole, over itself out of focus: what is in it is the clue.
  const [whole, setWhole] = useState(false);
  return <><img className="play-photo is-behind" src={url} alt="" /><img className={`play-photo${whole ? ' is-whole' : ''}`} src={url} alt={alt} onLoad={event => { const { naturalWidth, naturalHeight } = event.currentTarget; const wide = naturalWidth / Math.max(1, naturalHeight); setWhole(wide < 1.3 || wide > 2.4); }} />
    {credit && <p className="geo-credit">{geoCreditLine(credit)}</p>}</>;
}
/** As large as fits in its room, in the flag's own proportions. */
function Flag({ url }: { url: string }) {
  const [wide, setWide] = useState(1.5); const width = Math.min(600, 400 * wide);
  return <span className="play-flag"><img src={url} alt="" style={{ width: u(width), height: u(width / wide) }} onLoad={event => { const { naturalWidth, naturalHeight } = event.currentTarget; if (naturalWidth && naturalHeight) setWide(naturalWidth / naturalHeight); }} /></span>;
}
/** Neighbours: which country, by its flag and name only. Where it is, is for the players to find. */
function CountryTag({ code, flag }: { code: string; flag: string | undefined }) {
  const language = (asGameLanguage(useLanguage()) ?? 'en') as 'en';
  return <b className="play-name play-country">{flag && <img src={flag} alt="" />}<Label text={nameOf(code, language)} width={520} height={56} size={41} /></b>;
}
function Shape({ path }: { path: string }) {
  const box = useMemo(() => shapeBox(path), [path]);
  return <svg className="play-shape" viewBox={box ? `${box.west} ${box.south} ${box.east - box.west} ${box.north - box.south}` : '0 0 1000 1000'} aria-hidden="true"><path d={path} /></svg>;
}

/** The style's own colours as the map can draw them. */
const readHex = (element: HTMLElement, name: string, or: string) => { const value = getComputedStyle(element).getPropertyValue(name).trim(); return /^#[0-9a-f]{6}/i.test(value) ? value.slice(0, 7) : /^#[0-9a-f]{3}$/i.test(value) ? `#${[...value.slice(1)].map(part => part + part).join('')}` : or; };
const labelOf = (code: string) => COUNTRIES.find(country => country.code === code)?.label ?? null;
const nameOf = (code: string, language: 'en') => { const country = COUNTRIES.find(entry => entry.code === code); return country?.names[language] ?? country?.names.en ?? code; };
const NONE: Padding = { top: 0, right: 0, bottom: 0, left: 0 };

function LiveMap({ stage, remaining, held, players, probes }: { stage: Stage; remaining: number | null; held: boolean } & Pick<Props, 'players' | 'probes'>) {
  const g = useTexts('where-in-the-world'); const language = (asGameLanguage(useLanguage()) ?? 'en') as 'en'; const root = useRef<HTMLDivElement>(null); const minigame = stage.minigame!;
  const settings = settingsOf(stage); const { play = 'pin', start, count } = settings; const [size, setSize] = useState<Size | null>(null); const [api, setApi] = useState<MapApi | null>(null); const [colours, setColours] = useState({ accent: '#ff7a55' });
  useLayoutEffect(() => { const element = root.current!; const measure = () => { const { clientWidth: width, clientHeight: height } = element; if (width && height) setSize(old => old?.width === width && old.height === height ? old : { width, height }); };
    measure(); const observer = new ResizeObserver(measure); observer.observe(element); return () => observer.disconnect(); }, []);
  useLayoutEffect(() => { const next = { accent: readHex(root.current!, '--r-accent', '#ff7a55') }; setColours(old => old.accent === next.accent ? old : next); });

  // The two countries of a border come from the app's own shapes; the server sends them because they are the question.
  const codes = play === 'border' ? minigame.geoBorder : undefined; const pair = useBorder(codes);
  const globe = play === 'flag' || play === 'hot-cold' || play === 'neighbours' || (play === 'pin' && settings.view !== 'flat'); const waits = Boolean(codes && !pair);
  const view = useMemo((): { camera: MapCamera; padding: Padding } | null => {
    if (!size || waits) return null; const flat = (camera: MapCamera) => ({ camera, padding: NONE });
    if (globe) return globeView(play === 'flag' ? GLOBES.beside : count ? GLOBES.large : GLOBES.whole, size);
    if (pair) {
      // Both countries whole; beside one as large as Russia only the part around the other.
      const both = mainland(pair.outline); const [low, high] = pair.frame;
      return flat(flatBox(both.east - both.west > 60 ? { west: low.lon, south: low.lat, east: high.lon, north: high.lat } : both, size, 6.5));
    }
    // Always in the middle: where the city stands on the screen must not say which way to look.
    if (play === 'compass' && start) return flat(flatAt(start.at, 4.4 + Math.log2(boardScale(size)), size, { x: .5, y: .54 }));
    return flat(wholeWorld(size));
  }, [size, waits, globe, play, count, pair, start]);

  // The globe turns on and on: it starts at the same spot for every place and stops nowhere by itself. The simple map stands still.
  // After the stamp (page 63) it goes on from where it was.
  const seconds = useRef<number | null>(null); if (seconds.current === null && view) { const before = lastView(stage.id); seconds.current = before && !before.flat ? secondsTurned(view.camera.center, before.center) : 0; }
  useEffect(() => {
    if (!api || !view) return; const place = () => { const camera = globe ? { ...view.camera, center: turned(view.camera.center, seconds.current ?? 0) } : view.camera; api.jumpTo(camera); rememberView(stage.id, { ...camera, padding: view.padding, flat: !globe }); };
    place(); if (!globe || held || reducedMotion() || !root.current?.querySelector('.maplibregl-canvas')) return;
    let frame = 0; let before = performance.now(); let slow = 0;
    // A screen that cannot draw it smoothly gets a globe that stands still: the time and the players come first.
    const step = (now: number) => { if (now - before < 32) { frame = requestAnimationFrame(step); return; } slow = now - before > 150 ? slow + 1 : 0; if (slow > 6) return; frame = requestAnimationFrame(step); seconds.current = (seconds.current ?? 0) + Math.min(.25, (now - before) / 1000); before = now; place(); };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [api, view, globe, held, stage.id]);

  const look = geoMapView(play === 'compass' && settings.rules?.compassOnly ? { ...settings.map, see: 'blind' } : settings.map); const marks: MapMark[] = pair ? [{ id: 'pair', outline: pair.outline, color: colours.accent, fill: 1, line: 0 }] : [];
  const names = codes ?? [];
  return <div ref={root} className="play-map">
    {view && <GameMap view={globe ? 'globe' : 'flat'} label={g('mapLabel')} interactive={false} initial={view.camera} viewPadding={view.padding} cluster={false} marks={marks} onReady={setApi}
      {...(codes ? askedColours(pair) : { names: mapNames(settings.map, minigame) })} {...(geoNoBorders(play, settings.map) ? { see: 'coast' as const } : play === 'pin' || play === 'compass' ? { see: look.see } : {})}
      fog={play === 'pin' && look.see === 'fog' ? { clears: [], km: look.fogKm, lift: look.fogLifts ? fogLift(minigame.startsAt, stage.deadlineAt, remaining) : 0, onGlobe: look.fogLines } : null}
      help={play === 'pin' || (play === 'compass' && look.see === 'blind') ? mapHelp(look, { scale: false, compassOnly: play === 'compass' && settings.rules?.compassOnly }) : null} />}
    {api && play === 'hot-cold' && probes?.stageRunId === stage.id && <Taps api={api} players={players} taps={probes.taps} />}
    {api && size && <Spots api={api} size={size} at={play === 'compass' && start ? [start.at] : names.flatMap(entry => labelOf(entry) ?? [])}>{(index, place) => play === 'compass'
      ? <span className="play-dial" style={{ left: place.x, top: place.y }}><svg viewBox="-170 -170 340 340" aria-hidden="true"><circle r="150" /><path d="M0 -26V-128M-26 -102L0 -132L26 -102" /><circle className="is-here" r="18" /></svg><b className="play-name"><Label text={start!.names?.[language] ?? start!.name} width={540} height={46} size={34} /></b></span>
      : <b className="play-name" style={{ left: place.x, top: place.y }}><Label text={nameOf(names[index]!, language)} width={440} height={52} size={41} /></b>}</Spots>}
  </div>;
}
/**
 * Hot and cold: everybody's face where they tapped last, without a word or a colour for how warm it is. Whoever found the place
 * is off the map (the server does not send that tap): it would show the place. Moved without React, the globe turns under them.
 */
function Taps({ api, players, taps }: { api: MapApi; players: Props['players']; taps: NonNullable<NonNullable<Props['probes']>['taps']> }) {
  const shown = players.flatMap(player => { const tap = taps[player.id]; return tap?.at && !tap.found ? [{ player, at: tap.at }] : []; }); const faces = useRef(new Map<string, HTMLElement>()); const latest = useRef(shown); latest.current = shown;
  const place = useRef(() => { for (const { player, at } of latest.current) { const face = faces.current.get(player.id); if (!face) continue; const { x, y, visible } = api.project(at); face.style.transform = `translate(${x}px, ${y}px)`; face.style.visibility = visible ? 'visible' : 'hidden'; } });
  useLayoutEffect(() => { place.current(); }); useEffect(() => api.onMove(() => place.current()), [api]);
  const size = players.length > 16 ? 50 : 68;
  return <>{shown.map(({ player }) => <span key={player.id} className="play-tap" ref={element => { if (element) faces.current.set(player.id, element); else faces.current.delete(player.id); }}><i style={{ width: u(size), height: u(size) }}><Avatar look={player.look} size={size} /></i></span>)}</>;
}
/** Draw the border: every border except the one that is asked. Its two countries are one shape in one colour. */
const askedColours = (pair: ReturnType<typeof useBorder>) => { const { names, borders } = askedMap(pair); return { names, borders }; };

/** Things that lie on a spot of the map, kept inside the free part of the screen and off each other. */
function Spots({ api, size, at, children }: { api: MapApi; size: Size; at: GeoPoint[]; children: (index: number, place: { x: number; y: number }) => ReactNode }) {
  const [, moved] = useState(0); useEffect(() => { moved(count => count + 1); return api.onMove(() => moved(count => count + 1)); }, [api]);
  const s = boardScale(size); const inside = (value: number, from: number, to: number) => Math.max(from, Math.min(to, value));
  const places = at.map(point => { const { x, y } = api.project(point); return { x: at.length > 1 ? inside(x, 200 * s, size.width - 200 * s) : x, y: at.length > 1 ? inside(y, 270 * s, size.height - 80 * s) : y }; });
  if (places.length === 2 && Math.abs(places[0]!.y - places[1]!.y) < 76 * s && Math.abs(places[0]!.x - places[1]!.x) < 340 * s) { const [a, b] = places as [typeof places[0], typeof places[0]]; const middle = inside((a!.y + b!.y) / 2, 310 * s, size.height - 120 * s); const up = a!.y <= b!.y ? -1 : 1; a!.y = middle + up * 40 * s; b!.y = middle - up * 40 * s; }
  return <>{places.map((place, index) => <span key={index}>{children(index, place)}</span>)}</>;
}
