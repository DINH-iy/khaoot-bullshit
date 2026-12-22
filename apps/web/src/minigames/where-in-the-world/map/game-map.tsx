import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { flightPath, geoCircle, type GeoOutline, type GeoPoint } from '@party/contracts';
import { Icon } from '../../../presentation/icons.js';
import { loadMapConfig, loadMapLibrary, type MapLibre } from './load-map.js';
import { splitAtDateLine } from './date-line.js';
import { mapStyle, readPalette } from './map-style.js';
import '../geo.css';

/**
 * The one map of Where in the world? (page 42), on phones, the shared screen and in the editor: MapLibre GL JS with
 * the globe projection (a ball far out that becomes a street map as you zoom in) or a flat map (mercator), on
 * OpenStreetMap tiles in the game's colours. Pins, the flag, flight paths, the gold area and the rings sit on top
 * and grow smoothly with the zoom. “© OpenStreetMap” stays in a bottom corner (the ODbL licence).
 */
export interface MapPin { id: string; at: GeoPoint; color: string; label: string; /** 0–1 while it drops in. */ drop?: number; own?: boolean }
export interface MapPath { id: string; from: GeoPoint; to: GeoPoint; color: string; progress: number; opacity: number }
export interface MapTag { id: string; at: GeoPoint; text: string; points?: string | undefined; opacity: number }
export interface MapCamera { center: GeoPoint; zoom: number; bearing?: number }
/** What a screen can ask of the map once it is ready. */
export interface MapApi {
  map: MapLibreMap;
  zoomBy: (delta: number) => void;
  /** Back to the whole world (the globe button). */
  home: (ms?: number) => void;
  flyTo: (camera: MapCamera, ms?: number) => void;
  jumpTo: (camera: MapCamera) => void;
  camera: () => MapCamera;
  /** The camera that shows all these points (and outlines) inside the map, with room for the screen's own parts. */
  cameraFor: (points: GeoPoint[], padding: { top: number; right: number; bottom: number; left: number }, maxZoom?: number) => MapCamera | null;
}
export const WORLD_ZOOM = { phone: 0.9, screen: 1.35 } as const;

interface Props {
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
  /** The pin size at the whole-world zoom and when zoomed in (board: 28 → 40 on the screen, 44 on the phone). */
  pinSize?: [number, number];
  label: string;
  className?: string;
  children?: ReactNode;
}

const EMPTY = { type: 'FeatureCollection', features: [] } as const;
const lngLat = (at: GeoPoint): [number, number] => [at.lon, at.lat];
const pointOf = (lng: number, lat: number): GeoPoint => ({ lat: Math.max(-90, Math.min(90, lat)), lon: ((lng + 540) % 360) - 180 });

export function GameMap(props: Props) {
  const { view, light = false, pins = [], flag = null, area = null, rings = null, paths = [], tags = [], interactive = true, pinSize = [28, 40] } = props;
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<{ map: MapLibreMap; lib: MapLibre } | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(props); latest.current = props;

  // Load the library and the style once; the map lives as long as this component.
  useEffect(() => {
    let stopped = false; let created: MapLibreMap | null = null;
    void Promise.all([loadMapLibrary(), loadMapConfig()]).then(([lib, config]) => {
      if (stopped || !host.current) return;
      const start = latest.current.initial ?? { center: { lat: 22, lon: 10 }, zoom: WORLD_ZOOM.phone };
      const style = mapStyle(config, readPalette(host.current, light));
      if (latest.current.view === 'flat') style.projection = { type: 'mercator' };
      created = new lib.Map({ container: host.current, style, center: lngLat(start.center), zoom: start.zoom, bearing: start.bearing ?? 0,
        attributionControl: false, interactive: latest.current.interactive !== false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        renderWorldCopies: false, maxPitch: 0, minZoom: 0, maxZoom: 18, fadeDuration: 150 });
      created.touchZoomRotate.disableRotation();
      created.keyboard.disableRotation();
      created.on('load', () => {
        if (stopped || !created) return;
        addLayers(created);
        setMap({ map: created, lib });
      });
      created.on('error', event => { if (import.meta.env.DEV) console.warn('map:', event.error); }); // a missing tile is no reason to stop; the land and sea stay
      created.on('click', event => { const { lng, lat } = event.lngLat; if (Number.isFinite(lng) && Number.isFinite(lat)) latest.current.onTap?.(pointOf(lng, lat)); });
      // Pins and the flag grow with the zoom, smoothly: one variable the CSS sizes them from.
      const grow = () => { const zoom = created!.getZoom(); host.current?.style.setProperty('--geo-grow', String(Math.max(0, Math.min(1, (zoom - 1.2) / 4)))); };
      created.on('zoom', grow); grow();
    }).catch(() => { if (!stopped) setFailed(true); });
    return () => { stopped = true; created?.remove(); };
  }, [light]);

  // The Globe / Flat map switch: one setting, the pins stay put.
  useEffect(() => { map?.map.setProjection({ type: view === 'globe' ? 'globe' : 'mercator' }); }, [map, view]);
  // Not interactive (locked in, the shared screen): the map moves only when the game moves it.
  useEffect(() => {
    if (!map) return;
    for (const handler of [map.map.dragPan, map.map.scrollZoom, map.map.touchZoomRotate, map.map.doubleClickZoom]) handler[interactive ? 'enable' : 'disable']();
  }, [map, interactive]);
  useEffect(() => {
    if (!map) return;
    const api: MapApi = {
      map: map.map,
      zoomBy: delta => map.map.easeTo({ zoom: map.map.getZoom() + delta, duration: reducedMotion() ? 0 : 380 }),
      home: (ms = 900) => map.map.flyTo({ center: map.map.getCenter(), zoom: map.map.getContainer().clientWidth > 700 ? WORLD_ZOOM.screen : WORLD_ZOOM.phone, duration: reducedMotion() ? 0 : ms }),
      flyTo: (camera, ms = 1200) => map.map.flyTo({ center: lngLat(camera.center), zoom: camera.zoom, bearing: camera.bearing ?? 0, duration: reducedMotion() ? 0 : ms }),
      jumpTo: camera => map.map.jumpTo({ center: lngLat(camera.center), zoom: camera.zoom, bearing: camera.bearing ?? 0 }),
      camera: () => { const center = map.map.getCenter(); return { center: pointOf(center.lng, center.lat), zoom: map.map.getZoom() }; },
      cameraFor: (points, padding, maxZoom = 12) => {
        if (!points.length) return null;
        const bounds = new map.lib.LngLatBounds();
        for (const point of points) bounds.extend(lngLat(point));
        const found = map.map.cameraForBounds(bounds, { padding, maxZoom });
        if (!found?.center) return null;
        const center = map.lib.LngLat.convert(found.center);
        return { center: pointOf(center.lng, center.lat), zoom: found.zoom ?? maxZoom };
      },
    };
    latest.current.onReady?.(api);
  }, [map]);

  const pinMove = usePins(map, pins, props.dragPin ?? null);
  pinMove.current = props.onPinMove ?? null;
  const flagMove = useFlag(map, flag, Boolean(props.onFlagMove));
  flagMove.current = props.onFlagMove ?? null;
  useTags(map, tags);
  useEffect(() => { if (map) source(map.map, 'area').setData(area ? { type: 'Feature', properties: {}, geometry: area } : EMPTY); }, [map, area]);
  useEffect(() => {
    if (!map) return;
    const circles = rings ? [300, 1000].map(km => splitAtDateLine(geoCircle(rings.center, km))) : [];
    const properties = { opacity: rings?.opacity ?? 0 };
    source(map.map, 'rings').setData({ type: 'FeatureCollection', features: circles.map(circle => ({ type: 'Feature', properties, geometry: { type: 'MultiPolygon', coordinates: circle.polygons } })) });
    source(map.map, 'ring-lines').setData({ type: 'FeatureCollection', features: circles.map(circle => ({ type: 'Feature', properties, geometry: { type: 'MultiLineString', coordinates: circle.lines } })) });
  }, [map, rings?.center.lat, rings?.center.lon, rings?.opacity]);
  const pathKey = paths.map(path => `${path.id}:${path.progress.toFixed(3)}:${path.opacity.toFixed(2)}:${path.to.lat},${path.to.lon}`).join('|');
  useEffect(() => {
    if (!map) return;
    const lines = paths.filter(path => path.progress > 0).map(path => ({ path, coordinates: flightPath(path.from, path.to, path.progress) }));
    source(map.map, 'paths').setData({ type: 'FeatureCollection', features: lines.map(({ path, coordinates }) => ({ type: 'Feature', properties: { color: path.color, opacity: path.opacity }, geometry: { type: 'LineString', coordinates } })) });
    // The growing tip of each path, until it lands.
    source(map.map, 'path-heads').setData({ type: 'FeatureCollection', features: lines.filter(({ path }) => path.progress < 1).map(({ path, coordinates }) => ({ type: 'Feature', properties: { color: path.color }, geometry: { type: 'Point', coordinates: coordinates.at(-1)! } })) });
  }, [map, pathKey]);

  return <div className={`geo-map${light ? ' is-light' : ''}${props.className ? ` ${props.className}` : ''}`} style={{ '--geo-pin-far': `${pinSize[0]}px`, '--geo-pin-near': `${pinSize[1]}px` } as CSSProperties}>
    <div ref={host} className="geo-map-canvas" role="application" aria-label={props.label} />
    {!map && !failed && <span className="geo-map-loading" aria-hidden="true" />}
    {failed && <p className="geo-map-failed" role="status"><Icon name="globe" />The map could not load.</p>}
    {props.children}
    <span className="geo-credit">© OpenStreetMap</span>
  </div>;
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const source = (map: MapLibreMap, id: string) => map.getSource(id) as GeoJSONSource;

function addLayers(map: MapLibreMap) {
  for (const id of ['area', 'rings', 'ring-lines', 'paths', 'path-heads']) map.addSource(id, { type: 'geojson', data: EMPTY });
  const gold = '#FFC53D';
  map.addLayer({ id: 'rings-fill', type: 'fill', source: 'rings', paint: { 'fill-color': gold, 'fill-opacity': ['*', 0.05, ['get', 'opacity']] } });
  map.addLayer({ id: 'rings-line', type: 'line', source: 'ring-lines', paint: { 'line-color': gold, 'line-width': 1.5, 'line-dasharray': [3, 3], 'line-opacity': ['*', 0.6, ['get', 'opacity']] } });
  map.addLayer({ id: 'area-glow', type: 'line', source: 'area', paint: { 'line-color': gold, 'line-width': 12, 'line-opacity': 0.22, 'line-blur': 4 } });
  map.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': gold, 'fill-opacity': 0.24 } });
  map.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': gold, 'line-width': 2.5 }, layout: { 'line-join': 'round' } });
  map.addLayer({ id: 'paths-glow', type: 'line', source: 'paths', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 9, 'line-opacity': ['*', 0.22, ['get', 'opacity']] } });
  map.addLayer({ id: 'paths-line', type: 'line', source: 'paths', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-opacity': ['get', 'opacity'] } });
  map.addLayer({ id: 'path-heads', type: 'circle', source: 'path-heads', paint: { 'circle-color': ['get', 'color'], 'circle-radius': 4.5 } });
}

/** One HTML marker per pin (a teardrop with the player's initial), moved and restyled in place, never recreated. */
function usePins(map: { map: MapLibreMap; lib: MapLibre } | null, pins: MapPin[], dragPin: string | null) {
  const markers = useRef(new Map<string, Marker>());
  const latestMove = useRef<((at: GeoPoint) => void) | null>(null);
  useEffect(() => {
    if (!map) return;
    const seen = new Set<string>();
    for (const pin of pins) {
      seen.add(pin.id);
      let marker = markers.current.get(pin.id);
      if (!marker) {
        const element = document.createElement('div'); element.className = 'geo-pin-anchor';
        element.innerHTML = '<span class="geo-pin"><span class="geo-pin-body"><span class="geo-pin-label"></span></span></span>';
        marker = new map.lib.Marker({ element, anchor: 'bottom', opacityWhenCovered: '0' }).setLngLat(lngLat(pin.at)).addTo(map.map);
        marker.on('drag', () => { const { lng, lat } = marker!.getLngLat(); latestMove.current?.(pointOf(lng, lat)); });
        markers.current.set(pin.id, marker);
      }
      const element = marker.getElement(); const shape = element.firstElementChild as HTMLElement;
      if (!marker.isDraggable() || dragPin !== pin.id) marker.setLngLat(lngLat(pin.at));
      marker.setDraggable(dragPin === pin.id);
      shape.style.setProperty('--geo-pin-color', pin.color);
      shape.style.setProperty('--geo-drop', String(pin.drop ?? 1));
      shape.classList.toggle('is-own', Boolean(pin.own));
      shape.querySelector('.geo-pin-label')!.textContent = pin.label;
    }
    for (const [id, marker] of markers.current) if (!seen.has(id)) { marker.remove(); markers.current.delete(id); }
  });
  useEffect(() => () => { for (const marker of markers.current.values()) marker.remove(); markers.current.clear(); }, [map]);
  return latestMove;
}

function useFlag(map: { map: MapLibreMap; lib: MapLibre } | null, flag: { at: GeoPoint; scale: number } | null, draggable: boolean) {
  const marker = useRef<Marker | null>(null);
  const latestMove = useRef<((at: GeoPoint) => void) | null>(null);
  useEffect(() => {
    if (!map) return;
    if (!flag) { marker.current?.remove(); marker.current = null; return; }
    if (!marker.current) {
      const element = document.createElement('div'); element.className = 'geo-flag-anchor';
      element.innerHTML = '<span class="geo-flag-ping"></span><span class="geo-flag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z M4 22L4 15"/></svg></span>';
      marker.current = new map.lib.Marker({ element, anchor: 'center', opacityWhenCovered: '0' }).setLngLat(lngLat(flag.at)).addTo(map.map);
      const placed = marker.current;
      placed.on('dragend', () => { const { lng, lat } = placed.getLngLat(); latestMove.current?.(pointOf(lng, lat)); });
    }
    marker.current.setDraggable(draggable);
    marker.current.getElement().classList.toggle('is-draggable', draggable);
    marker.current.setLngLat(lngLat(flag.at));
    (marker.current.getElement().lastElementChild as HTMLElement).style.setProperty('--geo-drop', String(flag.scale));
  });
  useEffect(() => () => { marker.current?.remove(); marker.current = null; }, [map]);
  return latestMove;
}

/** Name tags next to the closest pins and the answer: “Eva · 358 km +848”. */
function useTags(map: { map: MapLibreMap; lib: MapLibre } | null, tags: MapTag[]) {
  const markers = useRef(new Map<string, Marker>());
  useEffect(() => {
    if (!map) return;
    const seen = new Set<string>();
    for (const tag of tags) {
      seen.add(tag.id);
      let marker = markers.current.get(tag.id);
      if (!marker) {
        const element = document.createElement('div'); element.className = 'geo-tag-anchor';
        element.innerHTML = '<span class="geo-tag"><span class="geo-tag-text"></span><span class="geo-tag-points"></span></span>';
        marker = new map.lib.Marker({ element, anchor: 'left', offset: [22, -26], opacityWhenCovered: '0' }).setLngLat(lngLat(tag.at)).addTo(map.map);
        markers.current.set(tag.id, marker);
      }
      marker.setLngLat(lngLat(tag.at));
      const shape = marker.getElement().firstElementChild as HTMLElement;
      shape.style.opacity = String(tag.opacity);
      (shape.children[0] as HTMLElement).textContent = tag.text;
      (shape.children[1] as HTMLElement).textContent = tag.points ?? '';
    }
    for (const [id, marker] of markers.current) if (!seen.has(id)) { marker.remove(); markers.current.delete(id); }
  });
  useEffect(() => () => { for (const marker of markers.current.values()) marker.remove(); markers.current.clear(); }, [map]);
}
