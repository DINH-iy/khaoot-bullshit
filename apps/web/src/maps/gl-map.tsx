import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { geoCircle, type GeoPoint } from '@party/contracts';
import { loadMapConfig, loadMapLibrary, type MapLibre } from './load-map.js';
import { Avatar } from '../players/avatar.js';
import { giveBack, makeMap, takeMap, type PooledMap } from './map-pool.js';
import { countryLabels } from './countries.js';
import { splitAtDateLine } from './date-line.js';
import { projectOn, usePaths } from './gl-paths.js';
import { DETAIL_LAYERS, DETAIL_ZOOM, paintFor, SEE_LAYERS, seeShows } from './map-style.js';
import { groupPins, groupSize, type PinGroup } from './clusters.js';
import { FLAG_HTML, lngLat, pointOf, reducedMotion, WORLD_ZOOM, type MapApi, type MapDetail, type MapPin, type MapTag, type RendererProps } from './types.js';

/**
 * The detailed map: MapLibre GL JS with the globe projection (a ball far out that becomes a street map as you zoom
 * in) or a flat map (mercator). Our own land and borders are drawn by MapLibre from the start; OpenStreetMap's detail
 * joins when it loads (map-style.ts). Pins, the flag, flight paths, the gold area, the rings and the group circles sit
 * on top. If WebGL or the library fails, the wrapper switches to the simple map.
 */
type Ready = { map: MapLibreMap; lib: MapLibre };
const EMPTY = { type: 'FeatureCollection', features: [] } as const;
/** Detail asked for this long without a tile: the phone says “Simple map for now” (page 48). */
const SLOW_MS = 5000;

export function GlMap(props: RendererProps) {
  const { view, pins = [], flag = null, area = null, rings = null, paths = [], tags = [], marks = [], lines = [], interactive = true, colours } = props;
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const latest = useRef(props); latest.current = props;
  const detailNow = useRef<MapDetail>('idle');
  const moveListeners = useRef(new Set<() => void>());
  /** Every switchable layer as what players see and the detail's progress say (page 44, boards 26–29). */
  const layers = (map: MapLibreMap) => {
    const { see = 'full', names = true, borders } = latest.current; const detail = detailNow.current;
    for (const layer of new Set<string>([...SEE_LAYERS, ...DETAIL_LAYERS])) {
      if (!map.getLayer(layer)) continue;
      const outside = (DETAIL_LAYERS as readonly string[]).includes(layer);
      const shown = (SEE_LAYERS.includes(layer) ? seeShows(layer, see, names) && !(borders && layer === 'regions') : see !== 'blind')
        && (!outside || (detail !== 'none' && (layer !== 'detail-land' || detail === 'shown')));
      map.setLayoutProperty(layer, 'visibility', shown ? 'visible' : 'none');
    }
  };

  useEffect(() => {
    let stopped = false; let created: MapLibreMap | null = null; let entry: PooledMap | null = null; const offs: (() => void)[] = [];
    let detail: MapDetail = 'idle'; let slow: ReturnType<typeof setTimeout> | undefined; let errors = 0;
    const setDetail = (next: MapDetail) => { if (detail === next) return; detail = next; detailNow.current = next; latest.current.onDetail?.(next); credit(); if (entry?.styled) layers(entry.map); };
    const credit = () => { if (created) latest.current.onCredit(detail === 'shown' && created.getZoom() >= 5); };
    void Promise.all([loadMapLibrary(), loadMapConfig()]).then(([lib, config]) => {
      if (stopped || !host.current) return;
      const start = latest.current.initial ?? { center: { lat: 22, lon: 10 }, zoom: WORLD_ZOOM.phone };
      // The page's spare map when it has one (map-pool.ts), else a new one.
      try { entry = takeMap() ?? makeMap(lib, { config, colours: latest.current.colours, language: latest.current.language, shapes: latest.current.shapes.hi, globe: latest.current.view === 'globe' }); }
      catch { latest.current.onFallback(); return; } // no WebGL after all
      const map = entry.map; const used = entry; created = map;
      used.element.style.visibility = 'hidden';
      host.current.appendChild(used.element); map.resize();
      // MapLibre makes a map without a size 400 × 300 (a phone's round changing over) and does not always notice when it gets
      // one: it would stay a small picture in the corner.
      const fit = new ResizeObserver(() => { const { clientWidth: width, clientHeight: height } = used.element; const canvas = map.getCanvas(); if (width && height && (canvas.clientWidth !== width || canvas.clientHeight !== height)) map.resize(); });
      fit.observe(used.element); offs.push(() => fit.disconnect());
      map.jumpTo({ center: lngLat(start.center), zoom: start.zoom, bearing: start.bearing ?? 0 });
      // The detail a used map already has (or gave up on) stays; one still on its way is asked for again.
      if (used.detail === 'shown' || used.detail === 'none') setDetail(used.detail);
      const on = <T,>(type: string, handler: (event: T) => void) => { map.on(type as never, handler as never); offs.push(() => map.off(type as never, handler as never)); };
      // Our layers as soon as the style is read: the pins and paths do not wait for the outside detail's description.
      const begin = () => {
        if (stopped) return;
        if (!map.getSource('area')) addLayers(map); else clearOwn(map);
        if (used.language !== latest.current.language) { source(map, 'country-names').setData(countryLabels(latest.current.language, latest.current.shapes.hi.shapes) as never); used.language = latest.current.language; }
        dress(map, latest.current.colours, latest.current.view); layers(map); setReady({ map, lib }); globe();
        // A map made ahead has other colours: it is only seen once it is drawn in these.
        const shown = () => { used.element.style.visibility = ''; }; map.once('render', shown); offs.push(shown); map.triggerRepaint();
      };
      on('webglcontextlost', () => { if (!stopped) latest.current.onFallback(); });
      // The detail: asked for once the map is close enough; shown when its first tile comes; given up if tiles keep failing.
      const want = () => {
        // Blind needs nothing from outside: the detail is never asked for.
        if (!config || detail === 'none' || detail === 'shown' || latest.current.see === 'blind' || map.getZoom() < DETAIL_ZOOM - 0.5) return;
        if (detail === 'idle') { setDetail('loading'); slow = setTimeout(() => { if (detail === 'loading') setDetail('slow'); }, SLOW_MS); }
      };
      on<{ sourceId?: string; tile?: unknown }>('sourcedata', event => {
        if (event.sourceId !== 'osm' || !event.tile || detail === 'none' || detail === 'shown') return;
        clearTimeout(slow); setDetail('shown');
      });
      on<{ sourceId?: string; error?: unknown }>('error', event => {
        if (event.sourceId !== 'osm') { if (import.meta.env.DEV) console.warn('map:', event.error); return; }
        // A few missing tiles are no reason to stop; many mean the detail is not there: back to our own land and sea.
        if (++errors < 4) return;
        clearTimeout(slow); setDetail('none');
      });
      on<{ originalEvent: Event; lngLat: { lng: number; lat: number } }>('click', event => {
        const pin = latest.current.onPinTap && (event.originalEvent.target as Element | null)?.closest?.<HTMLElement>('[data-pin]');
        if (pin) { latest.current.onPinTap!(pin.dataset['pin']!); return; }
        const { lng, lat } = event.lngLat; if (Number.isFinite(lng) && Number.isFinite(lat)) latest.current.onTap?.(pointOf(lng, lat)); });
      // Pins and the flag grow with the zoom, smoothly: one variable the CSS sizes them from.
      const grow = () => { host.current?.parentElement?.style.setProperty('--geo-grow', String(Math.max(0, Math.min(1, (map.getZoom() - 1.2) / 4)))); };
      const globe = () => latest.current.onGlobe(latest.current.view === 'globe' && map.getZoom() < 7 ? globeOnScreen(map) : null);
      on('move', () => { grow(); globe(); credit(); want(); for (const listener of moveListeners.current) listener(); });
      on('resize', () => { globe(); for (const listener of moveListeners.current) listener(); });
      // Not the globe yet: before the style has loaded the projection is not the globe's, and its size would be wrong.
      grow(); want();
      // Last, once every handler above exists: a used map has its style already and starts at once.
      if (used.styled) begin(); else on('style.load', begin);
    }).catch(() => { if (!stopped) latest.current.onFallback(); });
    return () => {
      stopped = true; clearTimeout(slow); for (const off of offs) off();
      // Kept for the next map on this page (map-pool.ts), empty of this map's pins, paths and areas.
      if (entry) { entry.detail = detail === 'shown' || detail === 'none' ? detail : 'idle'; if (entry.styled && entry.map.getSource('area')) clearOwn(entry.map); giveBack(entry); }
    };
  }, []);

  // The Globe / Flat map switch: one setting, the pins stay put. On the globe the sea behind the map shows (a soft gradient).
  useEffect(() => {
    if (!ready) return;
    shape(ready.map, view);
    latest.current.onGlobe(view === 'globe' && ready.map.getZoom() < 7 ? globeOnScreen(ready.map) : null);
  }, [ready, view]);
  useEffect(() => { if (ready) layers(ready.map); }, [ready, props.see, props.names, Boolean(props.borders)]); // eslint-disable-line react-hooks/exhaustive-deps
  // Only some of the borders (Draw the border). A map given back shows all of them again (clearOwn cannot: it does not know them).
  const { borders } = props;
  useEffect(() => {
    if (!ready || !borders) return;
    const all = latest.current.shapes.hi.borders; const { map } = ready;
    source(map, 'borders').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { dashed: false }, geometry: { type: 'MultiLineString', coordinates: borders } }] } as never);
    return () => { try { source(map, 'borders').setData(all as never); } catch { /* the map is gone */ } };
  }, [ready, borders]);
  // The style's colours, changed in place (Look › Map, another style, a scene with its own look).
  const colourKey = JSON.stringify(colours);
  useEffect(() => {
    if (!ready) return;
    dress(ready.map, colours, latest.current.view);
  }, [ready, colourKey]);
  const padKey = JSON.stringify(props.viewPadding ?? null);
  useEffect(() => {
    if (!ready) return;
    ready.map.setPadding(props.viewPadding ?? { top: 0, right: 0, bottom: 0, left: 0 });
    latest.current.onGlobe(view === 'globe' && ready.map.getZoom() < 7 ? globeOnScreen(ready.map) : null);
  }, [ready, padKey]);
  // Not interactive (locked in, the shared screen): the map moves only when the game moves it.
  useEffect(() => {
    if (!ready) return;
    const drag = interactive === 'drag';
    for (const handler of [ready.map.dragPan, ready.map.touchZoomRotate, ready.map.doubleClickZoom]) handler[interactive ? 'enable' : 'disable']();
    for (const handler of [ready.map.scrollZoom, ready.map.keyboard, ready.map.boxZoom]) handler[interactive && !drag ? 'enable' : 'disable']();
    // Every map is made interactive (map-pool.ts): one that is not loses the grab cursor and its place in the tab order too.
    ready.map.getCanvasContainer().classList.toggle('maplibregl-interactive', Boolean(interactive));
    if (interactive && !drag) ready.map.getCanvas().setAttribute('tabindex', '0'); else ready.map.getCanvas().removeAttribute('tabindex');
  }, [ready, interactive]);
  useEffect(() => {
    if (!ready) return;
    const { map, lib } = ready;
    const api: MapApi = {
      zoomBy: delta => map.easeTo({ zoom: map.getZoom() + delta, duration: reducedMotion() ? 0 : 380 }),
      home: (ms = 900) => map.flyTo({ center: map.getCenter(), zoom: map.getContainer().clientWidth > 700 ? WORLD_ZOOM.screen : WORLD_ZOOM.phone, duration: reducedMotion() ? 0 : ms }),
      flyTo: (camera, ms = 1200) => map.flyTo({ center: lngLat(camera.center), zoom: camera.zoom, bearing: camera.bearing ?? 0, duration: reducedMotion() ? 0 : ms }),
      jumpTo: camera => map.jumpTo({ center: lngLat(camera.center), zoom: camera.zoom, bearing: camera.bearing ?? 0 }),
      camera: () => { const center = map.getCenter(); return { center: pointOf(center.lng, center.lat), zoom: map.getZoom() }; },
      cameraFor: (points, padding, maxZoom = 12) => {
        if (!points.length) return null;
        const bounds = new lib.LngLatBounds();
        // Longitudes kept continuous from the first point, so a box across the date line stays small (a ring round New Zealand).
        const first = points[0]!.lon;
        for (const point of points) bounds.extend([point.lon - 360 * Math.round((point.lon - first) / 360), point.lat]);
        const found = map.cameraForBounds(bounds, { padding, maxZoom });
        if (!found?.center) return null;
        const center = lib.LngLat.convert(found.center);
        return { center: pointOf(center.lng, center.lat), zoom: found.zoom ?? maxZoom };
      },
      flat: () => latest.current.view === 'flat',
      size: () => ({ width: map.getContainer().clientWidth, height: map.getContainer().clientHeight }),
      onZoom: listener => { const handler = () => listener(map.getZoom()); map.on('zoom', handler); return () => { map.off('zoom', handler); }; },
      unproject: (x, y) => { const { lng, lat } = map.unproject([x, y]); return Number.isFinite(lng) && Number.isFinite(lat) ? pointOf(lng, lat) : null; },
      project: at => projectOn(map, lngLat(at)[0], lngLat(at)[1]),
      onMove: listener => { moveListeners.current.add(listener); return () => { moveListeners.current.delete(listener); }; },
    };
    latest.current.onReady?.(api);
  }, [ready]);

  const groups = useGroups(ready, pins, props.cluster, (props.pinSize ?? [28, 40])[0] * 0.9);
  const grouped = new Set(groups.filter(group => group.ids.length > 1).flatMap(group => group.ids));
  const { move: pinMove, faces } = usePins(ready, pins.filter(pin => !grouped.has(pin.id)), props.dragPin ?? null);
  pinMove.current = props.onPinMove ?? null;
  useGroupMarkers(ready, groups.filter(group => group.ids.length > 1), pins, (props.pinSize ?? [28, 40])[1] >= 40 && !pins.some(pin => pin.own));
  const flagMove = useFlag(ready, flag, Boolean(props.onFlagMove));
  flagMove.current = props.onFlagMove ?? null;
  useTags(ready, tags);
  useEffect(() => { if (ready) source(ready.map, 'area').setData(area ? { type: 'Feature', properties: {}, geometry: area } : EMPTY); }, [ready, area]);
  // Countries and areas in a colour (the other map games): one source, each feature with its own colour and fill.
  // Keyed on the outline too: a mark that keeps its id (the pick, the answer) but shows another country is redrawn.
  const markKey = marks.map(mark => `${mark.id}:${outlineSerial(mark.outline)}:${mark.color}:${mark.fill ?? 0.45}:${mark.line ?? 2}:${mark.edge ?? ''}`).join('|');
  useEffect(() => {
    if (!ready) return;
    source(ready.map, 'marks').setData({ type: 'FeatureCollection', features: marks.map(mark => ({ type: 'Feature', properties: { color: mark.color, fill: mark.fill ?? 0.45, line: mark.line ?? 2, edge: mark.edge ?? mark.color }, geometry: mark.outline })) } as never);
  }, [ready, markKey]);
  useEffect(() => {
    if (!ready) return;
    const circles = rings ? (rings.km ?? [300, 1000]).map(km => splitAtDateLine(geoCircle(rings.center, km))) : [];
    const properties = { opacity: rings?.opacity ?? 0, color: rings?.color ?? colours.hit };
    source(ready.map, 'rings').setData({ type: 'FeatureCollection', features: circles.map(circle => ({ type: 'Feature', properties, geometry: { type: 'MultiPolygon', coordinates: circle.polygons } })) });
    source(ready.map, 'ring-lines').setData({ type: 'FeatureCollection', features: circles.map(circle => ({ type: 'Feature', properties, geometry: { type: 'MultiLineString', coordinates: circle.lines } })) });
  }, [ready, rings?.center.lat, rings?.center.lon, rings?.opacity, rings?.km?.join(), rings?.color, colours.hit]);
  const pathKey = paths.map(path => `${path.id}:${path.progress.toFixed(3)}:${path.opacity.toFixed(2)}:${path.from.lat},${path.from.lon}:${path.to.lat},${path.to.lon}:${path.color}:${path.width ?? 3}:${path.arrow ? 1 : 0}${path.plain ? 1 : 0}`).join('|');
  const lineKey = lines.map(line => { const end = line.points.at(-1); return `${line.id}:${line.points.length}:${end?.join() ?? ''}:${line.points[0]?.join() ?? ''}:${line.color}:${line.width ?? 3}:${(line.opacity ?? 1).toFixed(2)}:${(line.progress ?? 1).toFixed(3)}`; }).join('|');
  usePaths(ready?.map ?? null, paths, lines, `${pathKey}#${lineKey}`);

  return <div ref={host} className="geo-map-canvas" role="application" aria-label={props.label}>{pins.map(pin => { const face = pin.look && faces.get(pin.id); return face ? createPortal(<Avatar look={pin.look!} size={64} />, face, pin.id) : null; })}</div>;
}

/** Globe or flat. The flat map goes on past the date line (a close view of New Zealand would otherwise end there in nothing). */
function shape(map: MapLibreMap, view: RendererProps['view']) {
  map.setProjection({ type: view === 'globe' ? 'globe' : 'mercator' }); map.setRenderWorldCopies(view !== 'globe');
  map.setPaintProperty('sea', 'background-opacity', view === 'globe' ? 0 : 1);
}
/** Every colour of the style, at once (map-style.ts turns MapLibre's fading off). */
function dress(map: MapLibreMap, colours: RendererProps['colours'], view: RendererProps['view']) {
  for (const [layer, paint] of Object.entries(paintFor(colours))) if (map.getLayer(layer)) for (const [property, value] of Object.entries(paint)) map.setPaintProperty(layer, property as never, value as never);
  for (const layer of ['area-glow', 'area-fill', 'area-line']) if (map.getLayer(layer)) map.setPaintProperty(layer, layer.endsWith('fill') ? 'fill-color' : 'line-color', colours.hit);
  shape(map, view);
}

const source = (map: MapLibreMap, id: string) => map.getSource(id) as GeoJSONSource;

/** Where the globe's edge is on screen: the farthest a point near the horizon projects from the centre. */
function globeOnScreen(map: MapLibreMap): { x: number; y: number; r: number } {
  const center = map.getCenter(); const middle = map.project(center); let r = 0;
  const lat = center.lat * Math.PI / 180; const lon = center.lng * Math.PI / 180;
  for (let degrees = 70; degrees <= 96; degrees += 2) {
    const d = degrees * Math.PI / 180; // due east of the centre, `degrees` along the great circle
    const lat2 = Math.asin(Math.sin(lat) * Math.cos(d)); const lon2 = lon + Math.atan2(Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(lat2));
    const point = map.project([lon2 * 180 / Math.PI, lat2 * 180 / Math.PI]);
    if (Number.isFinite(point.x)) r = Math.max(r, Math.hypot(point.x - middle.x, point.y - middle.y));
  }
  return { x: middle.x, y: middle.y, r };
}

/** A number per outline object, so a changed outline changes the marks' key without comparing coordinates. */
const outlineSerials = new WeakMap<object, number>(); let outlineCount = 0;
const outlineSerial = (outline: object) => { let serial = outlineSerials.get(outline); if (serial === undefined) { serial = ++outlineCount; outlineSerials.set(outline, serial); } return serial; };
const OWN_SOURCES = ['area', 'rings', 'ring-lines', 'marks'];
/** A used map without the last map's areas, rings and marks. */
const clearOwn = (map: MapLibreMap) => { for (const id of OWN_SOURCES) source(map, id).setData(EMPTY as never); };

function addLayers(map: MapLibreMap) {
  // Not simplified: while the camera flies in, the far-out tiles stay up a moment, and a country's outline thinned out for those looks blocky.
  for (const id of OWN_SOURCES) map.addSource(id, { type: 'geojson', data: EMPTY, tolerance: 0 });
  const gold = '#FFC53D';
  map.addLayer({ id: 'marks-fill', type: 'fill', source: 'marks', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'fill'] } });
  map.addLayer({ id: 'marks-line', type: 'line', source: 'marks', layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'edge'], 'line-width': ['get', 'line'] } });
  map.addLayer({ id: 'rings-fill', type: 'fill', source: 'rings', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['*', 0.05, ['get', 'opacity']] } });
  map.addLayer({ id: 'rings-line', type: 'line', source: 'ring-lines', paint: { 'line-color': ['get', 'color'], 'line-width': 1.5, 'line-dasharray': [3, 3], 'line-opacity': ['*', 0.6, ['get', 'opacity']] } });
  map.addLayer({ id: 'area-glow', type: 'line', source: 'area', paint: { 'line-color': gold, 'line-width': 12, 'line-opacity': 0.22, 'line-blur': 4 } });
  map.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': gold, 'fill-opacity': 0.24 } });
  map.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': gold, 'line-width': 2.5 }, layout: { 'line-join': 'round' } });
}

/** The pins as groups on screen, worked out again whenever the map moves (one frame at a time). */
function useGroups(ready: Ready | null, pins: MapPin[], cluster: RendererProps['cluster'], touch: number): PinGroup[] {
  const [groups, setGroups] = useState<PinGroup[]>([]);
  const key = cluster ? pins.map(pin => `${pin.id}:${pin.at.lat.toFixed(4)},${pin.at.lon.toFixed(4)}`).join('|') + `|${cluster.open ?? ''}` : '';
  useEffect(() => {
    if (!ready || !cluster) { setGroups([]); return; }
    let frame = 0;
    const update = () => { frame = 0;
      const screen = pins.map(pin => { const point = ready.map.project(lngLat(pin.at)); return { id: pin.id, x: point.x, y: point.y }; });
      const next = groupPins(screen, touch, cluster.open ?? null);
      setGroups(previous => sameGroups(previous, next) ? previous : next); };
    const later = () => { frame ||= requestAnimationFrame(update); };
    update(); ready.map.on('move', later);
    return () => { ready.map.off('move', later); cancelAnimationFrame(frame); };
  }, [ready, key, touch]);
  return groups;
}
const sameGroups = (a: PinGroup[], b: PinGroup[]) => a.length === b.length && a.every((group, index) => group.ids.join() === b[index]!.ids.join());

/** One HTML marker per pin, moved and restyled in place, never recreated. `faces`: where a player's face goes in each. */
function usePins(ready: Ready | null, pins: MapPin[], dragPin: string | true | null) {
  const markers = useRef(new Map<string, Marker>()); const [faces, setFaces] = useState<ReadonlyMap<string, Element>>(new Map());
  const latestMove = useRef<((at: GeoPoint, id: string) => void) | null>(null);
  // The pins being dragged keep where the finger puts them until let go.
  const dragging = useRef(new Set<string>());
  useEffect(() => {
    if (!ready) return;
    const seen = new Set<string>();
    for (const pin of pins) {
      seen.add(pin.id);
      let marker = markers.current.get(pin.id);
      if (!marker) {
        const element = document.createElement('div'); element.className = 'geo-pin-anchor'; element.dataset['pin'] = pin.id;
        element.innerHTML = '<span class="geo-pin"><span class="geo-pin-body"><span class="geo-pin-label"></span></span><span class="geo-pin-name"></span></span>';
        const made = new ready.lib.Marker({ element, anchor: 'bottom', opacityWhenCovered: '0' }).setLngLat(lngLat(pin.at)).addTo(ready.map);
        const id = pin.id;
        made.on('dragstart', () => dragging.current.add(id)); made.on('dragend', () => dragging.current.delete(id));
        made.on('drag', () => { const { lng, lat } = made.getLngLat(); latestMove.current?.(pointOf(lng, lat), id); });
        markers.current.set(pin.id, made); marker = made;
      }
      const shape = marker.getElement().firstElementChild as HTMLElement;
      const draggable = dragPin === true ? Boolean(pin.own) : dragPin === pin.id;
      if (!draggable || !dragging.current.has(pin.id)) marker.setLngLat(lngLat(pin.at));
      marker.setDraggable(draggable);
      shape.style.setProperty('--geo-pin-color', pin.color);
      shape.style.setProperty('--geo-drop', String(pin.drop ?? 1));
      shape.classList.toggle('is-own', Boolean(pin.own));
      shape.classList.toggle('has-face', Boolean(pin.look));
      const label = shape.querySelector('.geo-pin-label')!; if (!pin.look && label.textContent !== pin.label) label.textContent = pin.label;
      shape.style.setProperty('--geo-pin-scale', String(pin.scale ?? 1));
      shape.classList.toggle('is-ring', Boolean(pin.ring)); shape.classList.toggle('is-away', Boolean(pin.away));
      const name = shape.querySelector<HTMLElement>('.geo-pin-name')!; name.textContent = pin.name ?? ''; name.hidden = !pin.name;
    }
    for (const [id, marker] of markers.current) if (!seen.has(id)) { marker.remove(); markers.current.delete(id); }
  });
  const faceKey = ready ? pins.filter(pin => pin.look).map(pin => pin.id).join('|') : '';
  useEffect(() => { setFaces(new Map([...markers.current].map(([id, marker]) => [id, marker.getElement().querySelector('.geo-pin-label')!]))); }, [ready, faceKey]);
  useEffect(() => () => { for (const marker of markers.current.values()) marker.remove(); markers.current.clear(); }, [ready]);
  return { move: latestMove, faces };
}

/** A circle with a number for each group of pins (board WD “Reveal: everyone”). */
function useGroupMarkers(ready: Ready | null, groups: PinGroup[], pins: MapPin[], big: boolean) {
  const markers = useRef(new Map<string, Marker>());
  useEffect(() => {
    if (!ready) return;
    const seen = new Set<string>();
    for (const group of groups) {
      const id = group.ids.join('|'); seen.add(id);
      const at = ready.map.unproject([group.x, group.y]);
      let marker = markers.current.get(id);
      if (!marker) {
        const element = document.createElement('div'); element.className = 'geo-group-anchor';
        element.innerHTML = '<span class="geo-group"></span>';
        marker = new ready.lib.Marker({ element, anchor: 'center', opacityWhenCovered: '0' }).setLngLat(at).addTo(ready.map);
        markers.current.set(id, marker);
      }
      marker.setLngLat(at);
      const shape = marker.getElement().firstElementChild as HTMLElement;
      const drop = Math.min(...group.ids.map(member => pins.find(pin => pin.id === member)?.drop ?? 1));
      shape.style.setProperty('--geo-group-size', `${groupSize(group.ids.length, big)}px`);
      shape.style.setProperty('--geo-drop', String(drop));
      shape.textContent = String(group.ids.length);
    }
    for (const [id, marker] of markers.current) if (!seen.has(id)) { marker.remove(); markers.current.delete(id); }
  });
  useEffect(() => () => { for (const marker of markers.current.values()) marker.remove(); markers.current.clear(); }, [ready]);
}

function useFlag(ready: Ready | null, flag: { at: GeoPoint; scale: number } | null, draggable: boolean) {
  const marker = useRef<Marker | null>(null);
  const latestMove = useRef<((at: GeoPoint) => void) | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (!flag) { marker.current?.remove(); marker.current = null; return; }
    if (!marker.current) {
      const element = document.createElement('div'); element.className = 'geo-flag-anchor';
      element.innerHTML = FLAG_HTML;
      marker.current = new ready.lib.Marker({ element, anchor: 'center', opacityWhenCovered: '0' }).setLngLat(lngLat(flag.at)).addTo(ready.map);
      const placed = marker.current;
      placed.on('dragend', () => { const { lng, lat } = placed.getLngLat(); latestMove.current?.(pointOf(lng, lat)); });
    }
    marker.current.setDraggable(draggable);
    marker.current.getElement().classList.toggle('is-draggable', draggable);
    marker.current.setLngLat(lngLat(flag.at));
    (marker.current.getElement().lastElementChild as HTMLElement).style.setProperty('--geo-drop', String(flag.scale));
  });
  useEffect(() => () => { marker.current?.remove(); marker.current = null; }, [ready]);
  return latestMove;
}

/** Name tags next to the closest pins and the answer: “Eva · 358 km +848”. */
function useTags(ready: Ready | null, tags: MapTag[]) {
  const markers = useRef(new Map<string, Marker>());
  useEffect(() => {
    if (!ready) return;
    const seen = new Set<string>();
    for (const tag of tags) {
      seen.add(tag.id);
      let marker = markers.current.get(tag.id);
      if (!marker) {
        const element = document.createElement('div'); element.className = 'geo-tag-anchor';
        element.innerHTML = '<span class="geo-tag"><span class="geo-tag-text"></span><span class="geo-tag-points"></span></span>';
        marker = new ready.lib.Marker({ element, anchor: 'left', offset: [22, -26], opacityWhenCovered: '0' }).setLngLat(lngLat(tag.at)).addTo(ready.map);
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
  useEffect(() => () => { for (const marker of markers.current.values()) marker.remove(); markers.current.clear(); }, [ready]);
}
