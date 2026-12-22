import { useEffect, useId, useRef, useState } from 'react';
import './geo.css';
import { GEO_FULL_POINTS_MILLI, GEO_HALVE_PRESETS, GeoPlaceHitSchema, GeoPlaceSchema, minigameScoring, type GeoAnswer, type GeoAnswerKind, type GeoPlaceHit, type GeoPlaceKind, type MinigameScoring, type MinigameSettings } from '@party/contracts';
import { z } from 'zod';
import { useTexts } from '../../i18n/texts.js';
import { Icon, type IconName } from '../../presentation/icons.js';
import { roomApi } from '../../room/api.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { GameMap, type MapApi } from '../../maps/game-map.js';

type Settings = MinigameSettings<'where-in-the-world'>;
const KIND_ICON: Record<GeoPlaceKind, IconName> = { city: 'building-2', spot: 'map-pin', region: 'map', country: 'flag' };
const HitsSchema = z.array(GeoPlaceHitSchema);

/**
 * Where in the world? in the editor (board GG “Editor · the answer is a spot, a city, a region or a country”), in app
 * colours on a light map: what kind the answer is, a place search on our own server (results tagged City, Spot,
 * Region or Country), the flag to drag (or the map to tap) for a spot, and the round's settings. Searching never asks
 * an outside geocoder: the places come from Overture Maps, imported into our database.
 */
export function GeoEditorFields({ settings, scoring, onSettings, onScoring }: {
  settings: Settings; scoring: unknown; onSettings: (next: Settings, field: string) => void; onScoring: (next: MinigameScoring | undefined) => void;
}) {
  const g = useTexts('where-in-the-world');
  const answer = settings.answer;
  const halve = minigameScoring('where-in-the-world', scoring, settings);
  const [kind, setKind] = useState<GeoAnswerKind>(answer.kind);
  useEffect(() => setKind(answer.kind), [answer.kind]);
  const [query, setQuery] = useState(''); const [hits, setHits] = useState<GeoPlaceHit[] | null>(null); const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [picking, setPicking] = useState<string | null>(null);
  const api = useRef<MapApi | null>(null); const listId = useId();

  // Search as you type, on our own server, a quarter second after the last key.
  useEffect(() => {
    const words = query.trim();
    if (words.length < 2) { setHits(null); setStatus('idle'); return; }
    let stale = false; setStatus('busy');
    const timer = setTimeout(() => {
      void roomApi<unknown>(`/api/host/geo/places?q=${encodeURIComponent(words)}`).then(data => { if (!stale) { setHits(HitsSchema.parse(data)); setStatus('idle'); } })
        .catch(() => { if (!stale) { setHits(null); setStatus('failed'); } });
    }, 250);
    return () => { stale = true; clearTimeout(timer); };
  }, [query]);

  const setAnswer = (next: GeoAnswer, field = 'answer') => onSettings({ ...settings, answer: next }, field);
  const pick = async (hit: GeoPlaceHit) => {
    setPicking(hit.id);
    try {
      const place = GeoPlaceSchema.parse(await roomApi<unknown>(`/api/host/geo/places/${encodeURIComponent(hit.id)}`));
      const label = [place.name, place.kind === 'country' ? '' : place.country].filter(Boolean).join(', ');
      // A spot, or a place without an outline: its point. Otherwise its outline, as the kind chosen (or the place's own).
      const asKind: GeoAnswerKind = kind === 'spot' || !place.outline ? 'spot' : place.kind === 'spot' ? kind : place.kind;
      setAnswer(asKind === 'spot' || !place.outline ? { kind: 'spot', at: place.at, name: label } : { kind: asKind, at: place.at, name: place.name, outline: place.outline });
      setQuery(''); setHits(null);
      if (api.current) api.current.flyTo({ center: place.at, zoom: place.kind === 'country' ? 4 : place.kind === 'region' ? 6.5 : place.kind === 'city' ? 9.5 : 13 }, 900);
    } catch { setStatus('failed'); } finally { setPicking(null); }
  };
  const chooseKind = (next: GeoAnswerKind) => {
    setKind(next);
    if (next === 'spot' && answer.kind !== 'spot') setAnswer({ kind: 'spot', at: answer.at, name: answer.name });
    // Another area kind for the same outline (a city-state is a city and a country); a spot has no outline to use yet.
    else if (next !== 'spot' && answer.kind !== 'spot') setAnswer({ ...answer, kind: next });
  };
  const area = answer.kind === 'spot' ? null : answer;
  const placeLine = area ? g(area.kind === 'city' ? 'edTagCity' : area.kind === 'region' ? 'edTagRegion' : 'edTagCountry') : null;

  return <div className="geo-editor">
    <Segmented label={g('edAnswerIs')} value={kind} onChange={chooseKind}
      choices={[{ value: 'spot', label: g('edSpot') }, { value: 'city', label: g('edCity') }, { value: 'region', label: g('edRegion') }, { value: 'country', label: g('edCountry') }]} />
    {kind !== answer.kind && <p className="hint">{g('edPickArea')}</p>}

    <div className="geo-editor-search">
      <label className="geo-editor-search-box"><Icon name="search" size={16} /><span className="visually-hidden">{g('edSearch')}</span>
        <input type="search" value={query} placeholder={g('edSearchPlaceholder')} autoComplete="off" role="combobox" aria-expanded={Boolean(hits?.length)} aria-controls={listId}
          onChange={event => setQuery(event.currentTarget.value)} /></label>
      {hits && hits.length > 0 && <ul className="geo-editor-hits" id={listId} role="listbox" aria-label={g('edSearch')}>
        {hits.map(hit => <li key={hit.id} role="option" aria-selected={false}>
          <button type="button" className="geo-editor-hit" disabled={picking !== null} onClick={() => void pick(hit)}>
            <Icon name={KIND_ICON[hit.kind]} size={16} />
            <span className="geo-editor-hit-name"><strong>{hit.name}</strong><span>{[hit.region, hit.country].filter(Boolean).join(', ')}</span></span>
            <span className="geo-editor-tag">{g(hit.kind === 'city' ? 'edTagCity' : hit.kind === 'region' ? 'edTagRegion' : hit.kind === 'country' ? 'edTagCountry' : 'edTagSpot')}</span>
          </button></li>)}
      </ul>}
      {(hits?.length === 0 || status === 'failed') && <p className="hint" role="status">{g(status === 'failed' ? 'edSearchFailed' : 'edNoPlaces')}</p>}
    </div>

    <GameMap view="flat" light label={g('edMapLabel')} pinSize={[28, 36]} initial={{ center: answer.at, zoom: answer.kind === 'spot' ? 3 : answer.kind === 'country' ? 4 : answer.kind === 'region' ? 6.5 : 9.5 }}
      className="geo-editor-map" onReady={map => { api.current = map; }} area={area?.outline ?? null} flag={{ at: answer.at, scale: 1 }}
      onFlagMove={at => setAnswer({ ...answer, at }, 'answer-at')} onTap={at => { if (answer.kind === 'spot') setAnswer({ ...answer, at }, 'answer-at'); }} />
    <p className="hint">{g(answer.kind === 'spot' ? 'edDragFlag' : 'edDragArea')}</p>

    <div className="geo-editor-answer">
      <span className="geo-editor-answer-icon" aria-hidden="true"><Icon name={KIND_ICON[answer.kind]} size={18} /></span>
      <span className="geo-editor-answer-name"><strong>{answer.name ?? g('edUnnamedSpot')}</strong>
        <span>{placeLine ?? `${answer.at.lat.toFixed(4)}, ${answer.at.lon.toFixed(4)}`}</span></span>
    </div>

    {answer.kind !== 'spot' && <SwitchRow label={g('edInside')} hint={g('edInsideHint')} on={settings.inside !== false}
      onChange={on => { const next = { ...settings }; if (on) delete next.inside; else next.inside = false; onSettings(next, 'inside'); }} />}
    {halve?.kind === 'halve' && <>
      <StepperRow label={g('edHalve')} unit={g('edKm')} min={1} max={20000} value={halve.distance}
        onChange={distance => onScoring({ kind: 'halve', distance, pointsMilli: halve.pointsMilli || GEO_FULL_POINTS_MILLI })} />
      <div className="geo-editor-presets" role="group" aria-label={g('edHalve')}>
        {GEO_HALVE_PRESETS.map(preset => <button key={preset.key} type="button" className="ui-press" aria-pressed={halve.distance === preset.km}
          onClick={() => onScoring({ kind: 'halve', distance: preset.km, pointsMilli: halve.pointsMilli || GEO_FULL_POINTS_MILLI })}>
          {g(preset.key === 'world' ? 'edPresetWorld' : preset.key === 'europe' ? 'edPresetEurope' : preset.key === 'country' ? 'edPresetCountry' : 'edPresetCity', { km: preset.km.toLocaleString('en') })}</button>)}
      </div>
      <p className="hint">{g(answer.kind === 'spot' || settings.inside === false ? 'edHalveHint' : 'edHalveEdgeHint')}</p>
    </>}
    <Segmented label={g('edPlayersSee')} value={settings.view ?? 'globe'}
      onChange={view => { const next = { ...settings }; if (view === 'globe') delete next.view; else next.view = 'flat'; onSettings(next, 'view'); }}
      choices={[{ value: 'globe', label: g('globe'), icon: 'globe' }, { value: 'flat', label: g('flat'), icon: 'map' }]} />
    <p className="hint">{g('edViewHint')}</p>
    {answer.kind !== 'spot' && <SwitchRow label={g('edShowArea')} on={settings.showArea === true}
      onChange={on => { const next = { ...settings }; if (on) next.showArea = true; else delete next.showArea; onSettings(next, 'show-area'); }} />}
  </div>;
}
