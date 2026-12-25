import type { DrawTogetherView, MinigameSettings, RoomSnapshot } from '@party/contracts';
import type { ReactNode } from 'react';
import { HopFace, Label, TeamTile, type Waiting } from '../before-results/parts.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { currentLanguage } from '../i18n/language.js';
import { translate } from '../i18n/texts.js';
import { drawerOf } from '../minigames/draw-together/phone.js';
import { HowPicture } from '../how-it-works/picture.js';
import type { HowKey } from '../minigames/shared/frame/how-steps.js';
import type { IconName } from '../presentation/icons.js';
import { geoMapView } from '../minigames/where-in-the-world/map-view.js';
import { geoQuestion, streetOf } from '../minigames/where-in-the-world/people.js';
import { countryName } from '../minigames/where-in-the-world/play-frame.js';
import { countQuestion } from '../minigames/where-in-the-world/count.js';
import type { Stage } from '../results/model.js';
import { at, f, u } from '../results/parts.js';
import { Card } from '../before-results/parts.js';
import { playText as t } from './words.js';

// A map game while everybody plays (canvas page 64): the question over it, and the real map, flag, shape or street in one
// big card. The map is the round's own live one; only what stands around it is this screen's.

const language = () => asGameLanguage(currentLanguage()) ?? 'en';
type Settings = Partial<MinigameSettings<'where-in-the-world'>>;
/** Every map game's own mark. */
export const mapIcon = (stage: Stage): IconName => { const { play = 'pin', count } = (stage.minigame!.settings ?? {}) as Settings; return count ? 'list-ordered' : play === 'pin' ? streetOf(stage).street ? 'camera' : 'map-pin' : ({ flag: 'flag', shape: 'shapes', compass: 'compass', neighbours: 'map', border: 'pencil', 'hot-cold': 'flame', paint: 'brush' } as const)[play]; };
/** The question over the map. */
export function mapQuestion(stage: Stage, state: RoomSnapshot): string {
  const { geoClue, geoCountry, geoCount, settings } = stage.minigame!; const { play = 'pin', count, start } = (settings ?? {}) as Settings; const lang = language(); const name = geoClue ? geoClue.names?.[lang] ?? geoClue.name : '';
  switch (play) {
    case 'flag': return t('flag'); case 'shape': return t('shape'); case 'hot-cold': return t('hotCold'); case 'border': return t('border'); case 'paint': return t('paint', { name });
    case 'neighbours': return t('neighbours', { country: geoCountry ? countryName(geoCountry, lang) : '' });
    case 'compass': return translate('where-in-the-world', 'screenCompassQ', { from: start ? start.names?.[lang] ?? start.name : '', to: name });
    default: if (count && geoCount) return countQuestion(count, geoCount.question, name, lang);
      return geoClue || stage.minigame!.geoOwn || stage.minigame!.geoBy ? geoQuestion(stage, lang, state) : stage.prompt.trim() || t('street');
  }
}
const CARD = [64, 218, 1312, 530] as const;
/** What the round asks about, over the map or in place of it. */
function Asked({ stage }: { stage: Stage }) {
  const { geoFlag, geoShape, geoCountry, geoBorder, geoClue, settings } = stage.minigame!; const { play } = (settings ?? {}) as Settings; const lang = language();
  if (play === 'flag' && geoFlag) return <span className="play-asked"><span className="play-pole"><i /><img src={geoFlag} alt="" /></span></span>;
  if (play === 'shape' && geoShape) return <span className="play-asked"><svg className="play-shape" viewBox="0 0 1000 1000" aria-hidden="true"><path d={geoShape} /></svg></span>;
  if (play === 'neighbours' && geoCountry) return <span className="play-asked is-over">{geoFlag && <img className="play-flag" src={geoFlag} alt="" />}<b className="play-pill-name"><Label text={countryName(geoCountry, lang)} width={600} height={90} size={60} /></b></span>;
  if (play === 'border' && geoBorder) return <span className="play-asked is-over is-pair">{geoBorder.map(code => <b key={code} className="play-pill-name is-dark"><Label text={countryName(code, lang)} width={480} height={80} size={54} /></b>)}</span>;
  if (play === 'paint' && geoClue) return <span className="play-asked is-over is-low"><b className="play-pill-name"><Label text={geoClue.names?.[lang] ?? geoClue.name} width={700} height={70} size={44} /></b></span>;
  return null;
}
/** A place asked by its name has nothing to show: the game's own drawing of How it works. */
const onlyWords = (stage: Stage) => { const { play = 'pin', map } = (stage.minigame!.settings ?? {}) as Settings; return play === 'pin' && !streetOf(stage).street && stage.media?.kind !== 'image' && geoMapView(map).screen !== 'map'; };
export function MapPlay({ stage, live, of, picture }: { stage: Stage; live: ReactNode; of: HowKey; picture: 1 | 2 | 3 }) {
  const { play } = (stage.minigame!.settings ?? {}) as Settings;
  return <Card box={CARD} className="is-won play-live">{onlyWords(stage) ? <span className="ht play-asked"><span style={{ width: u(707), height: u(530) }}><HowPicture of={of} picture={picture} /></span></span> : play === 'flag' || play === 'shape' ? null : live}<Asked stage={stage} /></Card>;
}

/** Draw together: a sheet per team with whose part is where; not a line of what they draw. */
export function TogetherPlay({ view, people }: { view: DrawTogetherView; people: readonly Waiting[] }) {
  const across = view.teams.length > 4 ? 4 : view.teams.length; const down = Math.ceil(view.teams.length / Math.max(1, across)); const width = 1312 / across; const height = 530 / down; const size = Math.min(380, width - 60, height - (view.teams.length > 1 ? 110 : 60)); const lone = view.teams.length === 1;
  return <Card box={CARD} className="is-won">{view.teams.map((team, index) => { const x = index % across * width; const y = Math.floor(index / across) * height; const who = people.find(entry => entry.entrant.key === team.teamId); const parts = team.parts; const cols = Math.ceil(Math.sqrt(parts.length)); const rows = Math.ceil(parts.length / Math.max(1, cols)); const face = Math.min(100, size / Math.max(cols, rows) * .62);
    return <div key={team.teamId} className="res-column" style={{ ...at(x, y, width, height), gap: u(16) }}><span className="play-paper" style={{ width: u(size), height: u(size) }}>
      {Array.from({ length: cols - 1 }, (_, line) => <i key={`c${line}`} className="is-down" style={{ left: `${(line + 1) / cols * 100}%` }} />)}{Array.from({ length: rows - 1 }, (_, line) => <i key={`r${line}`} className="is-across" style={{ top: `${(line + 1) / rows * 100}%` }} />)}
      {parts.map((part, at) => { const id = drawerOf(part); const member = who?.entrant.team?.members.find(entry => entry.id === id); return member && <span key={at} style={{ left: `${(at % cols + .5) / cols * 100}%`, top: `${(Math.floor(at / cols) + .5) / rows * 100}%` }}><HopFace who={{ out: false, done: part.done, entrant: { ...who!.entrant, key: id, person: member, team: null } }} size={face} index={at} /></span>; })}</span>
      {!lone && who && <span className="res-row-in" style={{ gap: u(12) }}><TeamTile who={who} size={48} /><b className="res-cut" style={{ maxWidth: u(width - 100), fontSize: f(32) }}>{team.name}</b></span>}</div>; })}</Card>;
}
