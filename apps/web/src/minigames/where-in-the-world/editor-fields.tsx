import './geo.css';
import { geoRounds, type GeoAnswer, type GeoAnswerKind, type MinigameSettings } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { Dropdown } from '../../ui/dropdown.js';
import { GeoPlacesCard } from './editor-places.js';
import { FogSwitch } from './editor-map.js';
import { GeoPlayRules } from './editor-rules.js';

type Settings = MinigameSettings<'where-in-the-world'>;
type Clue = NonNullable<Settings['clue']>;

/** The answer as another kind: an area kind keeps its outline; a spot has none, so it stays a spot. */
const asKind = (answer: GeoAnswer, kind: GeoAnswerKind): GeoAnswer =>
  kind === 'spot' ? { kind: 'spot', at: answer.at, ...(answer.name ? { name: answer.name } : {}), ...(answer.names ? { names: answer.names } : {}) }
    : answer.kind === 'spot' ? answer : { ...answer, kind };

/**
 * Where in the world? in the editor (page 46): the places card (Choose places opens the Places window), the clue and
 * what the answer is. `compact`: the Game tab's Rules (board 02: Clue and Answer side by side); else Configure
 * minigame › Settings (board 06: the clue as tiles, the answer kinds in a row). Points are on the Points tab.
 */
export type GeoEditorPart = 'places' | 'clue' | 'answer' | 'street-who' | 'street-walk';
export function GeoEditorFields({ settings, compact = false, only, onSettings }: {
  /** The parts behind one button of the set-up window (canvas page 67). */ only?: readonly GeoEditorPart[];
  settings: Settings; compact?: boolean; onSettings: (next: Settings, field: string) => void;
}) {
  const g = useTexts('where-in-the-world');
  const rounds = settings.draw?.live ? [] : geoRounds(settings);
  const clue: Clue = settings.clue ?? 'photo';
  const kind = settings.answer.kind;
  const setClue = (next: Clue) => { const copy = { ...settings }; if (next === 'photo') delete copy.clue; else copy.clue = next; onSettings(copy, 'clue'); };
  const setKind = (next: GeoAnswerKind) => {
    const places = settings.places?.map(round => ({ ...round, answer: asKind(round.answer, next) }));
    onSettings({ ...settings, answer: asKind(settings.answer, next), ...(places ? { places } : {}) }, 'answer-kind');
  };
  const kindChoices = [{ value: 'spot' as const, label: g('edSpotA'), icon: 'map-pin' as const }, { value: 'city' as const, label: g('edCityA'), icon: 'building-2' as const }, { value: 'region' as const, label: g('edRegionA'), icon: 'map' as const }, { value: 'country' as const, label: g('edCountryA'), icon: 'flag' as const }];
  const clueChoices = [{ value: 'name' as const, label: g('clueName'), icon: 'type' as const }, { value: 'photo' as const, label: g('clueTilePicture'), icon: 'image' as const },
    { value: 'text' as const, label: g('clueRiddle'), icon: 'text' as const }, { value: 'street' as const, label: g('clueStreet'), icon: 'eye' as const }];
  // Street view (page 46, board 06): who looks around, and whether players may walk along the street.
  const street = settings.street ?? {};
  const setStreet = (next: NonNullable<Settings['street']>) => { const copy = { ...settings }; if (Object.keys(next).length) copy.street = next; else delete copy.street; onSettings(copy, 'street'); };
  const missing = clue === 'street' && rounds.some(round => !round.street);
  // A kind without an outline for some place: those places stay spots.
  const noOutline = kind !== 'spot' && rounds.some(round => round.answer.kind === 'spot');

  const on = (part: GeoEditorPart) => !only || only.includes(part);
  return <div className="geo-editor">
    {on('places') && <GeoPlacesCard settings={settings} onSettings={onSettings} />}
    {!only && <GeoPlayRules settings={settings} onSettings={onSettings} />}
    {compact ? <div className="field-pair geo-editor-pair">
      <label>{g('clue')}<Dropdown value={clue} onChange={value => setClue(value as Clue)} options={clueChoices} /></label>
      <label>{g('answer')}<Dropdown value={kind} onChange={value => setKind(value as GeoAnswerKind)} options={kindChoices} /></label>
    </div> : <>
      {on('clue') && <Segmented tiles label={g('theClue')} value={clue} onChange={setClue} choices={clueChoices} />}
      {on('answer') && <Segmented {...(only ? { tiles: true } : {})} label={g('edAnswerIs')} value={kind} onChange={setKind} choices={kindChoices} />}
    </>}
    {on('answer') && noOutline && <p className="hint">{g('edPickArea')}</p>}
    {on('clue') && clue === 'text' && <p className="hint">{g('clueRiddleHint')}</p>}
    {(on('clue') || on('street-who')) && missing && <p className="hint warn">{g('streetMissing')}</p>}
    {clue === 'street' && !compact && <>
      {on('street-who') && <Segmented label={g('streetWho')} value={street.who ?? 'everyone'} onChange={value => { const { who: _who, ...rest } = street; setStreet(value === 'everyone' ? rest : { ...rest, who: 'host' }); }}
        choices={[{ value: 'everyone', label: g('streetWhoAll') }, { value: 'host', label: g('streetWhoHost') }]} />}
      {on('street-walk') && <SwitchRow label={g('streetWalk')} hint={g('streetWalkHint')} on={street.walk !== false}
        onChange={on => { const { walk: _walk, ...rest } = street; setStreet(on ? rest : { ...rest, walk: false }); }} />}
    </>}
    {compact && <FogSwitch settings={settings} onSettings={onSettings} />}
    {!compact && on('answer') && <>
      {kind !== 'spot' && <SwitchRow label={g('edInside')} hint={g('edInsideHint')} on={settings.inside !== false}
        onChange={on => { const next = { ...settings }; if (on) delete next.inside; else next.inside = false; onSettings(next, 'inside'); }} />}
      {kind !== 'spot' && <SwitchRow label={g('edShowArea')} on={settings.showArea === true}
        onChange={on => { const next = { ...settings }; if (on) next.showArea = true; else delete next.showArea; onSettings(next, 'show-area'); }} />}
    </>}
  </div>;
}
