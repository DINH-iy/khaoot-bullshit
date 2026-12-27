import { COLUMN_STEP, freeSpot, updateStage } from '../../model.js';
import type { DraftState } from '../../shell/use-draft.js';
import type { SettingContext } from './context.js';
import { chooseWinner } from './who-wins.js';

/** How the settings of one scene change the game, the same on the calm screen and in the steps. `moved`: where the scene's part stands after Who wins changed. */
export function settingChanges(d: Pick<DraftState, 'change' | 'positions'> & { definition?: DraftState['definition'] }, nodeKey: string, index: number, moved?: (index: number) => void): Pick<SettingContext, 'edit' | 'change' | 'setWinner'> {
  const definition = d.definition!; const { positions } = d;
  return {
    edit: (update, field = '') => d.change(updateStage(definition, nodeKey, index, update), undefined, `${nodeKey}:${index}:${field}`),
    change: (next, group, added) => {
      if (!added?.length) { d.change(next, undefined, group); return; }
      const base = positions[nodeKey] ?? { x: 0, y: 0 }; const placed = { ...positions };
      for (const key of added) placed[key] = freeSpot(next, placed, key, { x: base.x + COLUMN_STEP, y: base.y });
      d.change(next, placed, group);
    },
    setWinner: winner => {
      const key = definition.nodes.find(node => node.key === nodeKey)?.stages[index]?.key; const next = chooseWinner(definition, positions, nodeKey, index, winner);
      d.change(next.definition, next.positions); moved?.(Math.max(0, next.definition.nodes.find(node => node.key === nodeKey)?.stages.findIndex(stage => stage.key === key) ?? 0));
    },
  };
}
