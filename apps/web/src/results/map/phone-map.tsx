import { useCallback, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import type { GeoPoint, RoomSnapshot } from '@party/contracts';
import { GameMap, type MapApi } from '../../maps/game-map.js';
import { questionSize } from '../../minigames/where-in-the-world/play-frame.js';
import { PlaceCard } from '../../room/place-card.js';
import { ResultPoints } from '../../room/reveal-stage.js';
import type { Stage } from '../model.js';
import { fitMost, NO_PADDING, onScreen, type Box, type MapView, type Size, type Spot } from './map-fit.js';
import '../../minigames/shared/phone-result.css';
import './phone-map.css';

/** What must be seen of the map: the answer (`keep`) and your own pin beside it, when both fit. */
export interface PhoneSpots { keep: Spot[]; others: Spot[]; /** Km per pixel. */ closest: number; /** The corners of an answer that is an area: the flag only stands on one too small to see. */ area?: [GeoPoint, GeoPoint] }
/** A phone's own pin and the flag, in pixels. */
export const PHONE_PIN = 74; export const PHONE_FLAG = 56;

/**
 * A map game's result on a phone (canvas page 74): the title over your own map, and under it one card with your medal, your
 * points, one fact and where you stand now. The map is yours to move.
 */
export function PhoneMapResult({ state, stage, label, title, place, earned, fact, said, spots, map, over }: { state: RoomSnapshot; stage: Stage; label: string; title: string; /** Null: no medal. */ place: number | null; earned: bigint; fact: string; said?: ReactNode; /** Null: the shapes are still coming. */ spots: PhoneSpots | null; /** What lies on the map itself. */ over?: (api: MapApi, room: { view: MapView; size: Size; free: Box; flat: boolean }) => ReactNode; map: Omit<ComponentProps<typeof GameMap>, 'initial' | 'viewPadding' | 'onReady' | 'children'> }) {
  const root = useRef<HTMLDivElement>(null); const words = useRef<HTMLDivElement>(null); const card = useRef<HTMLDivElement>(null); const [room, setRoom] = useState<{ size: Size; free: Box } | null>(null);
  // The free part of the map: under the title and above the card, or beside both on a phone on its side.
  useLayoutEffect(() => { const element = root.current!; const measure = () => { const all = element.getBoundingClientRect(); const top = words.current!.getBoundingClientRect(); const low = card.current!.getBoundingClientRect(); const { clientWidth: width, clientHeight: height } = element; if (!width || !height) return;
      const by = all.width / width; const beside = low.right - all.left < all.width * .7; const free = beside ? { left: (low.right - all.left) / by + 24, right: width - 20, top: 16, bottom: height - 16 } : { left: 20, right: width - 20, top: (top.bottom - all.top) / by + 10, bottom: (low.top - all.top) / by - 12 };
      setRoom(old => old && old.size.width === width && old.size.height === height && Math.abs(old.free.top - free.top) < 2 && Math.abs(old.free.bottom - free.bottom) < 2 && Math.abs(old.free.left - free.left) < 2 ? old : { size: { width, height }, free }); };
    measure(); const observer = new ResizeObserver(measure); observer.observe(element); observer.observe(words.current!); observer.observe(card.current!); return () => observer.disconnect(); }, []);
  const [flat, setFlat] = useState(map.view === 'flat'); const view = room && spots && (fitMost(spots.keep, spots.others, room.free, room.size, flat, spots.closest) ?? { camera: { center: spots.keep[0]!.at, zoom: 1 }, padding: NO_PADDING });
  const seen = view && room && spots?.area ? (([a, b]) => Math.max(Math.abs(a!.x - b!.x), Math.abs(a!.y - b!.y)) >= 30)(spots.area.map(at => onScreen(view, room.size, flat, at))) : false;
  const api = useRef<MapApi | null>(null); const [shown, setShown] = useState<MapApi | null>(null); const goal = view && [view.camera.center.lat, view.camera.center.lon, view.camera.zoom].map(value => value.toFixed(3)).join(); const ready = useCallback((next: MapApi) => { api.current = next; setShown(next); setFlat(next.flat()); }, []);
  useLayoutEffect(() => { if (view) api.current?.jumpTo(view.camera); }, [goal]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={root} className="geo-phone geo-play geo-phone-result pm" style={room ? { '--pm-low': `${Math.round(room.size.height - room.free.bottom)}px` } as CSSProperties : undefined} role="region" aria-label={label}>
    {view && <GameMap {...map} flag={seen ? null : map.flag ?? null} interactive initial={view.camera} viewPadding={view.padding} onReady={ready}>{over && shown && room && over(shown, { view, size: room.size, free: room.free, flat })}</GameMap>}
    <i className="pm-fade" />
    <div ref={words} className="geo-clue"><span className="geo-clue-text"><strong style={questionSize(title)}>{title}</strong></span></div>
    <div ref={card} className="geo-action pm-foot">
      {said && <p className="pm-said">{said}</p>}
      <div className={`pm-card${place === null ? '' : ' has-medal'}`}>
        {place !== null && <span className={`mg-medal${place <= 3 ? ` is-${place}` : ''}`} aria-hidden="true">{place}</span>}
        <div className="pm-middle">{earned === 0n ? <b className="r-verdict-points is-none">0</b> : <ResultPoints earned={earned} />}
          <p className="pm-fact" role="status">{fact}</p></div>
        {/* Your place in the game (not in the arcade, which has its own standing); nothing when the room hides scores. */}
        {!state.arcade && <PlaceCard state={state} stage={stage} trophy />}
      </div>
    </div>
  </div>;
}
