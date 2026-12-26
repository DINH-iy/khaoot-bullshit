import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { resolveTheme } from '@party/contracts';
import { useLanguage } from '../i18n/language.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { mapColours, type MapColours } from '../presentation/map-colours.js';
import { GlMap } from './gl-map.js';
import { SimpleMap } from './simple-map.js';
import { FogLayer } from './fog.js';
import { HelpLayer } from './help-layer.js';
import { PaintLayer } from './paint.js';
import { loadMapShapes } from './load-shapes.js';
import { loadMapConfig, loadMapLibrary } from './load-map.js';
import { warmUpMap } from './map-pool.js';
import { mapFiles, mapForRound } from './map-files.js';
import type { GameLanguage } from '@party/contracts';
import { EDITOR_COLOURS } from './map-style.js';
import type { MapShapes } from './countries.js';
import type { MapApi, MapProps } from './types.js';
import './map.css';

export * from './types.js';

/** The round (stage run) the maps inside belong to: in a room a round keeps the map it started with (map-files.ts). */
export const MapRoundContext = createContext<string | null>(null);

/**
 * The one map of the map rounds (pages 42, 47, 48), on phones, the shared screen and in the editor. Our own country
 * shapes ship with the app and show at once; on a device with WebGL the detailed map (MapLibre, globe or flat, with
 * OpenStreetMap's detail fading in up close) draws them, else the simple map does, and a whole round plays on either.
 * Its colours come from the game's style (the --m-* variables of themeStyle); the editor uses the app's light colours.
 */
export function GameMap(props: MapProps) {
  const { light = false, pinSize = [28, 40] } = props;
  const frame = useRef<HTMLDivElement>(null);
  const t = useTexts('maps');
  const round = useContext(MapRoundContext);
  // `null`: a round whose map is not decided yet (its files only just started to come in).
  const [kind, setKind] = useState<'gl' | 'simple' | null>(() => !hasWebGl() ? 'simple' : round === null ? 'gl' : null);
  useEffect(() => {
    if (kind !== null || round === null) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const decide = () => { clearTimeout(timer); const map = mapForRound(round); if ('kind' in map) setKind(map.kind); else timer = setTimeout(decide, map.wait); };
    decide(); const stop = mapFiles.subscribe(decide);
    return () => { stop(); clearTimeout(timer); };
  }, [kind, round]);
  const [shapes, setShapes] = useState<{ hi: MapShapes; lo: MapShapes } | null>(null);
  const [failed, setFailed] = useState(false);
  const [credit, setCredit] = useState(false);
  const [colours, setColours] = useState<MapColours | null>(null);
  // The map's own API, for the fog drawn over it (the screen gets the same one through onReady).
  const [api, setApi] = useState<MapApi | null>(null);
  const outerReady = useRef(props.onReady); outerReady.current = props.onReady;
  const onReady = useCallback((ready: MapApi) => { setApi(ready); outerReady.current?.(ready); }, []);
  const language = asGameLanguage(useLanguage()) ?? 'en';

  // Everything at once (preloadMap): the library and the tile settings no longer wait for the shapes.
  useEffect(() => { let current = true; preloadMap(); void loadMapShapes().then(loaded => { if (current) setShapes(loaded); }, () => { if (current) setFailed(true); }); return () => { current = false; }; }, []);
  // The style's map colours, read from the look around the map on every render (a cheap read; it changes with the look).
  useLayoutEffect(() => {
    const next = light || !frame.current ? EDITOR_COLOURS : readColours(frame.current);
    setColours(previous => previous && JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
  });
  // Where the globe is: the sea gradient, the glow and the stars sit behind it (variables, so a moving map costs no render).
  const globeNow = useRef<{ x: number; y: number; r: number } | null>(null);
  const onGlobe = useCallback((globe: { x: number; y: number; r: number } | null) => {
    globeNow.current = globe; const element = frame.current; if (!element) return;
    element.classList.toggle('has-globe', Boolean(globe));
    if (globe) { element.style.setProperty('--geo-globe-x', `${globe.x}px`); element.style.setProperty('--geo-globe-y', `${globe.y}px`); element.style.setProperty('--geo-globe-r', `${globe.r}px`); }
  }, []);
  const onFallback = useCallback(() => setKind('simple'), []);

  // Holding a finger still on the map (onHold): after HOLD_MS without moving, the spot under it; the tap it would end in is dropped.
  const hold = useRef<{ id: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null); const heldAt = useRef(0);
  const holdRef = useRef(props.onHold); holdRef.current = props.onHold;
  const tapRef = useRef(props.onTap); tapRef.current = props.onTap;
  const onTap = useCallback((at: Parameters<NonNullable<MapProps['onTap']>>[0]) => { if (Date.now() - heldAt.current > 500) tapRef.current?.(at); }, []);
  const stopHold = () => { if (hold.current) clearTimeout(hold.current.timer); hold.current = null; };
  const holding = props.onHold ? {
    onPointerDownCapture: (event: React.PointerEvent) => {
      stopHold(); if (!event.isPrimary) return;
      const rect = frame.current!.getBoundingClientRect(); const x = event.clientX - rect.left; const y = event.clientY - rect.top;
      hold.current = { id: event.pointerId, x: event.clientX, y: event.clientY, timer: setTimeout(() => { hold.current = null; const at = api?.unproject(x, y); if (at) { heldAt.current = Date.now(); holdRef.current?.(at); } }, HOLD_MS) };
    },
    onPointerMoveCapture: (event: React.PointerEvent) => { const h = hold.current; if (h && (event.pointerId !== h.id || Math.hypot(event.clientX - h.x, event.clientY - h.y) > 8)) stopHold(); },
    onPointerUpCapture: stopHold, onPointerCancelCapture: stopHold,
  } : {};
  useEffect(() => stopHold, []);

  const renderer = shapes && colours ? { ...props, onReady, shapes, colours, language, onGlobe, onFallback, onCredit: setCredit, ...(props.onTap ? { onTap } : {}) } : null;
  // `data-coming`: the map is not there yet; the room's sounds wait for it (room-extras/when-shown.ts).
  return <div ref={frame} {...holding} data-coming={!api && !failed || undefined} className={`geo-map${light ? ' is-light' : ''}${colours?.glowOn ? ' has-glow' : ''}${colours?.stars ? ' has-stars' : ''}${props.fog ? ' has-fog' : ''}${props.className ? ` ${props.className}` : ''}`}
    style={{ ...props.style, '--geo-pin-far': `${pinSize[0]}px`, '--geo-pin-near': `${pinSize[1]}px`, ...(colours ? { '--geo-sea1': colours.sea1, '--geo-sea2': colours.sea2, '--geo-glow': colours.glow, '--geo-gold': colours.hit, '--geo-gold-ink': colours.hitInk } : {}) } as CSSProperties}>
    <span className="geo-stars" aria-hidden="true" />
    <span className="geo-globe-glow" aria-hidden="true" />
    <span className="geo-globe-sea" aria-hidden="true" />
    {renderer && kind && (kind === 'gl' ? <GlMap key="gl" {...renderer} /> : <SimpleMap key="simple" {...renderer} />)}
    {renderer && props.paint && <PaintLayer api={api} paint={props.paint} />}
    {renderer && props.fog && <FogLayer api={api} fog={props.fog} colour={colours!.fog} light={colours!.light} globe={props.fog.onGlobe ? globeNow : null} />}
    {renderer && props.help && api && <HelpLayer api={api} help={props.help} flat={kind === 'simple' || props.view === 'flat'} lift={props.fog?.lift ?? 0} />}
    {(!renderer || !kind) && !failed && <span className="geo-map-loading" aria-hidden="true" />}
    {failed && <p className="geo-map-failed" role="status"><Icon name="globe" />{t('failed')}</p>}
    {props.children}
    {/* Only on the editor's maps: during a game no credit lies over the map (owner, 25 Dec 2026). */}
    {credit && light && <span className="geo-credit">© OpenStreetMap</span>}
  </div>;
}

/**
 * Starts loading what a map needs (our shapes, and with WebGL the map library and where its tiles come from), all at
 * once and only once per page: called when a map round is coming (the room, during How to play and 3-2-1) and by
 * every map, so the globe is drawn as soon as it shows instead of after one download waits for the other. With
 * `warm` (the room) the map itself is made too, in the game's language.
 */
export function preloadMap(warm?: GameLanguage): void {
  const detailed = hasWebGl();
  if (mapFiles.get().phase === 'none') mapFiles.begin(detailed ? ['library', 'worker', 'shapes'] : ['shapes']);
  if (mapFiles.get().phase === 'loading') void Promise.all([loadMapShapes(), detailed ? loadMapLibrary() : null])
    .then(() => { if (detailed) mapFiles.ready(); else mapFiles.simple(false); }, () => mapFiles.simple(true));
  if (!detailed) return;
  void loadMapConfig();
  // The room also makes the page's map ahead of time, out of sight (map-pool.ts), so play does not wait for it.
  if (warm) warmUpMap(warm);
}

/** *Try again* (the phone's connection sheet): the download starts once more, for the next map round. */
export function retryMap(): void {
  const files = mapFiles.get(); if (files.phase !== 'simple' || !files.retry) return;
  mapFiles.begin(['library', 'worker', 'shapes']); preloadMap();
}

/** How long a finger stays still on the map to point at a spot. */
const HOLD_MS = 600;

let webgl: boolean | null = null;
/** Whether this device can draw the detailed map (old phones and some locked-down browsers cannot). */
function hasWebGl(): boolean {
  if (webgl !== null) return webgl;
  try { const canvas = document.createElement('canvas'); webgl = Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl')); }
  catch { webgl = false; }
  return webgl;
}

/** The look's map colours (themeStyle's --m-* variables), or the standard style's when the map sits outside a look. */
function readColours(element: HTMLElement): MapColours {
  const style = getComputedStyle(element); const read = (name: string) => style.getPropertyValue(name).trim();
  const sea1 = read('--m-sea1');
  if (!/^#[0-9a-f]{6}$/i.test(sea1)) return mapColours(resolveTheme());
  return { light: read('--m-light') === '1', sea1, sea2: read('--m-sea2'), land: read('--m-land'), line: read('--m-line'), glow: read('--m-glow'), hit: read('--m-hit'), hitInk: read('--m-hit-ink'),
    fog: read('--m-fog'), glowOn: read('--m-glow-on') === '1', stars: read('--m-stars') === '1' };
}
