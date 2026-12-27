import { useEffect, useRef, useState } from 'react';
import './geo.css';
import { COUNTRIES, GEO_LINE_MAX, type GeoPoint } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { Icon } from '../../presentation/icons.js';
import type { MapApi } from '../../maps/game-map.js';
import type { Padding } from '../../maps/types.js';
import { useBorder } from '../../maps/load-shapes.js';
import { pairBox, type GeoBox } from '../../while-playing/map-camera.js';
import { Spots } from '../../while-playing/map-spots.js';
import { askedMap, BorderNames, drawnLine } from './border-parts.js';
import { addPoint, startLine, type DrawnLine } from './border-line.js';
import { useDrawInput } from './draw-input.js';
import { countryName, LockedSheet, PlayFrame, usePlay, useWaiting, type PlayProps } from './play-frame.js';

/** The countries stay between the question and the buttons (beside the question on a phone on its side). */
const room = ({ width, height }: { width: number; height: number }) => width > height ? { top: 24, right: 80, bottom: 24, left: Math.round(width * .42) } : { top: Math.round(height * .24), right: 30, bottom: Math.round(height * .23), left: 30 };
const corners = ({ west, south, east, north }: GeoBox): GeoPoint[] => [{ lat: south, lon: west }, { lat: north, lon: east }];

/** The two countries' names, each on its own country. */
function PairNames({ api, codes, room: free, language }: { api: MapApi; codes: readonly string[]; room: Padding; language: string }) {
  const at = codes.flatMap(code => COUNTRIES.find(country => country.code === code)?.label ?? []); if (at.length !== codes.length) return null;
  return <Spots api={api} size={api.size()} at={at} room={{ top: free.top, bottom: free.bottom, left: free.left + 40, right: free.right + 40, apart: { x: 150, y: 40 } }}>{(index, { x, y }) => <b className="geo-map-name" style={{ left: x, top: y }}>{countryName(codes[index]!, language)}</b>}</Spots>;
}

/**
 * Draw the border on the phone: two neighbours as one shape without the border between them. One finger draws it, two move
 * the map; a stroke that starts at an end of the line goes on from there, any other stroke starts over.
 */
export function BorderPhone(props: PlayProps) {
  const { stage, onResult, offset } = props; const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const { geo, own, sentOpen, open, me } = usePlay(props); const waiting = useWaiting(stage);
  const pair = useBorder(stage.minigame?.geoBorder);
  const [line, setLine] = useState<DrawnLine>((geo?.line ?? []) as DrawnLine); const latest = useRef(line);
  const [history, setHistory] = useState<DrawnLine[]>([]);
  const [changing, setChanging] = useState(false); const [moving, setMoving] = useState(false);
  const locked = Boolean(own) && !sentOpen && !changing;
  useEffect(() => { if (own && !sentOpen) setChanging(false); }, [own?.open]);
  const api = useRef<MapApi | null>(null); const [ready, setReady] = useState<MapApi | null>(null);
  // Both countries, between the clue and the button; again on the simple map when the detailed one gives up.
  useEffect(() => {
    if (!ready || !pair) return;
    const camera = ready.cameraFor(corners(pairBox(pair.outline, pair.frame)), room(ready.size()), 8); if (camera) ready.flyTo(camera, 900);
  }, [ready, pair]);

  const show = (next: DrawnLine) => setLine(latest.current = next);
  const send = () => onResult({ value: 0, geo: { line: latest.current }, open: true });
  const at = (x: number, y: number): GeoPoint | null => api.current?.unproject(x, y) ?? null;
  const input = useDrawInput(api, { enabled: open && !locked && Boolean(pair),
    onStart: (x, y) => {
      const point = at(x, y); const map = api.current; if (!point || !map) return;
      setHistory(list => [...list.slice(-29), latest.current]);
      show(startLine(latest.current, point, other => { const spot = map.project(other); return spot.visible ? Math.hypot(spot.x - x, spot.y - y) : Infinity; }));
    },
    onPoint: (x, y) => {
      const point = at(x, y); const map = api.current; if (!point || !map) return; const last = latest.current.at(-1);
      if (last) { const spot = map.project({ lat: last[0], lon: last[1] }); if (Math.hypot(spot.x - x, spot.y - y) < 3) return; }
      show(addPoint(latest.current, point, GEO_LINE_MAX));
    },
    // A tap is no line: what was there comes back.
    onEnd: () => { if (latest.current.length < 2) { const before = history.at(-1); setHistory(list => list.slice(0, -1)); show(before ?? []); return; } send(); } });
  const undo = () => { const previous = history.at(-1); if (!previous) return; setHistory(list => list.slice(0, -1)); show(previous); send(); };
  return <PlayFrame stage={stage} question={g('playBorderTitle')} under={<BorderNames stage={stage} language={language} />}
    map={{ ...askedMap(pair), lines: drawnLine('own', line, me.color, { width: 4, edge: '#ffffff' }), interactive: moving && !locked, onReady: map => { api.current = map; setReady(map); } }}
    action={locked ? <LockedSheet state={props.state} stage={stage} title={g('lockedIn')} text={waiting} change={stage.status === 'ACTIVE' && open ? g('playChange') : undefined} onChange={() => { setChanging(true); send(); }} />
      : <div className="play-buttons"><button type="button" className="play-second" aria-label={g('paintUndo')} title={g('paintUndo')} disabled={!history.length} onClick={undo}><Icon name="undo-2" size={26} /></button>
      <button type="button" className="geo-lock" disabled={!open || line.length < 2} onClick={() => { onResult({ value: 0, geo: { line }, lockedAt: new Date(Date.now() + offset).toISOString() }); setChanging(false); }}>
        {g('lockIn')}</button></div>}>
    {ready && pair && stage.minigame?.geoBorder && <PairNames api={ready} codes={stage.minigame.geoBorder} room={room(ready.size())} language={language} />}
    {!locked && !moving && <div className="geo-paint-input" {...input} aria-label={g('playBorderHint')} role="application" />}
    {!locked && <div className="geo-tools" role="toolbar" aria-label={g('paintTools')}>
      <button type="button" className="geo-move" aria-pressed={moving} onClick={() => setMoving(!moving)}><Icon name={moving ? 'pencil' : 'hand'} />{g(moving ? 'drawAgain' : 'moveMap')}</button>
    </div>}
  </PlayFrame>;
}
