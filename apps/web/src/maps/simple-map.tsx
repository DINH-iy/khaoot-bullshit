import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { flightPath, geoCircle, type GeoOutline, type GeoPoint } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { graticule, type MapShapes } from './countries.js';
import { lineSoFar } from './gl-paths.js';
import { groupPins, groupSize } from './clusters.js';
import { FLAG_HTML, reducedMotion, WORLD_ZOOM, type MapApi, type MapCamera, type RendererProps } from './types.js';

/**
 * The simple map (page 48, “Loading”): our own shapes as a flat map, drawn by the browser itself, for a device
 * without WebGL or when the detailed map cannot load. A whole round plays on it: drag to move, pinch or + / − to zoom,
 * tap to drop the pin and drag it to fine-tune; the reveal moves the camera, and the pins, paths, area, rings, tags
 * and group circles are the same as on the detailed map. No outside service is asked for anything.
 */
const TILE = 512; // the same zoom numbers as the detailed map: the world is 512 × 2^zoom pixels wide
const UNIT = 1000; // shapes are kept in a 1000 × 1000 world and scaled as one picture
const MAX_LAT = 85.0511;
type Xy = { x: number; y: number };
const toUnit = ({ lat, lon }: GeoPoint): Xy => {
  const phi = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI / 180;
  return { x: (lon + 180) / 360, y: (1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2 };
};
const fromUnit = ({ x, y }: Xy): GeoPoint => ({ lon: ((((x * 360 - 180) + 180) % 360 + 360) % 360) - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI });
const ringPath = (ring: [number, number][]) => ring.map(([lon, lat], index) => { const p = toUnit({ lat, lon }); return `${index ? 'L' : 'M'}${(p.x * UNIT).toFixed(2)} ${(p.y * UNIT).toFixed(2)}`; }).join('') + 'Z';
const linePath = (line: [number, number][]) => line.map(([lon, lat], index) => { const p = toUnit({ lat, lon }); return `${index ? 'L' : 'M'}${(p.x * UNIT).toFixed(2)} ${(p.y * UNIT).toFixed(2)}`; }).join('');
const outlinePath = (outline: GeoOutline) => (outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates).flatMap(polygon => polygon.map(ring => ringPath(ring as [number, number][]))).join('');
const landPath = (shapes: MapShapes) => shapes.land.features.map(feature => outlinePath(feature.geometry as GeoOutline)).join('');
const bordersPath = (shapes: MapShapes, dashed: boolean) => shapes.borders.features.filter(feature => feature.properties.dashed === dashed).flatMap(feature => feature.geometry.coordinates.map(linePath)).join('');

export function SimpleMap(props: RendererProps) {
  const { pins = [], flag = null, area = null, rings = null, paths = [], tags = [], marks = [], lines = [], borders, interactive = true, colours, shapes } = props;
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const start = props.initial ?? { center: { lat: 22, lon: 10 }, zoom: WORLD_ZOOM.phone };
  const [camera, setCamera] = useState(() => ({ c: toUnit(start.center), zoom: start.zoom }));
  const cameraRef = useRef(camera); cameraRef.current = camera;
  const latest = useRef(props); latest.current = props;
  const zoomListeners = useRef(new Set<(zoom: number) => void>());
  const moveListeners = useRef(new Set<() => void>());
  const sizeNow = useRef(size); sizeNow.current = size;
  const animation = useRef(0);

  // The drawing, made once per set of shapes (the lighter set far out, the detailed one closer in).
  const grid = useMemo(() => graticule().features[0]!.geometry.coordinates.map(line => linePath(line as [number, number][])).join(''), []);
  const axes = useMemo(() => linePath(Array.from({ length: 73 }, (_, index) => [-180 + index * 5, 0] as [number, number])) + linePath(Array.from({ length: 35 }, (_, index) => [0, -85 + index * 5] as [number, number])), []);
  const see = props.see ?? 'full';
  // Only some of the borders (Draw the border).
  const some = useMemo(() => borders?.map(linePath).join(''), [borders]);
  const drawn = useMemo(() => Object.fromEntries((['lo', 'hi'] as const).map(set => [set, { land: landPath(shapes[set]), borders: bordersPath(shapes[set], false), dashed: bordersPath(shapes[set], true) }])) as Record<'lo' | 'hi', { land: string; borders: string; dashed: string }>, [shapes]);

  useEffect(() => {
    const element = box.current; if (!element) return;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element); setSize({ width: element.clientWidth, height: element.clientHeight });
    latest.current.onDetail?.('none'); latest.current.onGlobe(null); latest.current.onCredit(false);
    return () => { observer.disconnect(); cancelAnimationFrame(animation.current); };
  }, []);
  useEffect(() => { for (const listener of moveListeners.current) listener(); }, [camera, size]);
  useEffect(() => { for (const listener of zoomListeners.current) listener(camera.zoom); box.current?.parentElement?.style.setProperty('--geo-grow', String(Math.max(0, Math.min(1, (camera.zoom - 1.2) / 4)))); }, [camera.zoom]);

  const world = TILE * 2 ** camera.zoom;
  /** A point on screen; the copy of the world nearest the middle (so the date line is no edge). */
  const project = (at: GeoPoint, view = camera): Xy => { const u = toUnit(at); const w = TILE * 2 ** view.zoom; let dx = u.x - view.c.x; dx -= Math.round(dx); return { x: size.width / 2 + dx * w, y: size.height / 2 + (u.y - view.c.y) * w }; };
  const unproject = (x: number, y: number): GeoPoint => { const view = cameraRef.current; const w = TILE * 2 ** view.zoom; return fromUnit({ x: view.c.x + (x - size.width / 2) / w, y: Math.max(0, Math.min(1, view.c.y + (y - size.height / 2) / w)) }); };
  const clampView = (view: { c: Xy; zoom: number }) => {
    const zoom = Math.max(Math.log2(Math.max(1, size.height) / TILE), Math.min(18, view.zoom));
    const half = size.height / 2 / (TILE * 2 ** zoom);
    return { zoom, c: { x: ((view.c.x % 1) + 1) % 1, y: Math.max(Math.min(half, .5), Math.min(Math.max(1 - half, .5), view.c.y)) } };
  };
  const move = (view: { c: Xy; zoom: number }) => setCamera(clampView(view));
  const animate = (target: MapCamera, ms: number) => {
    cancelAnimationFrame(animation.current);
    const from = cameraRef.current; const to = { c: toUnit(target.center), zoom: target.zoom };
    let dx = to.c.x - from.c.x; dx -= Math.round(dx);
    if (ms <= 0 || reducedMotion()) { move(to); return; }
    const began = performance.now();
    const step = (now: number) => { const t = Math.min(1, (now - began) / ms); const k = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      move({ c: { x: from.c.x + dx * k, y: from.c.y + (to.c.y - from.c.y) * k }, zoom: from.zoom + (to.zoom - from.zoom) * k });
      if (t < 1) animation.current = requestAnimationFrame(step); };
    animation.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (!size.width) return;
    const api: MapApi = {
      zoomBy: delta => animate({ center: fromUnit(cameraRef.current.c), zoom: cameraRef.current.zoom + delta }, 380),
      home: (ms = 900) => animate({ center: fromUnit({ x: cameraRef.current.c.x, y: .45 }), zoom: Math.log2(size.width / TILE) + (size.width > 700 ? 0 : .1) }, ms),
      flyTo: (target, ms = 1200) => animate(target, ms),
      jumpTo: target => animate(target, 0),
      camera: () => ({ center: fromUnit(cameraRef.current.c), zoom: cameraRef.current.zoom }),
      cameraFor: (points, padding, maxZoom = 12) => {
        if (!points.length) return null;
        const first = toUnit(points[0]!); let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity;
        for (const point of points) { const u = toUnit(point); let x = u.x; x -= Math.round(x - first.x); west = Math.min(west, x); east = Math.max(east, x); north = Math.min(north, u.y); south = Math.max(south, u.y); }
        const width = Math.max(1, size.width - padding.left - padding.right); const height = Math.max(1, size.height - padding.top - padding.bottom);
        const zoom = Math.min(maxZoom, Math.log2(Math.min(width / Math.max(1e-9, (east - west) * TILE), height / Math.max(1e-9, (south - north) * TILE))));
        const w = TILE * 2 ** zoom;
        const c = { x: (west + east) / 2 + (padding.right - padding.left) / 2 / w, y: (north + south) / 2 + (padding.bottom - padding.top) / 2 / w };
        return { center: fromUnit(c), zoom };
      },
      flat: () => true,
      size: () => ({ width: size.width, height: size.height }),
      onZoom: listener => { zoomListeners.current.add(listener); return () => { zoomListeners.current.delete(listener); }; },
      project: at => {
        const view = cameraRef.current; const { width, height } = sizeNow.current; const u = toUnit(at); const w = TILE * 2 ** view.zoom;
        let dx = u.x - view.c.x; dx -= Math.round(dx);
        return { x: width / 2 + dx * w, y: height / 2 + (u.y - view.c.y) * w, visible: true };
      },
      onMove: listener => { moveListeners.current.add(listener); return () => { moveListeners.current.delete(listener); }; },
      unproject: (x, y) => unproject(x, y),
    };
    latest.current.onReady?.(api);
  }, [size.width > 0]);

  // Touch, mouse and pen: one finger moves the map (or the own pin, or the editor's flag), two pinch; a short tap drops the pin.
  const pointers = useRef(new Map<number, Xy>());
  const gesture = useRef<{ kind: 'pan' | 'pin' | 'flag' | 'pinch'; pin?: string; start: Xy; at: number; moved: boolean; view: { c: Xy; zoom: number }; distance?: number; middle?: Xy } | null>(null);
  const local = (event: { clientX: number; clientY: number }): Xy => { const rect = box.current!.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; };
  const down = (event: ReactPointerEvent) => {
    if (!interactive && !latest.current.onFlagMove) return;
    box.current?.setPointerCapture(event.pointerId); pointers.current.set(event.pointerId, local(event));
    const target = event.target as HTMLElement;
    if (pointers.current.size === 2) { const [a, b] = [...pointers.current.values()] as [Xy, Xy];
      gesture.current = { kind: 'pinch', start: a, at: Date.now(), moved: true, view: cameraRef.current, distance: Math.hypot(a.x - b.x, a.y - b.y), middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; return; }
    const pin = target.closest('.geo-pin.is-own') ? target.closest<HTMLElement>('[data-pin]')?.dataset['pin'] : undefined;
    const dragPin = latest.current.dragPin;
    const kind = pin && (dragPin === true || dragPin === pin) ? 'pin' : target.closest('.geo-flag-anchor.is-draggable') ? 'flag' : 'pan';
    if (kind === 'pan' && !interactive) return;
    gesture.current = { kind, start: local(event), at: Date.now(), moved: false, view: cameraRef.current, ...(kind === 'pin' ? { pin: pin! } : {}) };
  };
  const [flagAt, setFlagAt] = useState<GeoPoint | null>(null);
  const drag = (event: ReactPointerEvent) => {
    if (!pointers.current.has(event.pointerId) || !gesture.current) return;
    const here = local(event); pointers.current.set(event.pointerId, here); const g = gesture.current;
    if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()] as [Xy, Xy]; const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const zoom = g.view.zoom + Math.log2(distance / Math.max(1, g.distance!));
      const anchor = toUnitAt(g.middle!, g.view); const w = TILE * 2 ** zoom; const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      move({ zoom, c: { x: anchor.x - (middle.x - size.width / 2) / w, y: anchor.y - (middle.y - size.height / 2) / w } }); return;
    }
    if (Math.hypot(here.x - g.start.x, here.y - g.start.y) > 6) g.moved = true;
    if (g.kind === 'pin') { if (g.moved) latest.current.onPinMove?.(unproject(here.x, here.y), g.pin!); return; }
    if (g.kind === 'flag') { if (g.moved) setFlagAt(unproject(here.x, here.y)); return; }
    const w = TILE * 2 ** g.view.zoom;
    move({ zoom: g.view.zoom, c: { x: g.view.c.x - (here.x - g.start.x) / w, y: g.view.c.y - (here.y - g.start.y) / w } });
  };
  const up = (event: ReactPointerEvent) => {
    const g = gesture.current; pointers.current.delete(event.pointerId);
    if (!g) return;
    if (pointers.current.size > 0) { if (g.kind === 'pinch') { const [rest] = [...pointers.current.values()] as [Xy]; gesture.current = { kind: 'pan', start: rest, at: Date.now(), moved: true, view: cameraRef.current }; } return; }
    gesture.current = null;
    const here = local(event);
    if (g.kind === 'flag' && g.moved) { latest.current.onFlagMove?.(unproject(here.x, here.y)); setFlagAt(null); return; }
    if (g.kind === 'pin' && !g.moved && latest.current.onPinTap) { latest.current.onPinTap(g.pin!); return; }
    if (!g.moved && Date.now() - g.at < 600 && interactive) latest.current.onTap?.(unproject(here.x, here.y));
  };
  const toUnitAt = (screen: Xy, view: { c: Xy; zoom: number }): Xy => { const w = TILE * 2 ** view.zoom; return { x: view.c.x + (screen.x - size.width / 2) / w, y: view.c.y + (screen.y - size.height / 2) / w }; };
  useEffect(() => {
    const element = box.current; if (!element) return;
    const wheel = (event: WheelEvent) => { if (latest.current.interactive === false || latest.current.interactive === 'drag') return; event.preventDefault();
      const at = local(event); const view = cameraRef.current; const anchor = toUnitAt(at, view); const zoom = view.zoom - event.deltaY * 0.002; const w = TILE * 2 ** zoom;
      move({ zoom, c: { x: anchor.x - (at.x - size.width / 2) / w, y: anchor.y - (at.y - size.height / 2) / w } }); };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [size.width, size.height]);

  // Groups of pins that would touch (the same rule as the detailed map).
  const screenPins = pins.map(pin => ({ pin, ...project(pin.at) }));
  const groups = props.cluster ? groupPins(screenPins.map(({ pin, x, y }) => ({ id: pin.id, x, y })), (props.pinSize ?? [28, 40])[0] * 0.9, props.cluster.open ?? null) : [];
  const grouped = new Set(groups.filter(group => group.ids.length > 1).flatMap(group => group.ids));
  const big = (props.pinSize ?? [28, 40])[1] >= 40 && !pins.some(pin => pin.own);

  const k = world / UNIT; const tx = size.width / 2 - camera.c.x * world; const ty = size.height / 2 - camera.c.y * world;
  const set = camera.zoom < 3 ? drawn.lo : drawn.hi;
  const lineColour = (share: number) => `color-mix(in srgb, ${colours.line} ${share}%, transparent)`;
  const shownFlag = flag ? { ...flag, at: flagAt ?? flag.at } : null;
  const ringShapes = rings ? (rings.km ?? [300, 1000]).map(km => ringPath(geoCircle(rings.center, km))) : [];
  const ringColour = rings?.color ?? colours.hit;
  return <div ref={box} className="geo-map-canvas geo-simple" role="application" aria-label={props.label} style={{ touchAction: 'none', background: colours.sea1 }}
    onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}>
    <svg width={size.width} height={size.height} aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
      {[-1, 0, 1].map(copy => <g key={copy} transform={`translate(${tx + copy * world} ${ty}) scale(${k})`}>
        {/* Blind (page 44, board 29): only the grid, the equator and 0° brighter; coastlines only: no borders. */}
        {see === 'blind' ? <>
          <path d={grid} fill="none" stroke={lineColour(13)} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <path d={axes} fill="none" stroke={lineColour(42)} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
        </> : <>
          <path d={set.land} fill={colours.land} />
          {see !== 'coast' && <>
            <path d={some ?? set.borders} fill="none" stroke={lineColour(18)} strokeWidth={0.9} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            <path d={some === undefined ? set.dashed : ''} fill="none" stroke={lineColour(40)} strokeWidth={1.4} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
          </>}
        </>}
        {marks.map(mark => <path key={mark.id} d={outlinePath(mark.outline)} fill={mark.color} fillOpacity={mark.fill ?? 0.45} stroke={mark.edge ?? mark.color} strokeWidth={mark.line ?? 2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />)}
        {ringShapes.map(d => <g key={d} opacity={rings!.opacity}><path d={d} fill={ringColour} fillOpacity={0.05} /><path d={d} fill="none" stroke={ringColour} strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" /></g>)}
        {area && <g><path d={outlinePath(area)} fill={colours.hit} fillOpacity={0.24} stroke={colours.hit} strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></g>}
        {lines.filter(line => line.points.length > 1).map(line => { const d = linePath(lineSoFar(line) as [number, number][]); const width = line.width ?? 3;
          return <g key={line.id} opacity={line.opacity ?? 1} fill="none" strokeLinecap="round" strokeLinejoin="round">
            {line.edge && <path d={d} stroke={line.edge} strokeWidth={width + (line.rim ?? 4)} vectorEffect="non-scaling-stroke" />}
            <path d={d} stroke={line.color} strokeWidth={width} strokeDasharray={line.dashed ? `${width * 2} ${width * 2}` : line.dots ? `${width} ${width * 4}` : undefined} vectorEffect="non-scaling-stroke" /></g>; })}
        {paths.filter(path => path.progress > 0).map(path => { const line = flightPath(path.from, path.to, path.progress, 64, !path.arrow); const d = linePath(line);
          const tip = toUnit({ lon: line.at(-1)![0], lat: line.at(-1)![1] });
          return <g key={path.id} opacity={path.opacity}>{!path.plain && <path d={d} fill="none" stroke={path.color} strokeOpacity={0.22} strokeWidth={9} strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
            <path d={d} fill="none" stroke={path.color} strokeWidth={path.width ?? 3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {path.arrow && !path.plain && <circle cx={tip.x * UNIT} cy={tip.y * UNIT} r={6 / k} fill={path.color} />}</g>; })}
      </g>)}
    </svg>
    {screenPins.filter(({ pin }) => !grouped.has(pin.id)).map(({ pin, x, y }) => <div key={pin.id} data-pin={pin.id} className="geo-pin-anchor geo-simple-at" style={{ left: x, top: y }}>
      <span className={`geo-pin${pin.look ? ' has-face' : ''}${pin.own ? ' is-own' : ''}${pin.ring ? ' is-ring' : ''}${pin.away ? ' is-away' : ''}`} style={{ '--geo-pin-color': pin.color, '--geo-drop': String(pin.drop ?? 1), '--geo-pin-scale': String(pin.scale ?? 1) } as React.CSSProperties}>
        <span className="geo-pin-body"><span className="geo-pin-label">{pin.look ? <Avatar look={pin.look} size={64} /> : pin.label}</span></span>{pin.name && <span className="geo-pin-name">{pin.name}</span>}</span></div>)}
    {groups.filter(group => group.ids.length > 1).map(group => <div key={group.ids.join('|')} className="geo-group-anchor geo-simple-at" style={{ left: group.x, top: group.y }}>
      <span className="geo-group" style={{ '--geo-group-size': `${groupSize(group.ids.length, big)}px`, '--geo-drop': String(Math.min(...group.ids.map(id => pins.find(pin => pin.id === id)?.drop ?? 1))) } as React.CSSProperties}>{group.ids.length}</span></div>)}
    {shownFlag && (() => { const at = project(shownFlag.at); return <div className={`geo-flag-anchor geo-simple-at${props.onFlagMove ? ' is-draggable' : ''}`} style={{ left: at.x, top: at.y }}
      ref={element => { element?.lastElementChild instanceof HTMLElement && element.lastElementChild.style.setProperty('--geo-drop', String(shownFlag.scale)); }} dangerouslySetInnerHTML={{ __html: FLAG_HTML }} />; })()}
    {tags.map(tag => { const at = project(tag.at); return <div key={tag.id} className="geo-tag-anchor geo-simple-at" style={{ left: at.x + 22, top: at.y - 26 }}>
      <span className="geo-tag" style={{ opacity: tag.opacity, transform: 'translateY(-50%)' }}><span className="geo-tag-text">{tag.text}</span><span className="geo-tag-points">{tag.points ?? ''}</span></span></div>; })}
  </div>;
}
