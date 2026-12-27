import { DEFAULT_TEAM_NAMES, outcomeGame } from '@party/contracts';
import { playOrder } from '../../scene/translations.js';
import { teamCount, type Form } from '../../scene/settings/team-form.js';
import type { Definition, Stage } from '../../model.js';
import { cleanLetters } from './custom.js';

/** The game's teams by name, for *In a team*: those of its Pick teams scenes and of scenes with teams of their own; else the standard first two. */
export function gameTeams(definition: Definition): string[] {
  const forms = definition.nodes.flatMap(node => node.stages).flatMap(stage => {
    const lineup = (stage['play'] as { lineup?: { form?: Form } } | undefined)?.lineup; return [stage['form'] as Form | undefined, lineup?.form].filter(form => form?.split);
  });
  const names = forms.flatMap(form => Array.from({ length: teamCount(form!) }, (_, at) => form!.names?.[at] ?? DEFAULT_TEAM_NAMES[at] ?? '')).filter(name => name.trim() && cleanLetters(name) === name);
  return names.length ? names.filter((name, at) => names.findIndex(other => other.toLowerCase() === name.toLowerCase()) === at) : DEFAULT_TEAM_NAMES.slice(0, 2);
}

/** A scene somebody can win or lose, as *Won* names it: by its own text, or by its key when that has no place in a chain. */
export interface GameScene { name: string; game: string }
const SCORELESS = ['info', 'teams', 'route'];
const plays = (stage: Stage) => !SCORELESS.includes(stage.kind);
export function gameScenes(definition: Definition): GameScene[] {
  const order = playOrder(definition); const at = (key: string) => { const place = order.indexOf(key); return place < 0 ? order.length : place; };
  const scenes = [...definition.nodes].sort((a, b) => at(a.key) - at(b.key)).flatMap(node => {
    const stage = node.stages.find(plays); if (!stage) return [];
    const text = String(stage.prompt ?? '').trim(); const fits = text && cleanLetters(text) === text && !text.includes('"') && outcomeGame(text) !== 'last';
    return [{ name: text.replace(/\s+/g, ' ') || node.key, game: fits ? text : node.key }];
  });
  return scenes.filter((scene, index) => scenes.findIndex(other => outcomeGame(other.game) === outcomeGame(scene.game)) === index);
}
