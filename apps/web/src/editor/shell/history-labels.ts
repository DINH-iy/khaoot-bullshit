import type { Definition, Node, Positions, Stage } from '../model.js';
import { isBendKey, isCardKey, isGroupKey } from '../model.js';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { currentLanguage } from '../../i18n/language.js';

// Named in the language chosen when the edit was made.
const t = (key: TextKeyOf<'editor-shell'>, values?: Record<string, string | number>) => translate('editor-shell', key, values);

/** A scene's name as the scene list shows it: a cutscene's title, else the question or instruction (shortened). */
export function sceneName(definition: Definition, key: string) {
  const stage = definition.nodes.find(node => node.key === key)?.stages[0] as Record<string, unknown> | undefined;
  const text = stage ? String((stage['kind'] === 'info' ? stage['title'] : stage['prompt']) ?? '').trim() : '';
  const name = text || key;
  return name.length > 40 ? `${name.slice(0, 38)}…` : name;
}

const json = (value: unknown) => JSON.stringify(value ?? null);
const detail = (key: TextKeyOf<'editor-history-fields'>, values?: Record<string, string | number>) => translate('editor-history-fields', key, values);
const list = (fields: string[]) => new Intl.ListFormat(currentLanguage()).format([...new Set(fields)]);
type FieldGroup = [label: TextKeyOf<'editor-history-fields'>, keys: string[]];
const sceneFields: FieldGroup[] = [
  ['type', ['kind']], ['title', ['title']], ['prompt', ['prompt']], ['answers', ['input', 'voteMode', 'voteLimit']],
  ['points', ['places', 'placementMilli', 'maxAwardMilli', 'awardPerVoteMilli', 'awardMilli', 'foolMilli', 'knownMilli', 'choices', 'betMilli', 'teamResult', 'tiebreak', 'criteria']],
  ['timer', ['countdownSeconds', 'timerPlacement', 'chipPlacement', 'captainsPlacement', 'sharedTimerStyle', 'clockStart']],
  ['textLayout', ['textBoxes', 'textBoxPhoneColumns', 'phoneShows', 'promptStyle', 'promptPlacement', 'titleStyle', 'titlePlacement']],
  ['media', ['media', 'mediaLayout', 'youtube']], ['slides', ['slideImages']], ['notes', ['hostNotes']], ['intro', ['explain', 'newRound']],
  ['look', ['presentation']], ['translation', ['translations']], ['participants', ['play', 'teamMode', 'pick']],
  ['board', ['board']], ['minigame', ['game', 'draw', 'contest', 'decide', 'voteSeconds']], ['result', ['resultCards', 'show', 'layout', 'names']],
  ['wheel', ['spin', 'wheelClear']], ['route', ['route', 'source', 'sources', 'beforeGame', 'answersFile', 'statements', 'shuffle']],
];
const gameFields: FieldGroup[] = [
  ['playlist', ['music']], ['room', ['room', 'idleCloseMinutes', 'quickTimeSeconds', 'getReadySeconds', 'autoRevealSeconds']],
  ['graph', ['graphLibrary']], ['wheel', ['wheels']], ['sound', ['soundboard']], ['reactions', ['ownReactions']],
];
const groups = (fields: FieldGroup[], before: Record<string, unknown>, after: Record<string, unknown>) => fields
  .filter(([, keys]) => keys.some(key => json(before[key]) !== json(after[key])))
  .map(([label]) => detail(label));

function stageChanges(before: Stage, after: Stage): string[] {
  const result = groups(sceneFields, before, after);
  if (before.durationMs !== after.durationMs) {
    const seconds = (ms: number | null | undefined) => ms == null ? detail('unlimited') : detail('seconds', { value: new Intl.NumberFormat(currentLanguage()).format(ms / 1000) });
    result.push(detail('duration', { before: seconds(before.durationMs), after: seconds(after.durationMs) }));
  }
  if (json(before['scoring']) !== json(after['scoring'])) {
    const { correctChoiceKey: oldAnswer, ...oldScoring } = (before['scoring'] ?? {}) as Record<string, unknown>;
    const { correctChoiceKey: newAnswer, ...newScoring } = (after['scoring'] ?? {}) as Record<string, unknown>;
    if (oldAnswer !== newAnswer) result.push(detail('correct'));
    if (json(oldScoring) !== json(newScoring)) result.push(detail('points'));
  }
  if (json(before['settings']) !== json(after['settings'])) {
    const { graph: oldGraph, revealEasing: oldReveal, ...oldSettings } = (before['settings'] ?? {}) as Record<string, unknown>;
    const { graph: newGraph, revealEasing: newReveal, ...newSettings } = (after['settings'] ?? {}) as Record<string, unknown>;
    if (json(oldGraph) !== json(newGraph)) result.push(detail('graphData'));
    if (oldReveal !== newReveal) result.push(detail('reveal'));
    if (json(oldSettings) !== json(newSettings)) result.push(detail('minigame'));
  }
  result.push(...groups([['music', ['track', 'mode']], ['mix', ['mix', 'crossfade']], ['clip', ['clip']], ['timing', ['timing']]],
    (before['music'] ?? {}) as Record<string, unknown>, (after['music'] ?? {}) as Record<string, unknown>));
  return result;
}

function nodeChanges(before: Node, after: Node): string[] {
  const result = json(before.stages.map(stage => stage.key)) !== json(after.stages.map(stage => stage.key)) ? [detail('parts')] : [];
  const previous = new Map(before.stages.map(stage => [stage.key, stage]));
  for (const stage of after.stages) {
    const old = previous.get(stage.key);
    if (old) result.push(...stageChanges(old, stage));
  }
  return result;
}

/**
 * One undo step in words, for the history list: what changed between the game before and after it
 * ("Added “Question 3”", "Changed “Which planet…”", "Moved 2 scenes"…). Worked out from the difference,
 * so every kind of edit gets a description without each screen having to name its edits.
 */
export function describeStep(before: { definition: Definition; positions: Positions }, after: { definition: Definition; positions: Positions }): string {
  const was = new Map(before.definition.nodes.map(node => [node.key, node])); const now = new Map(after.definition.nodes.map(node => [node.key, node]));
  const added = after.definition.nodes.filter(node => !was.has(node.key)); const removed = before.definition.nodes.filter(node => !now.has(node.key));
  const name = (definition: Definition, key: string) => `“${sceneName(definition, key)}”`;
  if (added.length) return added.length === 1 ? t('added', { scene: name(after.definition, added[0]!.key) }) : t('addedMany', { count: added.length });
  if (removed.length) return removed.length === 1 ? t('removed', { scene: name(before.definition, removed[0]!.key) }) : t('removedMany', { count: removed.length });
  const changed = after.definition.nodes.filter(node => json(node) !== json(was.get(node.key)));
  if (changed.length) {
    const fields = changed.flatMap(node => nodeChanges(was.get(node.key)!, node));
    if (changed.length === 1) {
      const scene = name(after.definition, changed[0]!.key);
      return fields.length ? detail('inScene', { fields: list(fields), scene }) : t('changed', { scene });
    }
    return fields.length ? detail('inScenes', { fields: list(fields), count: changed.length }) : t('changedMany', { count: changed.length });
  }
  if (json(before.definition.edges) !== json(after.definition.edges)) return t('changedConnections');
  if (before.definition.startNodeKey !== after.definition.startNodeKey) return t('startsAt', { scene: name(after.definition, after.definition.startNodeKey) });
  if (before.definition.title !== after.definition.title) return t('renamed', { title: after.definition.title.slice(0, 40) });
  if (json(before.definition['presentation']) !== json(after.definition['presentation'])) return t('changedLook');
  if (json(before.definition) !== json(after.definition)) {
    const fields = groups(gameFields, before.definition, after.definition);
    return fields.length ? detail('inGame', { fields: list(fields) }) : t('changedSettings');
  }
  // Only the map: cards moved, or arrows bent or straightened.
  const keys = new Set([...Object.keys(before.positions), ...Object.keys(after.positions)]);
  if ([...keys].some(key => {
    const old = before.positions[key]; const next = after.positions[key];
    return isGroupKey(key) && old && next && old.x === next.x && old.groupName !== next.groupName;
  })) return t('renamedGroup');
  if ([...keys].some(key => {
    const old = before.positions[key]; const next = after.positions[key];
    return isGroupKey(key) && old && next && old.x === next.x && old.groupColour !== next.groupColour;
  })) return t('colouredGroup');
  if ([...keys].some(key => isGroupKey(key) && json(before.positions[key]) !== json(after.positions[key]))) return t('grouped');
  const moved = [...keys].filter(key => isCardKey(key) && json(before.positions[key]) !== json(after.positions[key]));
  if (moved.length) return moved.length === 1 ? t('moved', { scene: name(after.definition, moved[0]!) }) : t('movedMany', { count: moved.length });
  return t([...keys].some(isBendKey) ? 'bent' : 'changedMap');
}
