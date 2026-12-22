import type { ReactNode } from 'react';
import type { GameLanguage, GeoOutline, GeoPoint } from '@party/contracts';
import type { MapColours } from '../presentation/map-colours.js';
import type { MapShapes } from './countries.js';

/** A player's pin: a teardrop in their colour with their initial. */
export interface MapPin { id: string; at: GeoPoint; color: string; label: string; /** 0–1 while it drops in. */ drop?: number; own?: boolean }
/** A flight path from a pin to the answer, growing (`progress` 0–1). */
export interface MapPath { id: string; from: GeoPoint; to: GeoPoint; color: string; progress: number; opacity: number }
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
  /** The map's size on screen, in CSS pixels. */
  size: () => { width: number; height: number };
  /** Called whenever the zoom changes; returns the way to stop. */
  onZoom: (listener: (zoom: number) => void) => () => void;
}

/**
 * How far the detail (OpenStreetMap) has come: `idle` until the map is close enough to want it, `loading`, `shown`,
 * `slow` (asked for 5 s and nothing yet: the round goes on with our simple map), `none` (it failed, or this device
 * has the simple map only).
 */
export type MapDetail = 'idle' | 'loading' | 'shown' | 'slow' | 'none';

export interface MapProps {
  view: 'globe' | 'flat';
  /** The editor's light map (app colours). */
  light?: boolean;
  pins?: MapPin[];
  flag?: { at: GeoPoint; scale: number } | null;
  area?: GeoOutline | null;
  /** The answer's 300 and 1,000 km rings (spot answers). */
  rings?: { center: GeoPoint; opacity: number } | null;
  paths?: MapPath[];
  tags?: MapTag[];
  initial?: MapCamera;
  interactive?: boolean;
  onTap?: (at: GeoPoint) => void;
  /** The pin that may be dragged to fine-tune it (the phone's own). */
  dragPin?: string | null;
  onPinMove?: (at: GeoPoint) => void;
  /** The editor's flag: dragged to set the answer (called when it is let go). */
  onFlagMove?: (at: GeoPoint) => void;
  onReady?: (api: MapApi) => void;
  /** Pins that would touch become one circle with a number; `open`: the pin whose group never closes. */
  cluster?: { open?: string | null } | false;
  onDetail?: (detail: MapDetail) => void;
  /** The pin size at the whole-world zoom and when zoomed in (board: 28 → 40 on the screen, 44 on the phone). */
  pinSize?: [number, number];
  label: string;
  className?: string;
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
