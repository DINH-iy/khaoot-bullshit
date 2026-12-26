import { followingScenes, updateStage, type Definition, type Node, type Stage } from '../../model.js';

export type PlayMode = 'game-default' | 'follow' | 'solo' | 'game' | 'round' | 'reform';
interface Play { kind: string; lineup?: { kind: string; form?: unknown }; answers?: string; points?: string }
const defaultForm = { split: { kind: 'count', teams: 2 }, formation: 'random' };

/** Who plays a scene, everyone for themselves or in teams: the choices it has and what a choice writes. For the Players tab and a quiz board's own row. */
export function playMode(definition: Definition, node: Node, index: number): { mode: PlayMode; modes: PlayMode[]; choose: (mode: PlayMode) => Definition } {
  const play = node.stages[index]!['play'] as Play | undefined;
  // Without a game-wide default (games made with Pick teams scenes), no setting means everyone for themselves.
  const gameDefault = Boolean(definition['play']);
  // After a Pick teams scene whose later scenes follow its teams: no setting means those teams (until End teams).
  const following = !gameDefault && followingScenes(definition).has(node.key);
  const mode = (!play ? (gameDefault ? 'game-default' : following ? 'follow' : 'solo') : play.kind === 'solo' ? 'solo' : play.lineup?.kind ?? 'game') as PlayMode;
  // A solo game has no teams to play in: that choice appears once the game has a Pick teams scene.
  const teamScenes = definition.nodes.some(other => other.stages.some(part => part.kind === 'teams'));
  const teamsWith = (lineup: unknown) => ({ kind: 'teams', lineup, answers: play?.answers ?? 'everyone', points: play?.points ?? 'both' }); const form = play?.lineup?.form ?? defaultForm;
  const value = (next: PlayMode): unknown => next === 'game-default' || next === 'follow' ? undefined : next === 'solo' ? (gameDefault || following ? { kind: 'solo' } : undefined)
    : next === 'game' ? teamsWith({ kind: 'game' }) : next === 'round' ? teamsWith({ kind: 'round', form }) : teamsWith({ kind: 'reform', form, carryover: 'fresh' });
  return { mode, modes: [...(gameDefault ? ['game-default' as const] : []), ...(following ? ['follow' as const] : []), 'solo', ...(teamScenes || mode === 'game' ? ['game' as const] : []), 'round', ...(mode === 'reform' ? ['reform' as const] : [])],
    choose: next => updateStage(definition, node.key, index, current => { const copy: Stage = { ...current }; const set = value(next); if (set === undefined) delete copy['play']; else copy['play'] = set; return copy; }) };
}
