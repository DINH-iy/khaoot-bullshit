import { translate } from '../../../i18n/texts.js';
import type { IconName } from '../../controls/icons.js';
import type { Definition, Node } from '../../model.js';
import { settingKind, type SettingKind } from './setting-list.js';

/** The one icon of each kind of scene, in the scene list, the panel and the steps. */
export const KIND_ICON: Record<SettingKind, IconName> = {
  quiz: 'layout-grid', writing: 'pencil', upload: 'camera', drawing: 'brush', order: 'list-ordered', number: 'hash', challenge: 'trophy', vote: 'heart', whowrote: 'user-search', aboutplayer: 'user', mostlikely: 'users',
  minigame: 'gamepad-2', map: 'map-pin', draw: 'dices', 'draw-routes': 'dices', duel: 'swords', wheel: 'ferris-wheel', quizboard: 'layout-grid', intro: 'party-popper', info: 'clapperboard', round: 'flag',
  scoreboard: 'trophy', points: 'star', answers: 'gallery-horizontal-end', route: 'route', teams: 'users', 'end-teams': 'log-out',
};
export const kindName = (kind: SettingKind) => translate('scene-calm', `kind_${kind}`);
export const kindOfNode = (definition: Definition, node: Node, index = 0): SettingKind => settingKind(node.stages[index]!, definition.startNodeKey === node.key && index === 0);
