import { clapBeatCount, COIN_SIDES } from '@party/contracts';
import { translate } from '../i18n/texts.js';
import { minigameResult } from '../minigames/shared/result-label.js';
import { decimal, resultText as t } from './words.js';
import type { Entrant, Result } from './model.js';

/** What stands beside a name: short, because the picture says the rest. Teams whose members' results are combined get the team's result. */
export function labelFor(result: Result): (entrant: Entrant) => string {
  const { game, settings, combined } = result;
  return ({ entry }) => {
    const { value } = entry;
    if (value === null) return game === 'reaction' ? t('labelTooEarly') : game === 'speed-run' ? t('labelNoFinish') : game === 'brick-rally' ? entry.bricks ? t('labelLeft', { count: entry.bricks.left }) : '' : game === 'hangman' ? t('labelHanged') : game === 'majority' ? '' : minigameResult(game, null, settings, combined);
    switch (game) {
      case 'tap-race': return decimal(value);
      case 'clap-beat': return combined ? t('labelHits', { count: value, total: clapBeatCount(settings) }) : String(value);
      case 'stop-clock': return combined ? t('labelOff', { value: decimal(value / 1000, 2) }) : decimal(value / 1000, 2);
      case 'perfect-circle': return `${decimal(value / 10, 0, 1)}%`;
      case 'cut-the-line': return entry.cut === undefined ? t('labelOff', { value: `${decimal(value / 10, 0, 1)}%` }) : `${decimal(entry.cut / 10, 0, 1)}%`;
      case 'match-the-angle': return entry.angle === undefined ? t('labelOff', { value: `${decimal(value / 10, 0, 1)}°` }) : `${decimal(entry.angle / 10, 0, 1)}°`;
      case 'count-the-dots': return entry.dotGuess === undefined ? t('labelOff', { value: decimal(value) }) : decimal(entry.dotGuess);
      case 'draw-the-graph': return combined ? t('labelOff', { value: `${decimal(value / 100, 0, 1)}%` }) : minigameResult(game, value, settings, !entry.playerId, entry);
      case 'bus': return t(value === 1 ? 'labelSip' : 'labelSips', { count: value });
      case 'hangman': return t('labelWrong', { count: value });
      case 'heads-or-tails': return translate('coin', COIN_SIDES[value] ?? 'heads');
      case 'majority': return t(value === 0 ? 'labelLeftSide' : 'labelRightSide');
      default: return minigameResult(game, value, settings, !entry.playerId, entry);
    }
  };
}
