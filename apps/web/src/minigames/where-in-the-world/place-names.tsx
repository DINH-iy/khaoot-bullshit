import type { GeoPoint } from '@party/contracts';
import { Label } from '../../before-results/parts.js';
import type { MapApi } from '../../maps/game-map.js';
import { Spots } from '../../while-playing/map-spots.js';
import type { Size } from '../../while-playing/map-camera.js';
import type { SceneName } from './tap-scene.js';

/** A place by its name on a result's map. `away`: beside its spot, on the side turned from that other place; else `below` it (board pixels, negative above). `start`: with a dot on the spot. */
export interface PlaceName { at: GeoPoint; text: string; away?: GeoPoint; below?: number; start?: boolean }
const NO_ROOM = { left: 0, right: 0, top: 0, bottom: 0, apart: { x: 0, y: 0 } };
export function PlaceNames({ api, size, scale, names, pins, letters = 32 }: { letters?: number; api: MapApi; size: Size; scale: number; names: readonly PlaceName[]; /** The faces that stand on the map: a name goes where fewer of them are. */ pins: readonly GeoPoint[] }) {
  return <>{names.map(name => <Spots key={name.text} api={api} size={size} at={[name.at]} room={NO_ROOM}>{(_, spot) => {
    if (!name.away) return <Pill text={name.text} left={spot.x} top={spot.y + (name.below ?? 0) * scale} />;
    const other = api.project(name.away); const gap = (name.start ? 34 : 62) * scale; const wide = ([...name.text].length * 17 + 48) * scale;
    const crowd = (side: -1 | 1) => pins.filter(pin => { const at = api.project(pin); const from = side < 0 ? spot.x - gap - wide : spot.x + gap; return at.visible && at.x + 44 * scale > from && at.x - 44 * scale < from + wide && at.y > spot.y - 26 * scale && at.y - 106 * scale < spot.y + 26 * scale; }).length;
    const fits = (side: -1 | 1) => side < 0 ? spot.x - gap - wide > 0 : spot.x + gap + wide < size.width; const outward = other.x > spot.x ? -1 as const : 1 as const; const inward = outward < 0 ? 1 as const : -1 as const;
    const side = fits(inward) && (!fits(outward) || crowd(inward) < crowd(outward)) ? inward : outward;
    return <>{name.start && <i className="mr-start" style={{ left: spot.x, top: spot.y }} />}<Pill text={name.text} left={spot.x + side * gap} top={spot.y} side={side} letters={letters} /></>;
  }}</Spots>)}</>;
}
/** The countries of a result by their name, and how many found a neighbour, each where the scene put it. */
export const MapNames = ({ api, size, names }: { api: MapApi; size: Size; names: readonly SceneName[] }) => <>{names.map(name => <Spots key={name.id} api={api} size={size} at={[name.at]} room={NO_ROOM}>{(_, spot) => name.count ? <b className="mr-found" style={{ left: spot.x, top: spot.y }}>{name.text}</b> : <Pill text={name.text} left={spot.x} top={spot.y} letters={name.size} />}</Spots>)}</>;
const Pill = ({ text, left, top, side, letters = 36 }: { text: string; left: number; top: number; side?: -1 | 1; letters?: number }) => <b className={`play-name${side ? side < 0 ? ' is-before' : ' is-after' : ''}`} style={{ left, top }}><Label text={text} width={440} height={42} size={letters} /></b>;
