import { GEO_ASKS, GEO_RULES, geoRule, OSM_THINGS, type GeoAsk, type GeoCount, type GeoRules, type MinigameSettings, type OsmThing } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { Dropdown } from '../../ui/dropdown.js';
import type { IconName } from '../../presentation/icons.js';
import { PlaceSearch } from './editor-places.js';

type Settings = MinigameSettings<'where-in-the-world'>;
const ASK_LABELS: Record<GeoAsk, 'edAskPeople' | 'edAskMetres' | 'edAskSeats' | 'edAskKm2' | 'edAskOsm' | 'edAskTemperature' | 'edAskTime' | 'edAskBikes' | 'edAskOwn'> = {
  people: 'edAskPeople', metres: 'edAskMetres', seats: 'edAskSeats', km2: 'edAskKm2', osm: 'edAskOsm', temperature: 'edAskTemperature', time: 'edAskTime', bikes: 'edAskBikes', own: 'edAskOwn',
};
// Each number's icon in Also ask and What to count (page 55, “with icons”).
const ASK_ICONS: Record<GeoAsk, IconName> = { people: 'users', metres: 'triangle', seats: 'armchair', km2: 'square', osm: 'map-pin', temperature: 'sun', time: 'clock', bikes: 'route', own: 'pencil' };
const OSM_ICONS: Record<OsmThing, IconName> = { bridges: 'waves', cafes: 'coffee', playgrounds: 'smile', 'traffic-signals': 'circle-dot', 'bike-parking': 'route', 'drinking-water': 'droplet' };
const OSM_LABELS: Record<OsmThing, 'osmBridges' | 'osmCafes' | 'osmPlaygrounds' | 'osmTrafficSignals' | 'osmBikeParking' | 'osmDrinkingWater'> = {
  bridges: 'osmBridges', cafes: 'osmCafes', playgrounds: 'osmPlaygrounds', 'traffic-signals': 'osmTrafficSignals', 'bike-parking': 'osmBikeParking', 'drinking-water': 'osmDrinkingWater',
};

/**
 * The Game tab's rules of the other map games (page 46, board 14), under the places card. A rule left at its standard is
 * not saved, so the game keeps following the standard.
 */
export type GeoRulePart = 'near' | 'turn' | 'start' | 'compassOnly' | 'each' | 'wrongMs' | 'within' | 'showKm' | 'brushes' | 'outside' | 'which' | 'ask' | 'step';
/** `only`: the parts behind one button of the set-up window (canvas page 67); all of them on the Game tab. */
export function GeoPlayRules({ settings, only, onSettings }: { settings: Settings; only?: readonly GeoRulePart[]; onSettings: (next: Settings, field: string) => void }) {
  const g = useTexts('where-in-the-world');
  const play = settings.play ?? 'pin'; const rules = settings.rules ?? {};
  const setRule = <K extends keyof GeoRules>(key: K, value: GeoRules[K] | undefined, standard?: GeoRules[K]) => {
    const next: GeoRules = { ...rules }; if (value === undefined || value === standard) delete next[key]; else next[key] = value;
    const copy = { ...settings }; if (Object.keys(next).length) copy.rules = next; else delete copy.rules; onSettings(copy, `rule-${key}`);
  };
  const number = (key: 'near' | 'each' | 'wrongMs' | 'within', label: string, step: number, unit?: string, scale = 1) => <StepperRow label={label} value={geoRule(rules, key) / scale} step={step / scale}
    min={GEO_RULES[key].min / scale} max={GEO_RULES[key].max / scale} {...(unit ? { unit } : {})} onChange={value => setRule(key, Math.round(value * scale), GEO_RULES[key].standard)} />;
  const count = settings.count; const on = (part: GeoRulePart) => !only || only.includes(part);
  const setCount = (next: GeoCount | undefined) => { const copy = { ...settings }; if (next) copy.count = next; else delete copy.count; onSettings(copy, 'count'); };
  return <div className="geo-play-rules">
    {on('near') && (play === 'flag' || play === 'shape') && number('near', g('edNear'), 50)}
    {on('turn') && play === 'shape' && <SwitchRow label={g('edTurn')} hint={g('edTurnHint')} on={rules.turn === true} onChange={on => setRule('turn', on || undefined)} />}
    {play === 'compass' && <>
      {on('start') && <><p className="geo-play-rules-label">{g('edFrom')}{settings.start ? <strong> · {settings.start.name}</strong> : null}</p>
      <PlaceSearch disabled={false} placeholder={g('edFromSearch')} onPick={round => onSettings({ ...settings, start: { at: round.answer.at, name: round.answer.name ?? g('edFrom') } }, 'start')} />
      <p className="hint">{g('edToHint')}</p></>}
      {on('compassOnly') && <SwitchRow label={g('edCompassOnly')} hint={g('edCompassOnlyHint')} on={rules.compassOnly === true} onChange={on => setRule('compassOnly', on || undefined)} />}
    </>}
    {play === 'neighbours' && <>{on('each') && number('each', g('edEach'), 10)}{on('wrongMs') && number('wrongMs', g('edWrong'), 500, 's', 1000)}</>}
    {play === 'hot-cold' && <>{on('within') && number('within', g('edWithin'), 50, 'km')}
      {on('showKm') && <SwitchRow label={g('edShowKm')} hint={g('edShowKmHint')} on={rules.showKm !== false} onChange={on => setRule('showKm', on ? undefined : false)} />}</>}
    {play === 'paint' && <>
      {on('brushes') && <SwitchRow label={g('edBrushes')} hint={g('edBrushesHint')} on={rules.brushes !== false} onChange={on => setRule('brushes', on ? undefined : false)} />}
      {on('outside') && <StepperRow label={g('edOutside')} value={rules.outside ?? GEO_RULES.outside.standard} step={0.5} min={GEO_RULES.outside.min} max={GEO_RULES.outside.max} unit="×"
        onChange={value => setRule('outside', value, GEO_RULES.outside.standard)} />}
    </>}
    {play === 'pin' && <>
      {on('which') && <label>{g('edAlsoAsk')}<Dropdown value={count?.ask ?? ''} onChange={value => { const ask = value as GeoAsk | ''; setCount(ask ? { ...(count ?? {}), ask, ...(ask === 'osm' ? { osm: count?.osm ?? 'cafes' } : {}) } as GeoCount : undefined); }}
        options={[{ value: '', label: g('edAskNothing'), icon: 'map-pin-off' }, ...GEO_ASKS.map(ask => ({ value: ask, label: g(ASK_LABELS[ask]), icon: ASK_ICONS[ask] }))]} /></label>}
      {on('ask') && <>
      {count?.ask === 'osm' && <label>{g('edOsmThing')}<Dropdown value={count.osm ?? 'cafes'} onChange={value => setCount({ ...count, osm: value as OsmThing })}
        options={OSM_THINGS.map(thing => ({ value: thing, label: g(OSM_LABELS[thing]), icon: OSM_ICONS[thing] }))} /></label>}
      {count?.ask === 'own' && <p className="hint">{g('edAskOwnHint')}</p>}
      {count && ['temperature', 'time', 'bikes'].includes(count.ask) && <p className="hint">{g('edAskLiveHint')}</p>}</>}
      {on('step') && count && count.ask !== 'temperature' && count.ask !== 'time' && <Segmented label={g('edSliderStep')} value={String(count.step ?? 10)} onChange={value => { const { step: _step, ...rest } = count; setCount(value === '10' ? rest : { ...rest, step: 2 }); }}
        choices={[{ value: '10', label: '×10' }, { value: '2', label: '×2' }]} />}
      {on('ask') && count && <Segmented label={g('edCountsFor')} value={count.share ?? 'half'} onChange={value => { const { share: _share, ...rest } = count; setCount(value === 'half' ? rest : { ...rest, share: value }); }}
        choices={[{ value: 'half', label: g('edHalf') }, { value: 'third', label: g('edThird') }, { value: 'tenth', label: g('edTenth') }]} />}
    </>}
  </div>;
}
