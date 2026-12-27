import type { DrawTogetherView, MinigameSettings, RoomSnapshot } from '@party/contracts';
import { HopFace, TeamTile, type Waiting } from '../before-results/parts.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { currentLanguage } from '../i18n/language.js';
import { translate } from '../i18n/texts.js';
import { drawerOf } from '../minigames/draw-together/phone-parts.js';
import type { IconName } from '../presentation/icons.js';
import { geoQuestion, streetOf } from '../minigames/where-in-the-world/people.js';
import { countryName } from '../minigames/where-in-the-world/play-frame.js';
import { countQuestion } from '../minigames/where-in-the-world/count.js';
import type { Stage } from '../results/model.js';
import { at, f, u } from '../results/parts.js';
import { Card } from '../before-results/parts.js';
import { playText as t } from './words.js';

// The words of a map game while everybody plays (canvas page 64); its map fills the screen behind them (map-layer.tsx).

const language = () => asGameLanguage(currentLanguage()) ?? 'en';
type Settings = Partial<MinigameSettings<'where-in-the-world'>>;
/** Every map game's own mark. */
export const mapIcon = (stage: Stage): IconName => { const { play = 'pin', count, clue } = (stage.minigame!.settings ?? {}) as Settings; return count ? 'list-ordered' : play === 'pin' ? clue === 'street' || streetOf(stage).street ? 'camera' : 'map-pin' : ({ flag: 'flag', shape: 'shapes', compass: 'compass', neighbours: 'map', border: 'pencil', 'hot-cold': 'flame', paint: 'brush' } as const)[play]; };
/** The question over the map. */
export function mapQuestion(stage: Stage, state: RoomSnapshot, /** Where and how many: the number is asked now. */ number = false): string {
  const { geoClue, geoCountry, geoCount, settings } = stage.minigame!; const { play = 'pin', count, start } = (settings ?? {}) as Settings; const lang = language(); const name = geoClue ? geoClue.names?.[lang] ?? geoClue.name : '';
  switch (play) {
    case 'flag': return t('flag'); case 'shape': return t('shape'); case 'hot-cold': return t('hotCold'); case 'border': return t('border'); case 'paint': return t('paint', { name });
    case 'neighbours': return t('neighbours', { country: geoCountry ? countryName(geoCountry, lang) : '' });
    case 'compass': return translate('where-in-the-world', 'screenCompassQ', { from: start ? start.names?.[lang] ?? start.name : '', to: name });
    default: if (number && count && geoCount) return countQuestion(count, geoCount.question, name, lang);
      return geoQuestion(stage, lang, state);
  }
}
const CARD = [64, 218, 1312, 530] as const;
/** Draw together: a sheet per team with whose part is where; not a line of what they draw. */
export function TogetherPlay({ view, people }: { view: DrawTogetherView; people: readonly Waiting[] }) {
  const across = view.teams.length > 4 ? 4 : view.teams.length; const down = Math.ceil(view.teams.length / Math.max(1, across)); const width = 1312 / across; const height = 530 / down; const size = Math.min(380, width - 60, height - (view.teams.length > 1 ? 110 : 60)); const lone = view.teams.length === 1;
  return <Card box={CARD} className="is-won">{view.teams.map((team, index) => { const x = index % across * width; const y = Math.floor(index / across) * height; const who = people.find(entry => entry.entrant.key === team.teamId); const parts = team.parts; const cols = Math.ceil(Math.sqrt(parts.length)); const rows = Math.ceil(parts.length / Math.max(1, cols)); const face = Math.min(100, size / Math.max(cols, rows) * .62);
    return <div key={team.teamId} className="res-column" style={{ ...at(x, y, width, height), gap: u(16) }}><span className="play-paper" style={{ width: u(size), height: u(size) }}>
      {Array.from({ length: cols - 1 }, (_, line) => <i key={`c${line}`} className="is-down" style={{ left: `${(line + 1) / cols * 100}%` }} />)}{Array.from({ length: rows - 1 }, (_, line) => <i key={`r${line}`} className="is-across" style={{ top: `${(line + 1) / rows * 100}%` }} />)}
      {parts.map((part, at) => { const id = drawerOf(part); const member = who?.entrant.team?.members.find(entry => entry.id === id); return member && <span key={at} style={{ left: `${(at % cols + .5) / cols * 100}%`, top: `${(Math.floor(at / cols) + .5) / rows * 100}%` }}><HopFace who={{ out: false, done: part.done, entrant: { ...who!.entrant, key: id, person: member, team: null } }} size={face} index={at} /></span>; })}</span>
      {!lone && who && <span className="res-row-in" style={{ gap: u(12) }}><TeamTile who={who} size={48} /><b className="res-cut" style={{ maxWidth: u(width - 100), fontSize: f(32) }}>{team.name}</b></span>}</div>; })}</Card>;
}
