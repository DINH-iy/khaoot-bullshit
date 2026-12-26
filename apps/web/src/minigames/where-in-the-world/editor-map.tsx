import type { CSSProperties } from 'react';
import { geoNoBorders, geoTapStandard, GEO_FOG_KM, TAP_PLAYS, type GeoMap, type GeoMapKind, type MinigameSettings } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { PlacesWorld } from './places-world.js';
import { geoMapView } from './map-view.js';
import './editor-map.css';

type Settings = MinigameSettings<'where-in-the-world'>;
const KINDS: { kind: GeoMapKind; text: 'mapFull' | 'mapCoast' | 'mapFog' | 'mapBlind' | 'mapNoBorders' }[] = [
  { kind: 'full', text: 'mapFull' }, { kind: 'coast', text: 'mapCoast' }, { kind: 'fog', text: 'mapFog' }, { kind: 'blind', text: 'mapBlind' }];
// The games played by tapping a country or area: the full map or no borders (the standard of Neighbours), nothing else.
const TAP_KINDS: typeof KINDS = [{ kind: 'full', text: 'mapFull' }, { kind: 'coast', text: 'mapNoBorders' }];
const STANDARD: Required<Pick<GeoMap, 'names' | 'canSwitch'>> = { names: false, canSwitch: true };

/** The scene's `map` with one change; standards are left out, so a scene that keeps them saves nothing new. */
function withMap(settings: Settings, change: Partial<GeoMap>): Settings {
  const next: Record<string, unknown> = { ...settings.map, ...change };
  for (const [key, value] of Object.entries(next)) {
    if (value === undefined || (key === 'see' && value === geoTapStandard(settings.play)) || (key === 'fogKm' && value === GEO_FOG_KM.standard) || (key === 'screen' && value === 'clue') || (key === 'fogLines' && value === true)
      || ((key === 'fogLifts' || key === 'tapCost') && value === false) || (key in STANDARD && value === STANDARD[key as keyof typeof STANDARD])) delete next[key];
  }
  const { map: _map, ...rest } = settings;
  return Object.keys(next).length ? { ...rest, map: next as GeoMap } : rest;
}

/** “One tap clears”: 100 to 2,000 km (page 46, board 07; the Game tab's Rules shows it under Fog of war). */
export function FogRadius({ settings, onSettings }: { settings: Settings; onSettings: (next: Settings, field: string) => void }) {
  const g = useTexts('where-in-the-world'); const look = geoMapView(settings.map);
  const share = (look.fogKm - GEO_FOG_KM.min) / (GEO_FOG_KM.max - GEO_FOG_KM.min);
  return <div className="geo-fog-radius">
    <div className="geo-fog-radius-head"><label htmlFor="geo-fog-km">{g('mapTapClears')}</label><b>{g('mapKm', { km: look.fogKm.toLocaleString('en') })}</b></div>
    <input id="geo-fog-km" type="range" className="geo-range" min={GEO_FOG_KM.min} max={GEO_FOG_KM.max} step={50} value={look.fogKm} style={{ '--geo-range': `${share * 100}%` } as CSSProperties}
      onChange={event => onSettings(withMap(settings, { fogKm: event.currentTarget.valueAsNumber }), 'fog-km')} />
    <span className="geo-fog-radius-ends"><span>{g('mapFogSmall')}</span><span>{g('mapFogLarge')}</span></span>
  </div>;
}

/** The Rules' Fog of war switch (page 46, board 02), with the radius once it is on. */
export function FogSwitch({ settings, onSettings }: { settings: Settings; onSettings: (next: Settings, field: string) => void }) {
  const g = useTexts('where-in-the-world'); const on = settings.map?.see === 'fog';
  return <>
    <SwitchRow label={g('mapFog')} hint={g('mapFogHint')} on={on} onChange={value => onSettings(withMap(settings, { see: value ? 'fog' : 'full' }), 'map-see')} />
    {on && <FogRadius settings={settings} onSettings={onSettings} />}
  </>;
}

/**
 * The set-up window › Map (page 46, board 07, with page 43's extras the owner chose on 22 Dec): what players see of
 * the map, how far a tap clears the fog (and whether it lifts by itself or taps cost points), how the map starts and
 * whether players may switch it, the names on it, and what the shared screen shows while guessing.
 */
export function GeoMapFields({ settings, onSettings }: { settings: Settings; onSettings: (next: Settings, field: string) => void }) {
  const g = useTexts('where-in-the-world');
  const tap = settings.play !== undefined && TAP_PLAYS.includes(settings.play);
  // A tap game shows only Full or No borders (fog and blind from another game count as the full map there).
  const look = { ...geoMapView(settings.map), ...(tap ? { see: geoNoBorders(settings.play, settings.map) ? 'coast' as const : 'full' as const } : {}) };
  const set = (change: Partial<GeoMap>, field: string) => onSettings(withMap(settings, change), field);
  return <div className="geo-map-fields">
    <span className="geo-map-legend" id="geo-map-what">{g('mapWhat')}</span>
    <div className="geo-map-kinds" role="group" aria-labelledby="geo-map-what">
      {(tap ? TAP_KINDS : KINDS).map(({ kind, text }) => <button key={kind} type="button" className="geo-map-kind ui-press" aria-pressed={look.see === kind} onClick={() => set({ see: kind }, 'map-see')}>
        <span className={`geo-map-thumb is-${kind}`} aria-hidden="true">
          <PlacesWorld className="geo-map-thumb-world" borders={kind === 'full' || kind === 'fog'} width={760} box={[186, 96]} center={{ lat: 46, lon: 8 }}>{place => <i className="geo-map-thumb-pin" style={place({ lat: 39.5, lon: -8.2 })}>M</i>}</PlacesWorld>
        </span>
        <span className="geo-map-kind-name">{g(text)}</span>
      </button>)}
    </div>
    {tap && <p className="geo-map-note"><Icon name="map" size={15} />{g('mapNoBordersHint')}</p>}
    {look.see === 'fog' && <>
      <FogRadius settings={settings} onSettings={onSettings} />
      <SwitchRow label={g('mapFogLines')} hint={g('mapFogLinesHint')} on={look.fogLines} onChange={on => set({ fogLines: on }, 'fog-lines')} />
      <SwitchRow label={g('mapFogLifts')} hint={g('mapFogLiftsHint')} on={look.fogLifts} onChange={on => set({ fogLifts: on }, 'fog-lifts')} />
      <SwitchRow label={g('mapTapCost')} hint={g('mapTapCostHint')} on={look.tapCost} onChange={on => set({ tapCost: on }, 'tap-cost')} />
    </>}
    <Segmented label={g('mapStartsAs')} value={settings.view ?? 'globe'}
      onChange={view => { const next = { ...settings }; if (view === 'globe') delete next.view; else next.view = 'flat'; onSettings(next, 'view'); }}
      choices={[{ value: 'globe', label: g('globe'), icon: 'globe' }, { value: 'flat', label: g('flat'), icon: 'map' }]} />
    <SwitchRow label={g('mapCanSwitch')} hint={g('mapCanSwitchHint')} on={look.canSwitch} onChange={on => set({ canSwitch: on }, 'can-switch')} />
    <SwitchRow label={g('mapNames')} hint={g(look.see === 'coast' || look.see === 'blind' ? 'mapNamesNever' : 'mapNamesHint')} on={look.names && look.see !== 'coast' && look.see !== 'blind'}
      disabled={look.see === 'coast' || look.see === 'blind'} onChange={on => set({ names: on }, 'names')} />
    <Segmented label={g('mapScreen')} value={look.screen} onChange={screen => set({ screen: screen as 'clue' | 'map' }, 'map-screen')}
      choices={[{ value: 'clue', label: g('mapScreenClue') }, { value: 'map', label: g('mapScreenMap') }]} />
    <p className="geo-map-note"><Icon name="palette" size={15} />{g('mapColours')}</p>
  </div>;
}
