import { useEffect, useRef } from 'react';
import { useTexts } from '../i18n/texts.js';
import { flatLine, HELP_LATITUDES, helpLine, horizon, kmPerPixel, placeNames, scaleBar, scaleText, type Box } from './help-lines.js';
import type { MapApi, MapHelp } from './types.js';

/**
 * Lines to help (canvas page 69): over the fog the equator, 30 and 60 degrees north and south and a dot on each pole, with their names
 * at the left edge of the map, and on phones a scale. They turn and zoom with the map and say nothing about the answer: they are worked
 * out from the camera alone. Moved without React, once a frame. Decoration for a screen reader.
 */
/** The parts of a screen that names stay off. */
const PARTS = ':scope > :is(.geo-clue, .geo-notice, .geo-mode, .geo-switch, .geo-zoom, .geo-compass, .geo-country, .geo-pointing, .geo-readout, .geo-action)';
/** The scale stands above these. */
const FOOT = ':scope > :is(.geo-action, .geo-country)';

export function HelpLayer({ api, help, flat, lift }: { api: MapApi; help: MapHelp; flat: boolean; /** The fog lifting by itself, 0–1: the lines go with it. */ lift: number }) {
  const t = useTexts('maps'); const root = useRef<HTMLDivElement>(null); const canvas = useRef<HTMLCanvasElement>(null); const bar = useRef<HTMLSpanElement>(null); const names = useRef(new Map<number, HTMLElement>());
  const draw = useRef<() => void>(() => undefined); const frame = useRef(0); const later = useRef(() => { frame.current ||= requestAnimationFrame(() => { frame.current = 0; draw.current(); }); });
  // Measured after each render and resize, not while the map moves.
  const measured = useRef<{ taken: Box[]; foot: number; from: number; barLeft: number; names: Map<number, { width: number; height: number }>; ink: string; thick: number; barMost: number } | null>(null);
  const lines = help.over === 'fog'; const drawn = useRef('');

  draw.current = () => {
    const element = root.current; if (!element) return; const { width, height } = api.size(); if (!width || !height) return;
    if (!measured.current) {
      drawn.current = '';
      const own = element.getBoundingClientRect(); const map = element.parentElement!; const scale = own.width / Math.max(1, element.clientWidth) || 1; const boxes = (selector: string) => [...map.querySelectorAll<HTMLElement>(selector)].filter(part => part.offsetWidth > 1).map(part => { const box = part.getBoundingClientRect(); return { x: (box.x - own.x) / scale, y: (box.y - own.y) / scale, width: box.width / scale, height: box.height / scale }; });
      const style = getComputedStyle(element); const unit = parseFloat(style.fontSize) / 17;
      // A phone on its side: the question stands beside the map instead of over it.
      const beside = boxes(':scope > .geo-clue').find(box => box.x < 1 && box.height > height * .6 && box.width < width * .6);
      measured.current = { taken: boxes(PARTS), from: beside?.width ?? 0, barLeft: beside ? beside.width + 16 : 16, foot: Math.min(height, ...boxes(FOOT).filter(box => box.x < width / 3).map(box => box.y)), names: new Map([...names.current].map(([lat, name]) => [lat, { width: name.offsetWidth, height: name.offsetHeight }])), ink: style.color, thick: unit, barMost: 80 * unit };
    }
    const now = measured.current; const camera = api.camera(); const project = api.project;
    // A globe that turns by itself (the shared screen) moves no line: nothing to do until it tilts, zooms or is turned round.
    const probe = project({ lat: 0, lon: camera.center.lon + 30 }); const key = [camera.zoom.toFixed(3), camera.center.lat.toFixed(2), probe.x.toFixed(1), probe.y.toFixed(1), width, height, flat].join();
    if (key === drawn.current) return; drawn.current = key;
    const edge = flat ? 0 : horizon(camera.center, project);
    const all = HELP_LATITUDES.map(lat => ({ lat, pieces: flat ? flatLine(lat, camera.center.lon, project, width) : helpLine(lat, camera.center, edge, project) }));

    const paper = canvas.current; const context = paper?.getContext('2d');
    if (paper && context) {
      const ratio = Math.min(2, window.devicePixelRatio || 1); const w = Math.round(width * ratio); const h = Math.round(height * ratio); if (paper.width !== w || paper.height !== h) { paper.width = w; paper.height = h; }
      context.setTransform(ratio, 0, 0, ratio, 0, 0); context.clearRect(0, 0, width, height); context.strokeStyle = context.fillStyle = now.ink; context.lineCap = 'round'; context.lineJoin = 'round';
      for (const { lat, pieces } of all) {
        context.globalAlpha = lat ? .72 : 1; context.lineWidth = (lat ? 2.2 : 3.5) * now.thick; context.setLineDash(lat ? [8 * now.thick, 7 * now.thick] : []); context.beginPath();
        for (const piece of pieces) piece.forEach((spot, index) => { if (index) context.lineTo(spot.x, spot.y); else context.moveTo(spot.x, spot.y); });
        context.stroke();
      }
      context.globalAlpha = 1; context.setLineDash([]);
      if (!flat) for (const lat of [89.9, -89.9]) { const pole = project({ lat, lon: camera.center.lon }); if (pole.visible && Number.isFinite(pole.y)) { context.beginPath(); context.arc(pole.x, pole.y, 6 * now.thick, 0, Math.PI * 2); context.fill(); } }
    }

    const scale = help.scale ? scaleBar(kmPerPixel(camera.center, project), now.barMost) : null; const box = bar.current; const taken = [...now.taken];
    if (box) {
      box.hidden = !scale; if (scale) { box.style.setProperty('--bar', `${scale.width.toFixed(1)}px`); const text = scaleText(scale.km); const label = box.lastElementChild!; if (label.textContent !== text) label.textContent = text;
        const foot = now.from ? height : now.foot; box.style.left = `${now.barLeft}px`; box.style.bottom = `${height - foot + 14}px`; taken.push({ x: now.barLeft, y: foot - 14 - 64 * now.thick, width: 100 * now.thick, height: 64 * now.thick }); } }
    const placed = new Map(placeNames(all.map(({ lat, pieces }) => ({ key: lat, pieces, ...(now.names.get(lat) ?? { width: 70, height: 34 }) })), { width, height }, taken, now.from).map(name => [name.key, name]));
    for (const [lat, name] of names.current) { const at = placed.get(lat as 0); name.style.visibility = at ? 'visible' : 'hidden'; if (at) name.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`; }
  };

  useEffect(() => { measured.current = null; later.current(); });
  useEffect(() => {
    const again = () => { measured.current = null; later.current(); }; const stop = api.onMove(later.current); const resize = new ResizeObserver(again); resize.observe(root.current!); for (const part of root.current!.parentElement!.querySelectorAll(PARTS)) resize.observe(part);
    let gone = false; void document.fonts?.ready.then(() => { if (!gone) again(); });
    return () => { gone = true; stop(); resize.disconnect(); cancelAnimationFrame(frame.current); frame.current = 0; };
  }, [api]);

  return <div ref={root} className={`geo-help${help.scale ? '' : ' is-screen'}`} aria-hidden="true" style={{ opacity: Math.min(1, (1 - lift) * 4) }}>
    {lines && <canvas ref={canvas} />}
    {HELP_LATITUDES.map(lat => <span key={lat} className={`geo-help-name${lat ? '' : ' is-equator'}`} ref={element => { if (element) names.current.set(lat, element); else names.current.delete(lat); }}>
      {lat ? t(lat > 0 ? 'north' : 'south', { degrees: Math.abs(lat) }) : t('equator')}</span>)}
    {help.scale && <span ref={bar} className="geo-help-scale" hidden><i /><b /></span>}
  </div>;
}
