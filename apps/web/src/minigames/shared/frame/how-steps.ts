import type { MinigameKey } from '@party/contracts';
import type { IconName } from '../../../presentation/icons.js';
import { translate } from '../../../i18n/texts.js';

/**
 * How to play in three steps (page 53, 34; functional change 7): an icon in a tinted tile and a few words each. A maker's
 * own explanation is shown as written instead (phone-frame.tsx), and so is a game without steps.
 */
const BLUE = '#38BDF8', PURPLE = '#A78BFA', YELLOW = '#FACC15', PINK = '#F472B6', GREEN = '#34D399', ORANGE = '#FB923C';
const STEPS: Record<MinigameKey, [IconName, string][]> = {
  'reaction': [['timer', BLUE], ['zap', YELLOW], ['ban', PINK]],
  'clap-beat': [['drum', PURPLE], ['hand', YELLOW], ['mic', BLUE]],
  'tap-race': [['hand', YELLOW], ['zap', ORANGE], ['timer', BLUE]],
  'speed-run': [['route', BLUE], ['move', PURPLE], ['flag', GREEN]],
  'brick-rally': [['move', BLUE], ['brick-wall', ORANGE], ['timer', YELLOW]],
  'stop-clock': [['timer', BLUE], ['eye-off', PURPLE], ['hand', YELLOW]],
  'lucky-doors': [['door-open', PURPLE], ['gift', YELLOW], ['circle-help', BLUE]],
  'perfect-circle': [['pencil', BLUE], ['pointer', PURPLE], ['trophy', YELLOW]],
  'cut-the-line': [['move', BLUE], ['scissors', PINK], ['target', YELLOW]],
  'match-the-angle': [['rotate-cw', BLUE], ['target', PURPLE], ['lock', YELLOW]],
  'count-the-dots': [['tv', BLUE], ['eye', PURPLE], ['lock', YELLOW]],
  'draw-the-graph': [['chart-line', BLUE], ['pencil', PURPLE], ['target', YELLOW]],
  'heads-or-tails': [['coins', YELLOW], ['eye-off', PURPLE], ['star', GREEN]],
  'red-or-black-roulette': [['coins', YELLOW], ['ferris-wheel', PINK], ['trophy', GREEN]],
  'relay-drawing': [['users', BLUE], ['pencil', ORANGE], ['vote', PURPLE]],
  'bus': [['users', BLUE], ['spade', PINK], ['trophy', YELLOW]],
  'majority': [['arrow-left-right', BLUE], ['eye-off', PURPLE], ['users', GREEN]],
  'hangman': [['type', BLUE], ['triangle-alert', PINK], ['trophy', YELLOW]],
  'undercover': [['venetian-mask', PURPLE], ['message-circle', BLUE], ['vote', PINK]],
  'where-in-the-world': [['globe', BLUE], ['map-pin', PINK], ['target', YELLOW]],
};

export type HowStep = { icon: IconName; tint: string; text: string };

/** The three steps of a minigame, with its settings in them (Stop the clock's target). */
export function howSteps(game: MinigameKey, settings: Record<string, unknown> | undefined): HowStep[] {
  const steps = STEPS[game]; if (!steps) return [];
  // Draw the border is a map game without a pin.
  if (game === 'where-in-the-world' && settings?.['play'] === 'border') return [
    { icon: 'globe', tint: BLUE, text: translate('minigame-kit', 'stepBorderLook') }, { icon: 'pencil', tint: PINK, text: translate('minigame-kit', 'stepBorderDraw') },
    { icon: 'target', tint: YELLOW, text: translate('minigame-kit', 'step.where-in-the-world.3') }];
  const target = typeof settings?.['targetMs'] === 'number' ? (settings['targetMs'] / 1000).toFixed(2) : '10.00';
  return steps.map(([icon, tint], index) => ({ icon, tint,
    text: translate('minigame-kit', `step.${game}.${index + 1}` as Parameters<typeof translate<'minigame-kit'>>[1], { target }) }));
}
