import type { Map as MapLibreMap } from 'maplibre-gl';
import type { GameLanguage, MapConfig } from '@party/contracts';
import type { MapColours } from '../presentation/map-colours.js';
import type { MapShapes } from './countries.js';
import { loadMapConfig, loadMapLibrary, type MapLibre } from './load-map.js';
import { loadMapShapes } from './load-shapes.js';
import { EDITOR_COLOURS, mapStyle } from './map-style.js';
import { WORLD_ZOOM, type MapDetail } from './types.js';

/**
 * One detailed map kept per page and used again. Making a map is the expensive part (a WebGL context, its shaders,
 * our land and borders handed to the map's worker): measured on the test bench, four phones making theirs as play
 * started froze the page for up to 2 s and drew the globes one by one. So a page keeps the map it made when a map
 * leaves the screen (guessing → the result → the next place), and a room with a map round makes it in the lobby,
 * out of sight, while nobody is playing yet (warmUpMap). A second map on screen at the same time gets a map of its own.
 */
export interface PooledMap {
  map: MapLibreMap; lib: MapLibre;
  /** The element the map draws in: moved into the map that uses it, taken out again when that map goes. */
  element: HTMLDivElement;
  /** The style has been read (our layers can be added); its outside sources may still be loading. */
  styled: boolean;
  /** How far the outside detail got: kept, so a map used again does not ask for it again. */
  detail: MapDetail;
  language: GameLanguage;
  lost: boolean;
}

let spare: PooledMap | null = null;
let warming = false;

export interface MapInput { config: MapConfig | null; colours: MapColours; language: GameLanguage; shapes: MapShapes; globe: boolean }

/** A new map in its own element (not yet on the page). Interactive from the start: a map that is not turns its handlers off. */
export function makeMap(lib: MapLibre, input: MapInput): PooledMap {
  const element = document.createElement('div'); element.className = 'geo-map-gl';
  const map = new lib.Map({ container: element, style: mapStyle(input), center: [10, 22], zoom: WORLD_ZOOM.phone, attributionControl: false, interactive: true,
    dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: false, maxPitch: 0, minZoom: 0, maxZoom: 18, fadeDuration: 150 });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  const entry: PooledMap = { map, lib, element, styled: false, detail: 'idle', language: input.language, lost: false };
  // Our layers need only the style itself, not the outside detail's description (`load` waits for that too).
  map.once('style.load', () => { entry.styled = true; });
  map.on('webglcontextlost', () => { entry.lost = true; if (spare === entry) { spare = null; map.remove(); } });
  return entry;
}

/** The page's spare map, if it has one that still works. */
export function takeMap(): PooledMap | null {
  const entry = spare; spare = null;
  if (entry?.lost) { entry.map.remove(); return null; }
  return entry;
}

/** A map that left the screen: kept as the spare (taken off the page), or removed when there already is one. */
export function giveBack(entry: PooledMap): void {
  if (entry.lost || spare) { entry.map.remove(); return; }
  entry.element.remove(); spare = entry;
}

/**
 * Makes the page's map ahead of time, out of sight (a room with a map round, in the lobby): when the page is idle,
 * a little later on each phone (the test bench's phones share one page's time), and only when no map is on screen.
 */
export function warmUpMap(language: GameLanguage): void {
  if (spare || warming || document.querySelector('.geo-map-gl')) return;
  warming = true;
  const idle = (run: () => void) => 'requestIdleCallback' in window ? window.requestIdleCallback(run, { timeout: 4000 }) : setTimeout(run, 200);
  void Promise.all([loadMapLibrary(), loadMapConfig(), loadMapShapes()]).then(([lib, config, shapes]) => new Promise<void>(done => {
    setTimeout(() => idle(() => {
      // A map came on screen meanwhile: it made its own, so there is nothing to warm up.
      if (spare || document.querySelector('.geo-map-gl')) { done(); return; }
      let entry: PooledMap;
      try { entry = makeMap(lib, { config, colours: EDITOR_COLOURS, language, shapes: shapes.hi, globe: true }); } catch { done(); return; }
      const holder = document.createElement('div'); holder.setAttribute('aria-hidden', 'true'); holder.className = 'geo-map-warm';
      holder.appendChild(entry.element); document.body.appendChild(holder);
      let finished = false;
      const finish = () => { if (finished) return; finished = true; clearTimeout(limit); holder.remove(); entry.element.remove(); if (entry.lost || spare) entry.map.remove(); else spare = entry; done(); };
      // Drawn once (its shaders made, our land on it): kept. A map that takes longer is kept anyway after a while.
      entry.map.once('idle', finish); const limit = setTimeout(finish, 15_000);
    }), Math.random() * 1500);
  })).catch(() => undefined).finally(() => { warming = false; });
}
