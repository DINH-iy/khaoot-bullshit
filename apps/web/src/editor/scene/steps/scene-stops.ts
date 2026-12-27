import type { IconName } from '../../../presentation/icons.js';
import type { TextKeyOf } from '../../../i18n/texts.js';
import type { SettingKind } from '../settings/setting-list.js';

type Name = TextKeyOf<'scene-steps'>;
export interface StopLook { name: Name; icon: IconName }

/** A scene's own two stops on the line under it (canvas page 73): what is played, and what the room sees when it is over. */
const QUESTION: [StopLook, StopLook] = [{ name: 'question', icon: 'circle-help' }, { name: 'answer', icon: 'check' }];
const STOPS: Partial<Record<SettingKind, [StopLook, StopLook]>> = {
  writing: [{ name: 'question', icon: 'pencil' }, { name: 'answers', icon: 'message-square' }],
  drawing: [{ name: 'question', icon: 'brush' }, { name: 'drawings', icon: 'image' }],
  upload: [{ name: 'question', icon: 'camera' }, { name: 'pictures', icon: 'image' }],
  map: [{ name: 'question', icon: 'map-pin' }, { name: 'answer', icon: 'check' }],
  challenge: [{ name: 'challenge', icon: 'trophy' }, { name: 'result', icon: 'star' }],
  vote: [{ name: 'vote', icon: 'heart' }, { name: 'result', icon: 'trophy' }],
  mostlikely: [{ name: 'vote', icon: 'heart' }, { name: 'result', icon: 'trophy' }],
  whowrote: [{ name: 'answer', icon: 'message-square' }, { name: 'whoItWas', icon: 'user' }],
  minigame: [{ name: 'game', icon: 'gamepad-2' }, { name: 'result', icon: 'trophy' }],
  duel: [{ name: 'duel', icon: 'swords' }, { name: 'result', icon: 'trophy' }],
};
export const sceneStops = (kind: SettingKind): [StopLook, StopLook] => STOPS[kind] ?? QUESTION;
