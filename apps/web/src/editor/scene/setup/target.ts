import { same } from '../../live/merge.js';
import type { Definition, Stage } from '../../model.js';

/** The scene somebody is setting up, by key. `fresh`: it was just added; otherwise they go through the steps again. */
export interface SetupTarget { nodeKey: string; stageKey: string; fresh: boolean; /** Its game was just picked where scenes are added: the steps begin after that one. */ picked?: boolean | undefined; /** More scenes whose steps come after these. */ queue?: readonly string[] | undefined; /** Another visit, another window. */ visit: number }

/**
 * Where the scene is now. Two people who add a scene at the same moment both call it, say, *scene-4*, and then ours gets
 * another key (live/document.ts): it is found again by what stood in it.
 */
export function whereNow(definition: Definition, target: Pick<SetupTarget, 'nodeKey' | 'stageKey'>, last: Stage | undefined, known: ReadonlySet<string>): { nodeKey: string; index: number } | null {
  const node = definition.nodes.find(entry => entry.key === target.nodeKey); const index = node?.stages.findIndex(stage => stage.key === target.stageKey) ?? -1;
  if (last && (index < 0 || !same(node!.stages[index], last))) {
    const moved = definition.nodes.find(entry => !known.has(entry.key) && entry.stages.some(stage => same(stage, last)));
    if (moved) return { nodeKey: moved.key, index: moved.stages.findIndex(stage => same(stage, last)) };
  }
  return index < 0 ? null : { nodeKey: target.nodeKey, index };
}
