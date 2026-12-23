import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { COUNTRIES, countryAtPoint, territoryMap, type CountryShape, type GeoPoint, type TerritoryView } from '@party/contracts';
import { GameMap, type MapApi, type Padding } from '../maps/game-map.js';
import { loadMapShapes } from '../maps/load-shapes.js';
import type { MapMark, MapPin } from '../maps/types.js';
import { useTexts } from '../i18n/texts.js';

/** The gold of the countries a team may take (page 44: “Only those light up gold”); the same gold as the map games' answer. */
export const TERRITORY_GOLD = '#F5B93A';
type Team = TerritoryView['teams'][number];
/** A team's letter, so colour is never the only sign (page 48, board 18). */
export const teamLetter = (team: Pick<Team, 'name'> | undefined) => (team?.name.trim()[0] ?? '?').toUpperCase();
export const teamById = (view: TerritoryView, teamId: string | null | undefined) => view.teams.find(team => team.teamId === teamId);

/** Our own country shapes, once loaded (Territory's map, the country duel). */
export function useShapes(): CountryShape[] | null {
  const [shapes, setShapes] = useState<CountryShape[] | null>(null);
  useEffect(() => { let current = true; void loadMapShapes().then(loaded => { if (current) setShapes(loaded.hi.shapes); }).catch(() => undefined); return () => { current = false; }; }, []);
  return shapes;
}
const labelOf = (code: string): GeoPoint => COUNTRIES.find(country => country.code === code)?.label ?? { lat: 0, lon: 0 };

/**
 * Territory's map (boards 14–25): our own country shapes, each team's land in its colour with its letter, the countries
 * the moving team may take in gold, the country being fought over outlined in gold. The camera shows the whole map, or the
 * country `focus` and its neighbours. Tapping picks a country of the map (`onTap`) or drops a pin (`onPin`).
 */
export function TerritoryMap({ view, screen, gold = [], focus, onTap, onPin, pins, padding, children }: {
  view: TerritoryView; screen: boolean; gold?: string[]; focus?: string | null | undefined; onTap?: ((code: string) => void) | undefined; onPin?: ((at: GeoPoint) => void) | undefined;
  pins?: MapPin[] | undefined; padding?: Padding | undefined; children?: ReactNode;
}) {
  const t = useTexts('territory'); const shapes = useShapes(); const map = territoryMap(view.map);
  const outline = (code: string) => shapes?.find(shape => shape.code === code)?.outline;
  const inMap = useMemo(() => new Set(map.codes), [map]);
  const marks: MapMark[] = useMemo(() => {
    if (!shapes) return [];
    const list: MapMark[] = [];
    for (const [code, teamId] of Object.entries(view.owners)) { const shape = outline(code); const team = teamById(view, teamId); if (shape && team) list.push({ id: `own:${code}`, outline: shape, color: team.color, fill: 0.72, line: 1.4 }); }
    for (const code of gold) { const shape = outline(code); if (shape) list.push({ id: `gold:${code}`, outline: shape, color: TERRITORY_GOLD, fill: 0.28, line: 2 }); }
    if (focus) { const shape = outline(focus); if (shape) list.push({ id: `focus:${focus}`, outline: shape, color: TERRITORY_GOLD, fill: 0.4, line: 3 }); }
    return list;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapes, view.owners, gold.join(), focus, view.teams]);
  const api = useRef<MapApi | null>(null);
  // Every owned country carries its team's letter, kept on its country as the map moves.
  const [, setMoved] = useState(0);
  const [ready, setReady] = useState<MapApi | null>(null);
  useEffect(() => ready?.onMove(() => setMoved(count => count + 1)), [ready]);
  const letters = ready ? Object.entries(view.owners).flatMap(([code, teamId]) => { const team = teamById(view, teamId); const at = ready.project(labelOf(code)); return team && at.visible ? [{ code, team, ...at }] : []; }) : [];
  const fit = (target: MapApi) => {
    const codes = focus ? [focus, ...(map.links[focus] ?? [])] : map.codes;
    const camera = target.cameraFor(codes.map(labelOf), padding ?? (screen ? { top: 160, right: 340, bottom: 80, left: 60 } : { top: 110, right: 30, bottom: 220, left: 30 }), focus ? 5 : 4.5);
    if (camera) target.jumpTo(camera);
  };
  useEffect(() => { if (api.current) fit(api.current); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [focus, view.map]);
  const tap = (at: GeoPoint) => {
    if (onPin) { onPin(at); return; }
    if (!onTap || !shapes) return;
    const code = countryAtPoint(shapes, at); if (code && inMap.has(code)) onTap(code);
  };
  return <GameMap view="flat" label={t('mapLabel')} className="terr-map" marks={marks} pins={pins ?? []} cluster={false}
    interactive={Boolean(onTap || onPin) || !screen} {...(onTap || onPin ? { onTap: tap } : {})} names={false}
    initial={{ center: map.center, zoom: view.map === 'world' ? 1.2 : 3 }} onReady={next => { api.current = next; setReady(next); fit(next); }}>
    <div className="terr-letters" aria-hidden="true">{letters.map(letter => <span key={letter.code} className="terr-letter" style={{ left: letter.x, top: letter.y, background: letter.team.color }}>{teamLetter(letter.team)}</span>)}</div>
    {children}
  </GameMap>;
}
