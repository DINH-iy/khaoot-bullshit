import { addConnectedScene, COLUMN_STEP, connect, deleteScene, freeSpot, insertOnEdge, updateStage, type Definition, type Positions, type Stage } from '../../model.js';

// *Who wins* in a writing, picture or drawing round (pages 71 and 73): the players vote, the host gives the points, or nobody.
// Everybody votes is a Vote scene of its own right after the round, so the choice can add that scene and take it away again.

export type Winner = 'vote' | 'host' | 'nobody';
type Source = { nodeKey: string; stageKey: string };
const uses = (source: unknown, nodeKey: string, stageKey: string) => (source as Source | undefined)?.nodeKey === nodeKey && (source as Source | undefined)?.stageKey === stageKey;

/** The Vote scene that votes on this round, if there is one. */
export function voteOn(definition: Definition, nodeKey: string, stageKey: string): { nodeKey: string; index: number } | null {
  for (const node of definition.nodes) { const index = node.stages.findIndex(part => part.kind === 'vote' && uses(part['source'], nodeKey, stageKey)); if (index >= 0) return { nodeKey: node.key, index }; }
  return null;
}
/** A Who wrote this? or a quiz about a player guesses this round's answers: then the host gives no points for it. */
export const guessedElsewhere = (definition: Definition, nodeKey: string, stageKey: string): boolean => definition.nodes.some(node => node.stages.some(part =>
  (part.kind === 'whowrote' || part.kind === 'aboutplayer') && ((part['sources'] as Source[] | undefined) ?? []).some(source => uses(source, nodeKey, stageKey))));

export function winnerOf(definition: Definition, nodeKey: string, stage: Stage): Winner {
  return (stage['scoring'] as { kind?: string } | undefined)?.kind === 'judged' ? 'host' : voteOn(definition, nodeKey, stage.key) ? 'vote' : 'nobody';
}
/** The round's own part of the choice: only the host's points are written in the round itself. */
export function withWinner(stage: Stage, winner: Winner): Stage {
  if (((stage['scoring'] as { kind?: string } | undefined)?.kind === 'judged') === (winner === 'host')) return stage;
  const { criteria: _criteria, ...rest } = stage;
  return { ...rest, scoring: winner === 'host' ? { kind: 'judged', maxAwardMilli: '10000' } : { kind: 'none' } } as Stage;
}
/** A Vote scene right after the round, connected in between; one that is already there is used. */
export function withVote(definition: Definition, positions: Positions, nodeKey: string, index: number): { definition: Definition; positions: Positions; added: string | null } {
  const stage = definition.nodes.find(node => node.key === nodeKey)!.stages[index]!; const round = updateStage(definition, nodeKey, index, current => withWinner(current, 'vote'));
  if (voteOn(definition, nodeKey, stage.key)) return { definition: round, positions, added: null };
  const edge = round.edges.find(entry => entry.from === nodeKey); const placed = edge ? insertOnEdge(round, edge.key, 'vote')! : addConnectedScene(round, 'vote', nodeKey, undefined);
  const next = updateStage(placed.definition, placed.key, 0, current => ({ ...current, source: { nodeKey, stageKey: stage.key } }));
  const from = positions[nodeKey] ?? { x: 0, y: 0 };
  return { definition: next, positions: { ...positions, [placed.key]: freeSpot(next, positions, placed.key, { x: from.x + COLUMN_STEP, y: from.y }) }, added: placed.key };
}
/** Takes the Vote scene of this round away; what came before it goes on to what came after it. */
export function withoutVote(definition: Definition, positions: Positions, nodeKey: string, stageKey: string): { definition: Definition; positions: Positions } {
  const vote = voteOn(definition, nodeKey, stageKey); if (!vote) return { definition, positions };
  const node = definition.nodes.find(entry => entry.key === vote.nodeKey)!;
  // The vote is one part of a scene with more parts: only that part goes.
  if (node.stages.length > 1) return { definition: { ...definition, nodes: definition.nodes.map(entry => entry !== node ? entry : { ...entry, stages: entry.stages.filter((_, at) => at !== vote.index) }) }, positions };
  const before = definition.edges.filter(edge => edge.to === node.key); const after = definition.edges.find(edge => edge.from === node.key)?.to;
  let next = deleteScene(definition, node.key); if (after) for (const edge of before) next = connect(next, edge.from, edge.option, after);
  const { [node.key]: _gone, ...kept } = positions; return { definition: next, positions: kept };
}
/** Everything a choice under *Who wins* changes, as one change to the game. */
export function chooseWinner(definition: Definition, positions: Positions, nodeKey: string, index: number, winner: Winner): { definition: Definition; positions: Positions; added: string | null } {
  if (winner === 'vote') return withVote(definition, positions, nodeKey, index);
  const stage = definition.nodes.find(node => node.key === nodeKey)!.stages[index]!; const without = withoutVote(definition, positions, nodeKey, stage.key);
  // The vote was a part of this same scene: the round may stand at another place now.
  const at = without.definition.nodes.find(node => node.key === nodeKey)!.stages.findIndex(entry => entry.key === stage.key);
  return { definition: updateStage(without.definition, nodeKey, at, current => withWinner(current, winner)), positions: without.positions, added: null };
}
