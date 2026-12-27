import { drawVoteMs, type DrawShown, type DrawTogetherSettings, type DrawTogetherView, type DrawVerdict, type PaperPart, type RoomSnapshot } from '@party/contracts';
import { translate, type TextKeyOf } from '../../i18n/texts.js';

type Key = TextKeyOf<'draw-together'>;
export type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export const say = (key: Key, values?: Record<string, string | number>) => translate('draw-together', key, values);
/** “Jets’ drawing”, “Tess’s guess”: English puts the owner first; the other languages use the plain name. */
export const whose = (key: Key, name: string) => { const text = say(key, { name }); return /s$/i.test(name) ? text.replace(`${name}’s`, `${name}’`) : text; };
export const drawingOf = (name: string) => whose('drawingOf', name);
export const guessOf = (name: string) => whose('guessOf', name);
/** What a drawing comes to: got it when any team did. */
export const bestVerdict = ({ guesses }: DrawShown): DrawVerdict => { const all = guesses.map(guess => guess.verdict); return all.includes('got') ? 'got' : all.includes('close') ? 'close' : 'no'; };
const first = (text: string) => text.slice(0, 1).toLocaleUpperCase() + text.slice(1);

/** Where a part lies, in words: “bottom left”. */
export function placeName(part: PaperPart): string {
  const across = Math.round(1000 / part.w); const at = Math.round(part.x / part.w);
  if (part.h >= 1000) return say(across === 1 ? 'place.new' : at === 0 ? 'place.left' : at === across - 1 ? 'place.right' : 'place.middle');
  // More than two rows (a big team on one paper) has no short name.
  const top = part.y === 0; if ((!top && part.y + part.h < 1000) || across > 4) return say('place.new');
  const column = at === 0 ? 'Left' : at === across - 1 ? 'Right' : across === 3 ? 'Middle' : at === 1 ? 'Second' : 'Third';
  return say(`place.${top ? 'top' : 'bottom'}${column}` as Key);
}
export const placeYours = (part: PaperPart) => say('placeYours', { place: first(placeName(part)) });

export const settingsOf = (stage: Stage) => stage.minigame!.settings as unknown as DrawTogetherSettings;
/** This phone's team is choosing which guess to send: everyone here has written, or the last part of the time began. */
export function teamChooses(view: DrawTogetherView, settings: DrawTogetherSettings, remaining: number | null): boolean {
  const own = view.own; const team = view.teams.find(entry => entry.teamId === own?.teamId); if (!own || !team || !own.guesses.length) return false;
  return team.members.filter(id => !team.away.includes(id)).every(id => team.wrote.includes(id)) || (remaining !== null && remaining <= drawVoteMs(settings.guessSeconds));
}
/** The phone's line at the top: what stands under the game's name, and the clock of the step it is in. */
export function togetherLine(stage: Stage, remaining: number | null): { sub?: string; left: number | null; total: number | null } {
  const view = stage.minigame?.together; if (!view) return { left: null, total: null };
  const settings = settingsOf(stage); const scenes = view.turns > 1 ? { sub: say('sceneOf', { n: view.turn + 1, total: view.turns }) } : {};
  const all = { left: remaining, total: view.phaseMs };
  switch (view.phase) {
    case 'pick': return all;
    case 'ready': case 'draw': return { ...scenes, ...all };
    case 'scene': return { ...scenes, left: null, total: null };
    case 'guess': {
      const drew = view.film?.teamId === view.own?.teamId; const drawer = view.teams.find(team => team.teamId === view.film?.teamId)?.name ?? '';
      if (drew) return { sub: say('onNow'), ...all };
      const vote = drawVoteMs(settings.guessSeconds); const writing = !teamChooses(view, settings, remaining) && remaining !== null && remaining > vote;
      return { sub: drawingOf(drawer), ...(writing ? { left: remaining - vote, total: (view.phaseMs ?? 0) - vote } : { left: remaining, total: Math.min(vote, view.phaseMs ?? vote) }) };
    }
    case 'judge': return view.own?.drew && view.phaseMs !== null ? all : { left: null, total: null };
    default: return { left: null, total: null };
  }
}
