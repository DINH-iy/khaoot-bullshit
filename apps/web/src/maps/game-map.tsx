import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { resolveTheme } from '@party/contracts';
import { useLanguage } from '../i18n/language.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { mapColours, type MapColours } from '../presentation/map-colours.js';
import { GlMap } from './gl-map.js';
import { SimpleMap } from './simple-map.js';
import { loadMapShapes } from './load-shapes.js';
import { EDITOR_COLOURS } from './map-style.js';
import type { MapShapes } from './countries.js';
import type { MapProps } from './types.js';
import './map.css';

export * from './types.js';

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
  const [kind, setKind] = useState<'gl' | 'simple'>(() => hasWebGl() ? 'gl' : 'simple');
  const [shapes, setShapes] = useState<{ hi: MapShapes; lo: MapShapes } | null>(null);
  const [failed, setFailed] = useState(false);
  const [credit, setCredit] = useState(false);
  const [colours, setColours] = useState<MapColours | null>(null);
  const language = asGameLanguage(useLanguage()) ?? 'en';

  useEffect(() => { let current = true; void loadMapShapes().then(loaded => { if (current) setShapes(loaded); }, () => { if (current) setFailed(true); }); return () => { current = false; }; }, []);
  // The style's map colours, read from the look around the map on every render (a cheap read; it changes with the look).
  useLayoutEffect(() => {
    const next = light || !frame.current ? EDITOR_COLOURS : readColours(frame.current);
    setColours(previous => previous && JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
  });
  // Where the globe is: the sea gradient, the glow and the stars sit behind it (variables, so a moving map costs no render).
  const onGlobe = useCallback((globe: { x: number; y: number; r: number } | null) => {
    const element = frame.current; if (!element) return;
    element.classList.toggle('has-globe', Boolean(globe));
    if (globe) { element.style.setProperty('--geo-globe-x', `${globe.x}px`); element.style.setProperty('--geo-globe-y', `${globe.y}px`); element.style.setProperty('--geo-globe-r', `${globe.r}px`); }
  }, []);
  const onFallback = useCallback(() => setKind('simple'), []);

  const renderer = shapes && colours ? { ...props, shapes, colours, language, onGlobe, onFallback, onCredit: setCredit } : null;
  return <div ref={frame} className={`geo-map${light ? ' is-light' : ''}${colours?.glowOn ? ' has-glow' : ''}${colours?.stars ? ' has-stars' : ''}${props.className ? ` ${props.className}` : ''}`}
    style={{ '--geo-pin-far': `${pinSize[0]}px`, '--geo-pin-near': `${pinSize[1]}px`, ...(colours ? { '--geo-sea1': colours.sea1, '--geo-sea2': colours.sea2, '--geo-glow': colours.glow, '--geo-gold': colours.hit, '--geo-gold-ink': colours.hitInk } : {}) } as CSSProperties}>
    <span className="geo-stars" aria-hidden="true" />
    <span className="geo-globe-glow" aria-hidden="true" />
    <span className="geo-globe-sea" aria-hidden="true" />
    {renderer && (kind === 'gl' ? <GlMap key="gl" {...renderer} /> : <SimpleMap key="simple" {...renderer} />)}
    {!renderer && !failed && <span className="geo-map-loading" aria-hidden="true" />}
    {failed && <p className="geo-map-failed" role="status"><Icon name="globe" />{t('failed')}</p>}
    {props.children}
    {credit && <span className="geo-credit">© OpenStreetMap</span>}
  </div>;
}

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
