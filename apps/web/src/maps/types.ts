import type { CSSProperties, ReactNode } from 'react';
import type { GameLanguage, GeoMapKind, GeoOutline, GeoPoint, PlayerLook } from '@party/contracts';
import type { MapColours } from '../presentation/map-colours.js';
import type { MapShapes } from './countries.js';

/** A pin: a player's face in it (`look`), or a teardrop in a colour with a letter or number. */
export interface MapPin { id: string; at: GeoPoint; color: string; label: string; /** 0–1 while it drops in. */ drop?: number; own?: boolean;
  /** Its size against the map's pin size (a team's best pin big, the rest of the team small; page 48, board 09). */
  scale?: number;
  /** Whose pin it is: their own face, instead of `label`. */
  look?: PlayerLook;
  /** A name under the pin (teammates' pins, board 08). */
  name?: string;
  /** Not a pin but a ring on the spot: a teammate pointing there (board 08). */
  ring?: boolean;
  /** Out of sight for now (it would stand under the screen's own words). */
  away?: boolean }
/** A flight path from a pin to the answer, growing (`progress` 0–1). */
export interface MapPath { id: string; from: GeoPoint; to: GeoPoint; color: string; progress: number; opacity: number;
  /** Straight along the great circle with an arrow head at its tip (Which way?, page 44), instead of a bowed flight. */
  arrow?: boolean; width?: number;
  /** Only the line: no soft edge around it and no dot at its tip (the results on the shared screen, page 74). */
  plain?: boolean }
/** A drawn line through [lon, lat] points (Draw the border): thicker with an edge round it, dashed or in `dots`; `progress` 0–1 while it draws itself. */
export interface MapLine { id: string; points: readonly (readonly [number, number])[]; color: string; width?: number; opacity?: number; dashed?: boolean; dots?: boolean; edge?: string; /** How much wider the edge is than the line (4 px). */ rim?: number; progress?: number }
/** A country or area filled in a colour (page 44: the tapped country, the neighbours right and wrong, the answer). */
export interface MapMark { id: string; outline: GeoOutline; color: string; fill?: number; line?: number; /** The line round it in another colour. */ edge?: string }
/** Paint it (page 44, boards 12–13): brush dots [lat, lon, radius in km], drawn as one painting in a colour. */
export interface MapPaint { dots: readonly [number, number, number][]; color: string; opacity?: number }
/** A name tag beside a pin or the answer: “Eva · 358 km +848”. */
export interface MapTag { id: string; at: GeoPoint; text: string; points?: string | undefined; opacity: number }
export interface MapCamera { center: GeoPoint; zoom: number; bearing?: number }
export type Padding = { top: number; right: number; bottom: number; left: number };

/** What a screen can ask of the map once it is ready (the same on the detailed map and the simple one). */
export interface MapApi {
  zoomBy: (delta: number) => void;
  /** Back to the whole world (the globe button). */
  home: (ms?: number) => void;
  flyTo: (camera: MapCamera, ms?: number) => void;
  jumpTo: (camera: MapCamera) => void;
  camera: () => MapCamera;
  /** The camera that shows all these points inside the map, with room for the screen's own parts. */
  cameraFor: (points: GeoPoint[], padding: Padding, maxZoom?: number) => MapCamera | null;
  /** Whether it is drawn flat: the flat map, and always the simple one. */
  flat: () => boolean;
  /** The map's size on screen, in CSS pixels. */
  size: () => { width: number; height: number };
  /** Called whenever the zoom changes; returns the way to stop. */
  onZoom: (listener: (zoom: number) => void) => () => void;
  /** Where a point is on the map's box, in CSS pixels; `visible` false on the far side of the globe. */
  project: (at: GeoPoint) => { x: number; y: number; visible: boolean };
  /** Called whenever the camera moves (or the map resizes); returns the way to stop. */
  onMove: (listener: () => void) => () => void;
  /** The spot under a point on the map's box (CSS pixels), or null off the globe. */
  unproject: (x: number, y: number) => GeoPoint | null;
}

/**
 * Fog of war over the map (page 44, boards 28 and 30): the style's fog colour everywhere except around `clears` (each
 * `km` across in real distance, so the same at every zoom). `lift` 0–1: the fog thinning from the edges in (gone at 1).
 * `from`: the reveal's clearing from the answer outward, `km` growing.
 */
export interface MapFog { clears: GeoPoint[]; km: number; lift?: number; from?: { at: GeoPoint; km: number } | null;
  /** With lines to help (page 69): the fog lies on the globe and not around it, with clouds that turn along, so you see what turns. */
  onGlobe?: boolean }

/**
 * Lines to help (page 69), never while a result shows. `fog`: the equator, 30 and 60 degrees and the poles over the fog, with their
 * names. `blind`: the names on the grid that is there. `scale`: how far so many km is.
 */
export interface MapHelp { over: 'fog' | 'blind'; scale: boolean }

/**
 * How far the detail (OpenStreetMap) has come: `idle` until the map is close enough to want it, `loading`, `shown`,
 * `slow` (asked for 5 s and nothing yet: the round goes on with our simple map), `none` (it failed, or this device
 * has the simple map only).
 */
export type MapDetail = 'idle' | 'loading' | 'shown' | 'slow' | 'none';

export interface MapProps {
  view: 'globe' | 'flat';
  /** What players see (page 44, boards 26–29): the full map (standard), coastlines (no borders or names), fog (with
   *  `fog`) or blind (only the grid, the equator and 0° brighter). The reveal always shows the full map. */
  see?: GeoMapKind;
  /** false: no names on the map (coastlines and blind never have them); `countries`: only the countries', no towns. */
  names?: boolean | 'countries';
  fog?: MapFog | null;
  help?: MapHelp | null;
  /** The editor's light map (app colours). */
  light?: boolean;
  pins?: MapPin[];
  flag?: { at: GeoPoint; scale: number } | null;
  area?: GeoOutline | null;
  /** The answer's 300 and 1,000 km rings (spot answers); `km` and `color` for other rings (Which way?'s 500 / 1,000 / 2,000 km). */
  rings?: { center: GeoPoint; opacity: number; km?: number[]; color?: string } | null;
  marks?: MapMark[];
  lines?: MapLine[];
  /** The country borders to show instead of all of them (Draw the border: every one but the asked one); provinces are left out too. */
  borders?: [number, number][][] | null;
  paint?: MapPaint | null;
  paths?: MapPath[];
  tags?: MapTag[];
  initial?: MapCamera;
  /** `drag`: only moved by dragging, so the wheel still scrolls the page and the arrow keys stay the page's own. */
  interactive?: boolean | 'drag';
  onTap?: (at: GeoPoint) => void;
  /** A finger held still on the map for a moment (pointing at a spot in a team round; page 48, board 08). No tap follows it. */
  onHold?: (at: GeoPoint) => void;
  /** The pin that may be dragged to fine-tune it (the phone's own); true: every pin marked `own` (the editor's Places window). */
  dragPin?: string | true | null;
  onPinMove?: (at: GeoPoint, id: string) => void;
  /** A draggable pin clicked without moving it (the editor selects that place); no tap on the map follows it. */
  onPinTap?: (id: string) => void;
  /** The editor's flag: dragged to set the answer (called when it is let go). */
  onFlagMove?: (at: GeoPoint) => void;
  onReady?: (api: MapApi) => void;
  /** Pins that would touch become one circle with a number; `open`: the pin whose group never closes. */
  cluster?: { open?: string | null } | false;
  onDetail?: (detail: MapDetail) => void;
  /** Room kept free at the map's edges: the camera's centre sits in the middle of what is left (the shared screen's reveal
   *  keeps its globe left of the ranked list, board GG). Only the detailed map; the simple one is flat and fills its box. */
  viewPadding?: Padding;
  /** The pin size at the whole-world zoom and when zoomed in (board: 28 → 40 on the screen, 44 on the phone). */
  pinSize?: [number, number];
  label: string;
  className?: string;
  /** Extra placement for the map's box (the shared screen's reveal stretches it over the whole screen). */
  style?: CSSProperties;
  children?: ReactNode;
}

/** What the wrapper hands the drawing part: the shapes, the colours and where to put the globe's sea, glow and stars. */
export interface RendererProps extends MapProps {
  shapes: { hi: MapShapes; lo: MapShapes };
  colours: MapColours;
  language: GameLanguage;
  /** Where the globe is on screen (centre and radius in px), for the sea, glow and stars behind it; null: flat. */
  onGlobe: (globe: { x: number; y: number; r: number } | null) => void;
  /** The detailed map gave up (no WebGL, the library did not load): show the simple one. */
  onFallback: () => void;
  /** Whether the OpenStreetMap credit should show (its detail is on screen). */
  onCredit: (shown: boolean) => void;
}

export const WORLD_ZOOM = { phone: 0.9, screen: 1.35 } as const;
export const lngLat = (at: GeoPoint): [number, number] => [at.lon, at.lat];
export const pointOf = (lng: number, lat: number): GeoPoint => ({ lat: Math.max(-90, Math.min(90, lat)), lon: ((((lng + 180) % 360) + 360) % 360) - 180 });
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The answer's flag: a gold disc with the flag icon and a soft ping. */
export const FLAG_HTML = '<span class="geo-flag-ping"></span><span class="geo-flag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z M4 22L4 15"/></svg></span>';
