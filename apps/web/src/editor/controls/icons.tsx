import type { IconName } from '../../presentation/icons.js';
export { Icon, type IconName } from '../../presentation/icons.js';

/** The icon for a scene card, from its first part. */
const INPUT_ICONS: Record<string, IconName> = { choice: 'circle-help', text: 'pencil-line', media: 'image-up', order: 'list-ordered', drawing: 'brush' };
const KIND_ICONS: Record<string, IconName> = { info: 'clapperboard', challenge: 'flag', vote: 'vote', route: 'split', teams: 'users', scoreboard: 'trophy', minigame: 'gamepad-2', duel: 'swords' };
export const sceneIcon = (kind: string, input: string | null): IconName => kind === 'collect' ? INPUT_ICONS[input ?? ''] ?? 'circle-help' : KIND_ICONS[kind] ?? 'circle-help';
