import { useEffect, useRef, type RefObject } from 'react';
import type { GeoPoint } from '@party/contracts';
import { drawClouds } from './clouds.js';
import type { MapApi, MapFog } from './types.js';

type Globe = RefObject<{ x: number; y: number; r: number } | null>;

/**
 * Fog of war (page 44, boards 28 and 30): a canvas over the map in the style's fog colour (solid: not even the globe's
 * edge or the coastlines shine through), with a soft hole around
 * every cleared spot. A hole is `km` across in real distance, so it keeps its size on the ground as players zoom.
 * The same on the detailed map and the simple one (it only asks the map where points are). Pins under the fog stay
 * hidden until it clears them; the phone's own pin sits above it (map.css). With lines to help (page 69) `globe` says where
 * the globe is: the fog then lies on it and not around it, so you see what turns.
 */
/** A cleared hole: fully clear up to this share of its radius, then fading into the fog. */
const SOFT = 0.55;

export function FogLayer({ api, fog, colour, light, globe }: { api: MapApi | null; fog: MapFog; colour: string; light: boolean; globe: Globe | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(fog); latest.current = fog;
  const frame = useRef(0);

  useEffect(() => {
    if (!api) return;
    const draw = () => { frame.current = 0; paint(canvas.current, api, latest.current, colour, light, globe); };
    const later = () => { frame.current ||= requestAnimationFrame(draw); };
    draw();
    const stop = api.onMove(later);
    const resize = new ResizeObserver(later); if (canvas.current) resize.observe(canvas.current);
    return () => { stop(); resize.disconnect(); cancelAnimationFrame(frame.current); frame.current = 0; };
  }, [api, colour, light, globe]);
  // Every change of the fog itself (a new clear, the lift, the reveal's growing circle) draws it again, once a frame.
  const key = `${fog.km}|${fog.lift ?? 0}|${fog.from ? `${fog.from.at.lat},${fog.from.at.lon},${Math.round(fog.from.km)}` : ''}|${fog.clears.map(at => `${at.lat.toFixed(3)},${at.lon.toFixed(3)}`).join(';')}`;
  useEffect(() => { if (api) frame.current ||= requestAnimationFrame(() => { frame.current = 0; paint(canvas.current, api, latest.current, colour, light, globe); }); }, [api, key, colour, light, globe]);

  return <canvas ref={canvas} className="geo-fog" aria-hidden="true" />;
}

function paint(element: HTMLCanvasElement | null, api: MapApi, fog: MapFog, colour: string, light: boolean, globe: Globe | null) {
  if (!element) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const { clientWidth: width, clientHeight: height } = element;
  if (element.width !== Math.round(width * ratio) || element.height !== Math.round(height * ratio)) { element.width = Math.round(width * ratio); element.height = Math.round(height * ratio); }
  const context = element.getContext('2d'); if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const lift = Math.max(0, Math.min(1, fog.lift ?? 0));
  if (lift >= 1) return;
  context.globalCompositeOperation = 'source-over';
  const ball = globe?.current;
  context.save();
  if (ball) { context.beginPath(); context.arc(ball.x, ball.y, ball.r + .5, 0, Math.PI * 2); context.clip(); }
  context.fillStyle = colour; context.fillRect(0, 0, width, height);
  if (globe) drawClouds(context, api, { width, height }, ratio, light ? .45 : .18, Boolean(ball));
  // A little texture: soft lighter clouds, so the fog does not look like a flat sheet.
  else for (const [x, y, r] of [[.2, .25, .35], [.75, .3, .3], [.3, .7, .4], [.8, .75, .32]] as const) {
    const cloud = context.createRadialGradient(x * width, y * height, 0, x * width, y * height, r * Math.max(width, height));
    cloud.addColorStop(0, 'rgba(255, 255, 255, 0.045)'); cloud.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = cloud; context.fillRect(0, 0, width, height);
  }
  context.restore();
  // Clearing: erase where the fog has gone.
  context.globalCompositeOperation = 'destination-out';
  const hole = (x: number, y: number, r: number) => {
    if (r <= 0) return;
    const gradient = context.createRadialGradient(x, y, r * SOFT, x, y, r);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 1)'); gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = gradient; context.beginPath(); context.arc(x, y, r, 0, Math.PI * 2); context.fill();
  };
  const at = (point: GeoPoint, km: number) => {
    const middle = api.project(point); if (!middle.visible) return;
    // The radius on screen: the map's scale measured over a short step north (or south, near the pole), so the step
    // never falls past the globe's horizon, then times the distance.
    const step = Math.min(km, 300);
    const north = api.project({ lat: point.lat + (point.lat > 80 ? -1 : 1) * step / 111.32, lon: point.lon });
    const r = Math.hypot(north.x - middle.x, north.y - middle.y) * km / step;
    if (Number.isFinite(r)) hole(middle.x, middle.y, r);
  };
  for (const clear of fog.clears) at(clear, fog.km / 2);
  if (fog.from) at(fog.from.at, fog.from.km);
  // The fog lifting by itself, from the edges in: everything outside a shrinking circle is cleared.
  if (lift > 0) {
    const diagonal = Math.hypot(width, height) / 2; const r = diagonal * (1 - lift);
    const gradient = context.createRadialGradient(width / 2, height / 2, r * 0.7, width / 2, height / 2, r);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)'); gradient.addColorStop(1, 'rgba(0, 0, 0, 1)');
    context.fillStyle = gradient; context.fillRect(0, 0, width, height);
  }
  context.globalCompositeOperation = 'source-over';
}
