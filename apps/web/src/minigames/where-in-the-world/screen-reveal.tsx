import { useEffect, useMemo, useRef, useState } from 'react';
import './geo.css';
import { GEO_REVEAL_END_S, geoCircle, geoDistanceKm, geoRevealTime, measurePin, type GeoAnswer, type GeoPoint, type GeoReveal, type GeoRevealAction, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Avatar } from '../../players/avatar.js';
import { Icon } from '../../presentation/icons.js';
import { GameMap, type MapApi, type MapCamera } from '../../maps/game-map.js';
import { geoKm, geoPoints, playerPin } from './people.js';
import { cameraBetween, eastOf, revealFrame, stepEnd, turnStart } from './reveal-timeline.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;
interface Row { id: string; name: string; color: string; label: string; look: RoomSnapshot['players'][number]['look']; pin: GeoPoint | null; to: GeoPoint | null; inside: boolean; tenths: number | null; points: string }

const STEPS = [1, 2, 3] as const;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The shared screen's reveal (board GG, first and third rows; GEO “2 the reveal”): everyone's pins on the globe, then
 * the flag or the gold area with flight paths along great circles, then a flight in to the closest three with their
 * tags, the 300 and 1,000 km rings and the ranked list. The host moves the three steps (or Replays); every screen
 * plays the same time from the room's step and its start, so they stay together. Reduced motion shows each step's end.
 */
export function GeoScreenReveal({ state, stage, answer, offset, onAction, disabled }: {
  state: RoomSnapshot; stage: Stage; answer: Answer; offset: number; onAction?: ((action: GeoRevealAction) => void) | undefined; disabled: boolean;
}) {
  const g = useTexts('where-in-the-world');
  const target = answer.geoAnswer as GeoAnswer | undefined;
  const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>;
  const insideCounts = settings.inside !== false;
  const isArea = Boolean(target && target.kind !== 'spot' && insideCounts);
  const halve = stage.minigame?.scoring?.kind === 'halve' ? stage.minigame.scoring.distance : null;

  const rows = useMemo<Row[]>(() => {
    const points = new Map<string, bigint>();
    for (const award of stage.reveal?.awards ?? []) points.set(award.playerId, (points.get(award.playerId) ?? 0n) + BigInt(award.amountMilli));
    return answer.entries.filter(entry => entry.playerId).map(entry => {
      const person = playerPin(state, entry.playerId);
      const measured = entry.pin && target ? measurePin(target, entry.pin, insideCounts) : null;
      return { id: entry.playerId!, name: person.name, color: person.color, label: person.label, look: person.look, pin: entry.pin ?? null, to: measured?.to ?? null,
        inside: Boolean(measured?.inside), tenths: entry.pin ? entry.value : null, points: geoPoints(points.get(entry.playerId!) ?? 0n) };
    }).sort((a, b) => (a.tenths ?? Infinity) - (b.tenths ?? Infinity) || a.name.localeCompare(b.name));
  }, [answer.entries, stage.reveal?.awards, state.players, target, insideCounts]);
  const pinned = rows.filter((row): row is Row & { pin: GeoPoint; to: GeoPoint } => Boolean(row.pin && row.to));

  // The reveal's clock: the room's step and when it started, played on this screen's own frames.
  // (The server always sends it to shared screens once revealed; an older room plays from when this screen saw it.)
  const [seen] = useState(() => new Date(Date.now() + offset).toISOString());
  const reveal: GeoReveal = stage.geoReveal ?? { step: 1, since: seen };
  const timeAt = () => reducedMotion() ? (reveal.through ? GEO_REVEAL_END_S : stepEnd(reveal.step)) : geoRevealTime(reveal, Date.now() + offset);
  const [time, setTime] = useState(timeAt);
  useEffect(() => {
    let frame = 0;
    const tick = () => { const now = timeAt(); setTime(now); if (now < (reveal.through ? GEO_REVEAL_END_S : stepEnd(reveal.step))) frame = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [reveal.step, reveal.since, reveal.through, offset]);
  const view = revealFrame(time, pinned);
  // The host's step is the one shown pressed (a held step ends where the next begins); Replay moves through all three.
  const shownStep = reveal.through ? view.step : reveal.step;

  // The camera: turn from over the pins to the answer, then fly in to the closest three (and the area).
  const api = useRef<MapApi | null>(null); const [ready, setReady] = useState(false);
  const cameras = useMemo(() => {
    if (!ready || !api.current || !target) return null;
    const box = api.current.size();
    const world = Math.log2(Math.max(1, 0.37 * box.height * 2 * Math.PI / 512));
    const corners = isArea && target.kind !== 'spot' ? outlineCorners(target.outline) : [];
    // The fly-in frames the answer with its 1,000 km ring and those of the closest three near enough to share the view
    // (a pin across the globe cannot: it stays out, as in the board's Joris at 1,719 km).
    const near = pinned.slice(0, 3).filter(row => geoDistanceKm(row.pin, target.at) < 4000).map(row => row.pin);
    const ring = isArea ? [] : geoCircle(target.at, 1100, 8).map(([lon, lat]) => ({ lat: lat!, lon: lon! }));
    const close: MapCamera = api.current.cameraFor([target.at, ...corners, ...ring, ...near],
      { top: Math.round(box.height * 0.2), right: Math.min(380, Math.round(box.width * 0.3)), bottom: Math.round(box.height * 0.14), left: Math.round(box.width * 0.06) }, isArea ? 11 : 8)
      ?? { center: target.at, zoom: world + 2 };
    const over = turnStart(target.at, pinned.map(row => row.pin));
    return { from: { center: eastOf(over, -20), zoom: world }, past: { center: eastOf(over, 20), zoom: world }, answer: { center: target.at, zoom: world }, close };
  }, [ready, target, isArea, pinned.map(row => row.id).join()]);
  useEffect(() => {
    if (!api.current || !cameras) return;
    api.current.jumpTo(view.fly > 0 ? cameraBetween(cameras.answer, cameras.close, view.fly)
      : view.turn > 0 ? cameraBetween(cameras.past, cameras.answer, view.turn) : cameraBetween(cameras.from, cameras.past, view.drift));
  }, [cameras, view.fly, view.turn, view.drift]);

  if (!target) return null;
  const distance = (row: Row) => row.tenths === null ? g('noPin') : row.inside ? g('inside') : g(isArea ? 'kmOutside' : 'kmOff', { distance: geoKm(row.tenths) });
  const tagDistance = (row: Row) => row.inside ? g('inside') : geoKm(row.tenths ?? 0);
  const insideCount = rows.filter(row => row.inside).length;
  const host = state.role === 'host' && onAction;
  return <section className="results-card mg-results-board geo-reveal" aria-label={g('screenMapLabel')}>
    <GameMap view={settings.view ?? 'globe'} label={g('screenMapLabel')} interactive={false} pinSize={[28, 40]}
      initial={{ center: target.at, zoom: 1.6 }} cluster={{ open: pinned[0]?.id ?? null }} onReady={map => { api.current = map; setReady(true); }}
      pins={pinned.map((row, index) => ({ id: row.id, at: row.pin, color: row.color, label: row.label, drop: view.drops[index] ?? 1 }))}
      flag={!isArea && view.answer > 0 ? { at: target.at, scale: view.answer } : null}
      area={isArea && view.answer > 0 && target.kind !== 'spot' ? target.outline : null}
      rings={!isArea && view.labels > 0 ? { center: target.at, opacity: view.labels } : null}
      paths={pinned.flatMap((row, index) => row.inside ? [] : [{ id: row.id, from: row.pin, to: row.to, color: row.color, progress: view.paths[index]?.progress ?? 0, opacity: view.paths[index]?.opacity ?? 0 }])}
      tags={view.labels > 0 ? [{ id: 'answer', at: target.at, text: target.name ?? g('theAnswer'), opacity: view.labels },
        ...pinned.slice(0, 3).map(row => ({ id: row.id, at: row.pin, text: `${row.name} · ${tagDistance(row)}`, points: row.points, opacity: view.labels }))] : []}>
      <div className="geo-reveal-title" style={{ opacity: view.answer > 0 ? 1 : 0 }}>
        <strong>{target.name ?? g('theAnswer')}</strong><span>{g(target.kind === 'spot' || !insideCounts ? 'wasAnswer' : target.kind === 'city' ? 'cityWasAnswer' : target.kind === 'region' ? 'regionWasAnswer' : 'countryWasAnswer')}</span>
      </div>
      <ol className="geo-ranks" style={{ opacity: view.ranks.opacity, transform: `translateX(${view.ranks.shift}px)` }} aria-hidden={view.ranks.opacity === 0}>
        {rows.map((row, index) => <li key={row.id} className={index === 0 && row.tenths !== null ? 'is-first' : undefined}>
          <span className="geo-rank-number">{index + 1}</span>
          <Avatar look={row.look} size={30} />
          <span className="geo-rank-who"><strong>{row.name}</strong><span>{distance(row)}</span></span>
          <span className={`geo-rank-points${index < 3 && row.points.startsWith('+') ? ' is-top' : ''}`}>{row.points}</span>
        </li>)}
      </ol>
      <div className="geo-reveal-foot">
        <div className="geo-steps" role="group" aria-label={g('revealSteps')}>
          {STEPS.map(step => {
            const content = <><span className="geo-step-number">{step}</span>{g(step === 1 ? 'stepPins' : step === 2 ? 'stepAnswer' : 'stepClosest')}</>;
            return host ? <button key={step} type="button" className="geo-step" aria-pressed={shownStep === step} disabled={disabled} onClick={() => onAction(String(step) as GeoRevealAction)}>{content}</button>
              : <span key={step} className="geo-step" aria-current={shownStep === step ? 'step' : undefined}>{content}</span>;
          })}
          {host && <button type="button" className="geo-step" disabled={disabled} onClick={() => onAction('replay')}><Icon name="rotate-ccw" />{g('replay')}</button>}
        </div>
        {isArea && halve !== null && view.labels > 0 && <p className="geo-area-chip" style={{ opacity: view.labels }}><span aria-hidden="true" />{g('areaChip', { count: insideCount, distance: geoKm(halve * 10) })}</p>}
      </div>
    </GameMap>
  </section>;
}

/** Two corners of an outline's box, so the camera keeps the whole area in view. */
function outlineCorners(outline: Extract<GeoAnswer, { outline: unknown }>['outline']): GeoPoint[] {
  const rings = outline.type === 'Polygon' ? outline.coordinates : outline.coordinates.flat();
  let south = 90, north = -90, west = 180, east = -180;
  for (const ring of rings) for (const [lon, lat] of ring) { south = Math.min(south, lat!); north = Math.max(north, lat!); west = Math.min(west, lon!); east = Math.max(east, lon!); }
  return east - west > 180 ? [] : [{ lat: south, lon: west }, { lat: north, lon: east }];
}

