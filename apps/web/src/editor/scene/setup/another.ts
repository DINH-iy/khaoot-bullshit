import { addConnectedScene, COLUMN_STEP, freeSpot, insertOnEdge, isRoute, newStage, uniqueKey, updateStage, type Definition, type Positions, type SceneType, type Stage } from '../../model.js';
import { chosenCard } from '../../minigame/chosen-card.js';
import { settingKind } from '../settings/setting-list.js';
import { voteOn } from '../settings/who-wins.js';

/** What the next question takes over from the one before it: the time, the points and who plays. */
const KEPT = ['durationMs', 'clockStart', 'play', 'teamAnswers', 'maxAwardMilli', 'places', 'criteria', 'awardMilli', 'foolMilli', 'knownMilli', 'awardPerVoteMilli', 'betMilli', 'placementMilli', 'tiebreak', 'teamResult'] as const;
const POINTS = ['awardMilli', 'maxAwardMilli', 'places'] as const;
type Scoring = Record<string, unknown> & { kind?: string };

/** The kind to add for one like this one: a map game or a duel stays the same game. */
export function sameKind(stage: Stage): { type: SceneType; variant?: string | undefined } {
  const kind = settingKind(stage); if (kind === 'minigame' || kind === 'map') return { type: 'minigame', variant: chosenCard(stage) };
  return kind === 'duel' ? { type: 'duel', variant: (stage['contest'] as { game?: string } | undefined)?.game } : { type: kind };
}
/** A new scene with the time, points and players of `from`; its words are those of any new scene. */
export function likeIt(fresh: Stage, from: Stage): Stage {
  const next: Record<string, unknown> = { ...fresh };
  for (const key of KEPT) { if (from[key] !== undefined) next[key] = from[key]; else if (key !== 'durationMs') delete next[key]; }
  const was = from['scoring'] as Scoring | undefined; const now = fresh['scoring'] as Scoring | undefined;
  if (was?.kind === 'none' || was?.kind === 'judged') next['scoring'] = { ...was };
  else if (was && now) { const scoring: Scoring = { ...now }; for (const key of POINTS) if (was[key] !== undefined) scoring[key] = was[key]; else if (key === 'places') delete scoring['places']; next['scoring'] = scoring; }
  return next as Stage;
}

/**
 * *Add another question*: one of the same kind right after this one, after its Vote scene when the players vote on it.
 * A part of a scene with more parts gets the next part.
 */
export function addAnother(definition: Definition, positions: Positions, nodeKey: string, index: number): { definition: Definition; positions: Positions; nodeKey: string; index: number } {
  const node = definition.nodes.find(entry => entry.key === nodeKey)!; const from = node.stages[index]!; const { type, variant } = sameKind(from);
  if (node.stages.length > 1) {
    const at = (voteOn(definition, nodeKey, from.key)?.nodeKey === nodeKey ? voteOn(definition, nodeKey, from.key)!.index : index) + 1;
    const stage = { ...likeIt(newStage(type, definition, variant), from), key: uniqueKey('part', node.stages.map(entry => entry.key)) };
    return { definition: { ...definition, nodes: definition.nodes.map(entry => entry === node ? { ...entry, stages: [...entry.stages.slice(0, at), stage, ...entry.stages.slice(at)] } : entry) }, positions, nodeKey, index: at };
  }
  const vote = voteOn(definition, nodeKey, from.key)?.nodeKey; const last = vote && definition.edges.some(edge => edge.from === nodeKey && edge.to === vote) ? vote : nodeKey;
  const lastNode = definition.nodes.find(entry => entry.key === last)!; const edge = isRoute(lastNode) ? undefined : definition.edges.find(entry => entry.from === last);
  const added = (edge && insertOnEdge(definition, edge.key, type, variant)) || addConnectedScene(definition, type, last, undefined, variant);
  const next = updateStage(added.definition, added.key, 0, stage => likeIt(stage, from)); const base = positions[last] ?? { x: 0, y: 0 };
  return { definition: next, positions: { ...positions, [added.key]: freeSpot(next, positions, added.key, { x: base.x + COLUMN_STEP, y: base.y }) }, nodeKey: added.key, index: 0 };
}
