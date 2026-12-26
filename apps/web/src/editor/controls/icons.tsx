import type { IconName } from '../../presentation/icons.js';
export { Icon, type IconName } from '../../presentation/icons.js';

/** The icon for a scene card, from its first part: the boards' drawings (presentation/board-icons.ts). */
const INPUT_ICONS: Record<string, IconName> = { choice: 'quiz', text: 'pen', media: 'photo', order: 'order', number: 'number', drawing: 'brush' };
const KIND_ICONS: Record<string, IconName> = { info: 'film', challenge: 'trophy', vote: 'vote', route: 'route', teams: 'teams', 'end-teams': 'log-out', round: 'flag', scoreboard: 'bars', answers: 'gallery-horizontal-end', whowrote: 'user-search', aboutplayer: 'heart', mostlikely: 'crown', quizboard: 'layout-grid', minigame: 'game', duel: 'duel', wheel: 'wheel', draw: 'dice' };
export const sceneIcon = (kind: string, input: string | null): IconName => kind === 'collect' ? INPUT_ICONS[input ?? ''] ?? 'quiz' : KIND_ICONS[kind] ?? 'quiz';
