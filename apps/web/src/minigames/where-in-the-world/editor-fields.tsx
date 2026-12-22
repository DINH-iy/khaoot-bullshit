import './geo.css';
import { geoRounds, type GeoAnswer, type GeoAnswerKind, type MinigameSettings } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { GeoPlacesCard } from './editor-places.js';
import { FogSwitch } from './editor-map.js';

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
export function GeoEditorFields({ settings, compact = false, onSettings }: {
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
  const kindChoices = [{ value: 'spot' as const, label: g('edSpotA') }, { value: 'city' as const, label: g('edCityA') }, { value: 'region' as const, label: g('edRegionA') }, { value: 'country' as const, label: g('edCountryA') }];
  const clueChoices = [{ value: 'name' as const, label: g('clueName'), icon: 'type' as const }, { value: 'photo' as const, label: g('clueTilePicture'), icon: 'image' as const },
    { value: 'text' as const, label: g('clueRiddle'), icon: 'text' as const }];
  // A kind without an outline for some place: those places stay spots.
  const noOutline = kind !== 'spot' && rounds.some(round => round.answer.kind === 'spot');

  return <div className="geo-editor">
    <GeoPlacesCard settings={settings} onSettings={onSettings} />
    {compact ? <div className="field-pair geo-editor-pair">
      <label>{g('clue')}<select value={clue} onChange={event => setClue(event.currentTarget.value as Clue)}>
        {clueChoices.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
      <label>{g('answer')}<select value={kind} onChange={event => setKind(event.currentTarget.value as GeoAnswerKind)}>
        {kindChoices.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
    </div> : <>
      <Segmented tiles label={g('theClue')} value={clue} onChange={setClue} choices={clueChoices} />
      <Segmented label={g('edAnswerIs')} value={kind} onChange={setKind} choices={kindChoices} />
    </>}
    {noOutline && <p className="hint">{g('edPickArea')}</p>}
    {clue === 'text' && <p className="hint">{g('clueRiddleHint')}</p>}
    {compact && <FogSwitch settings={settings} onSettings={onSettings} />}
    {!compact && <>
      {kind !== 'spot' && <SwitchRow label={g('edInside')} hint={g('edInsideHint')} on={settings.inside !== false}
        onChange={on => { const next = { ...settings }; if (on) delete next.inside; else next.inside = false; onSettings(next, 'inside'); }} />}
      {kind !== 'spot' && <SwitchRow label={g('edShowArea')} on={settings.showArea === true}
        onChange={on => { const next = { ...settings }; if (on) next.showArea = true; else delete next.showArea; onSettings(next, 'show-area'); }} />}
    </>}
  </div>;
}
