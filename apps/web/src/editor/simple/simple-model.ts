import { MINIGAME_KEYS } from '@party/contracts';
import { COLUMN_STEP, addScene, connect, deleteScene, isRoute, snap, updateStage, type Definition, type Node, type SceneType, type Stage } from '../model.js';
import type { IconName } from '../controls/icons.js';
import type { TextKeyOf } from '../../i18n/texts.js';
type SimpleKey = TextKeyOf<'editor-simple'>;

// The Simple editor's view of a game: its parts in one line. Everything here writes the same definition the full
// editor does, so a game can move between the two.

type Positions = Record<string, { x: number; y: number }>;
type Texts = (key: SimpleKey, values?: Record<string, string | number>) => string;

export interface Template { key: string; type: SceneType; name: SimpleKey; description: SimpleKey; icon: IconName; fill: (stage: Stage, t: Texts) => Stage }
const prompt = (key: SimpleKey) => (stage: Stage, t: Texts): Stage => ({ ...stage, prompt: t(key) });
/** The nine parts a game is made of here (board Simple_add), each filled in with an example. */
export const TEMPLATES: Template[] = [
  { key: 'question', type: 'quiz', name: 'tQuestion', description: 'dQuestion', icon: 'circle-help',
    fill: (stage, t) => ({ ...stage, prompt: t('exQuiz'), input: { kind: 'choice', layout: 'tiles', options: [{ key: 'a', label: t('exA1') }, { key: 'b', label: t('exA2') }, { key: 'c', label: t('exA3') }, { key: 'd', label: t('exA4') }] } }) },
  { key: 'open', type: 'writing', name: 'tOpen', description: 'dOpen', icon: 'pencil', fill: prompt('exOpen') },
  // Guess the number (the boards' ninth template): a slider from 0 to 1,000; the right number stays in the scoring.
  { key: 'number', type: 'number', name: 'tNumber', description: 'dNumber', icon: 'number',
    fill: (stage, t) => ({ ...stage, prompt: t('exNumber'), input: { kind: 'number', min: 0, max: 1000, step: 10, unit: t('exUnit') } }) },
  { key: 'drawing', type: 'drawing', name: 'tDrawing', description: 'dDrawing', icon: 'palette', fill: prompt('exDrawing') },
  { key: 'photo', type: 'upload', name: 'tPhoto', description: 'dPhoto', icon: 'image', fill: prompt('exPhoto') },
  { key: 'vote', type: 'vote', name: 'tVote', description: 'dVote', icon: 'vote', fill: prompt('exVote') },
  { key: 'minigame', type: 'minigame', name: 'tMinigame', description: 'dMinigame', icon: 'zap', fill: stage => stage },
  { key: 'message', type: 'info', name: 'tMessage', description: 'dMessage', icon: 'message-square-text', fill: (stage, t) => ({ ...stage, title: t('exMessageTitle'), prompt: t('exMessage') }) },
  { key: 'scores', type: 'scoreboard', name: 'tScores', description: 'dScores', icon: 'trophy', fill: prompt('exScores') },
];
export const MINIGAME_COUNT = MINIGAME_KEYS.length;

/** What a part is, in plain words, and its icon. `simple`: it can be changed here (one part, a kind this editor knows). */
export function partKind(node: Node, isStart = false): { name: SimpleKey; icon: IconName; simple: boolean } {
  const stage = node.stages[0]; const input = stage?.['input'] as { kind?: string } | undefined;
  const one = node.stages.length === 1 && !isRoute(node) && !stage?.['spin'] && !Array.isArray(stage?.['draw']);
  if (!stage || !one) return { name: 'kOther', icon: 'workflow', simple: false };
  if (stage.kind === 'collect') return input?.kind === 'choice' ? { name: 'kQuestion', icon: 'circle-help', simple: true } : input?.kind === 'text' ? { name: 'kOpen', icon: 'pencil', simple: true }
    : input?.kind === 'drawing' ? { name: 'kDrawing', icon: 'palette', simple: true } : input?.kind === 'media' ? { name: 'kPhoto', icon: 'image', simple: true } : input?.kind === 'order' ? { name: 'kOrder', icon: 'list-ordered', simple: true } : input?.kind === 'number' ? { name: 'kNumber', icon: 'number', simple: true } : { name: 'kOther', icon: 'workflow', simple: false };
  if (stage.kind === 'vote') return { name: 'kVote', icon: 'vote', simple: true };
  if (stage.kind === 'minigame') return { name: 'kMinigame', icon: 'zap', simple: true };
  if (stage.kind === 'scoreboard') return { name: 'kScores', icon: 'trophy', simple: true };
  if (stage.kind === 'challenge') return { name: 'kChallenge', icon: 'flag', simple: true };
  if (stage.kind === 'info') return { name: isStart ? 'kTitle' : 'kMessage', icon: 'message-square-text', simple: true };
  return { name: 'kOther', icon: 'workflow', simple: false };
}

/** The scenes in the order they play when the game is one line (no party choice, nothing loose); null when it is not. */
export function lineOf(definition: Definition): string[] | null {
  if (definition.nodes.some(isRoute) || definition.edges.some(edge => edge.option)) return null;
  const line: string[] = []; let at: string | undefined = definition.startNodeKey;
  const exists = (key: string) => definition.nodes.some(node => node.key === key);
  while (at && exists(at) && !line.includes(at)) { line.push(at); const from: string = at; at = definition.edges.find(edge => edge.from === from)?.to; }
  return line.length === definition.nodes.length && line.every(key => definition.nodes.some(node => node.key === key)) ? line : null;
}

/** The same scenes played in this order: one arrow from each to the next, the first is the start. The map is laid out as a row. */
export function relink(definition: Definition, positions: Positions, order: string[]): { definition: Definition; positions: Positions } {
  let next: Definition = { ...definition, edges: [], startNodeKey: order[0] ?? definition.startNodeKey };
  for (let index = 0; index + 1 < order.length; index++) next = connect(next, order[index]!, undefined, order[index + 1]!);
  const placed: Positions = { ...positions }; const base = positions[order[0] ?? ''] ?? { x: 0, y: 0 };
  order.forEach((key, index) => { placed[key] = { x: snap(base.x + index * COLUMN_STEP), y: snap(base.y) }; });
  return { definition: next, positions: placed };
}

/** A new part from a template, right after `after` (or at the end); `line` is the play order now. */
export function addPart(definition: Definition, positions: Positions, line: string[], after: string | undefined, template: Template, t: Texts): { definition: Definition; positions: Positions; key: string } {
  const added = addScene(definition, template.type);
  const filled = updateStage(added.definition, added.key, 0, stage => template.fill(stage, t));
  const at = after ? line.indexOf(after) + 1 : line.length;
  const order = [...line.slice(0, at), added.key, ...line.slice(at)];
  return { ...relink(filled, positions, order), key: added.key };
}

export function removePart(definition: Definition, positions: Positions, line: string[], key: string): { definition: Definition; positions: Positions } {
  const kept = { ...positions }; delete kept[key];
  return relink(deleteScene(definition, key), kept, line.filter(entry => entry !== key));
}

export function movePart(definition: Definition, positions: Positions, line: string[], key: string, by: -1 | 1): { definition: Definition; positions: Positions } | null {
  const from = line.indexOf(key); const to = from + by; if (from < 0 || to < 0 || to >= line.length) return null;
  const order = [...line]; [order[from], order[to]] = [order[to]!, order[from]!];
  return relink(definition, positions, order);
}
