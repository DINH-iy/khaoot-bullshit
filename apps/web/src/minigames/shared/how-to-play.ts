import { howToPlayKey, MINIGAMES, type MinigameKey, type MinigameScoring, type TextKey } from '@party/contracts';
import { hasText, translate } from '../../i18n/texts.js';
import { gameHowToPlay } from '../../presentation/game-names.js';
import { formatPoints } from '../../room/results.js';
import { howKey } from './frame/how-steps.js';

type Text = (key: TextKey, values?: Record<string, string | number>) => string;

/** A distance in the minigame's own unit, as players read it: 5%, 10°, 12 dots, 0.25 s, 1,500 km. */
export function closenessDistance(text: Text, game: MinigameKey, distance: number): string {
  const unit = MINIGAMES[game].closeness?.unit;
  if (unit === 'degrees') return `${distance}°`;
  if (unit === 'dots') return text('minigame.unitDots', { count: distance });
  if (unit === 'ms') return `${distance / 1000} s`;
  if (unit === 'km') return `${distance.toLocaleString('en')} km`;
  return `${distance}%`;
}

/**
 * A minigame's “how to play” in the game's texts, followed by how this round pays:
 * by closeness, or by place with the tie rule when speed settles ties.
 */
export function howToPlay(text: Text, minigame: { game: MinigameKey; tiebreak?: 'faster' | undefined; scoring?: MinigameScoring | undefined; settings?: Record<string, unknown> | undefined }): string {
  const how = text(howToPlayKey(minigame.game)); const scoring = minigame.scoring;
  // Every map game says what you do in it, and how it pays; not where the maker wrote a text of their own.
  const own = `how.${howKey(minigame.game, minigame.settings)}`;
  if (hasText('minigame-kit', own) && how === gameHowToPlay(minigame.game)) return translate('minigame-kit', own);
  const extra = scoring
    ? text(scoring.kind === 'within' ? 'minigame.scoreWithin' : scoring.kind === 'halve' ? 'minigame.scoreHalve' : 'minigame.scoreScale', { distance: closenessDistance(text, minigame.game, scoring.distance), points: formatPoints(scoring.pointsMilli) })
    : minigame.tiebreak === 'faster' ? text('minigame.tieFaster') : '';
  return `${how} ${extra}`.trim();
}
