import { filledPlaces, resolveTheme } from '@party/contracts';
import type { GameDefinition } from '../game/definition.js';
import { allStages, maxPathStages } from '../game/graph.js';

type Colors = { from: string; to: string; accent: string; answers: string[] };
/**
 * Covers for the built-in games (canvas board HostNoSel). The built-in games have no look of their own (they play in the
 * default style), so without these every card was the default style's blue. Only the host menu's cover uses them:
 * the game on the stage keeps the default style. A game with its own look (an owner's version that set one) shows that.
 */
const BUILT_IN_COVERS: Record<string, Colors> = {
  'friday-night-chaos': { from: '#5B21B6', to: '#1E1036', accent: '#8B5CF6', answers: ['#E11D48', '#2563EB', '#D97706', '#059669'] },
  'timed-quiz': { from: '#F7F7F5', to: '#E7E5E4', accent: '#1D4ED8', answers: ['#334155', '#1D4ED8', '#B45309', '#047857'] },
  'minigame-madness': { from: '#3B0764', to: '#12002B', accent: '#FACC15', answers: ['#FACC15', '#F472B6', '#22D3EE', '#A3E635'] },
  'bar-games': { from: '#2D4030', to: '#1C2A1E', accent: '#FBBF24', answers: ['#FBBF24', '#F59E0B', '#FDE68A', '#D6D3D1'] },
  'draw-party': { from: '#FEF3C7', to: '#FDE68A', accent: '#F97316', answers: ['#F97316', '#8B5CF6', '#0EA5E9', '#10B981'] },
  'picture-party': { from: '#0E7490', to: '#083344', accent: '#5EEAD4', answers: ['#5EEAD4', '#67E8F9', '#93C5FD', '#FDE68A'] },
  'team-party': { from: '#1E1B4B', to: '#0B1026', accent: '#6366F1', answers: ['#6366F1', '#0EA5E9', '#A855F7', '#14B8A6'] },
  'first-reliable-game': { from: '#E2E8F0', to: '#CBD5E1', accent: '#334155', answers: ['#334155', '#2563EB', '#D97706', '#059669'] },
};

/** About how long one question of a quiz board takes: picking, reading, answering and the points. */
const BOARD_QUESTION_MS = 45_000;
type Feature = 'quiz' | 'order' | 'writing' | 'drawing' | 'uploads' | 'votes' | 'minigames' | 'challenges' | 'teams' | 'routes' | 'duels';
/**
 * What the host menu says about a game: what kinds of rounds it has, about
 * how long it takes, and the colours of its look (for its cover). Never
 * prompts, answers or anything else from inside the rounds.
 */
export function gameFacts(definition: GameDefinition, builtInKey?: string): { features: Feature[]; minutes: number; colors: Colors } {
  const stages = allStages(definition).map(entry => entry.stage); const found = new Set<Feature>();
  for (const stage of stages) {
    if (stage.kind === 'collect') found.add(({ choice: 'quiz', number: 'quiz', order: 'order', text: 'writing', drawing: 'drawing', media: 'uploads' } as const)[stage.input.kind]);
    if (stage.kind === 'vote') found.add('votes');
    if (stage.kind === 'minigame') { found.add('minigames'); if (stage.game === 'perfect-circle' || stage.game === 'relay-drawing' || stage.game === 'draw-together') found.add('drawing'); }
    if (stage.kind === 'challenge') found.add('challenges');
    if (stage.kind === 'route') found.add('routes');
    if (stage.kind === 'duel') found.add('duels');
    if (stage.kind === 'quizboard') found.add('quiz');
    if ('play' in stage && stage.play?.kind === 'teams') found.add('teams');
    // A Pick teams scene whose later scenes play in its teams.
    if (stage.kind === 'teams' && stage.follow) found.add('teams');
  }
  if (definition.play?.kind === 'teams') found.add('teams');
  // Rounds on the longest path: their timers (or a minute when untimed), plus time to read results.
  const average = stages.reduce((sum, stage) => sum + (stage.kind === 'quizboard' ? filledPlaces(stage.board).length * BOARD_QUESTION_MS : stage.durationMs ?? 60_000) + 20_000, 0) / Math.max(1, stages.length);
  const minutes = Math.max(1, Math.round(maxPathStages(definition) * average / 60_000));
  const cover = builtInKey && !definition.presentation?.theme ? BUILT_IN_COVERS[builtInKey] : undefined;
  if (cover) return { features: [...found], minutes, colors: cover };
  const theme = resolveTheme(definition.presentation?.theme);
  return { features: [...found], minutes, colors: { from: theme.colors.background, to: theme.colors.answers[1] ?? theme.colors.accent, accent: theme.colors.accent, answers: theme.colors.answers.slice(0, 4) } };
}
