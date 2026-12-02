import type { ArcadeGame } from '@party/contracts';
import { Icon } from './icons.js';
import { GAME_COVERS } from './game-covers.js';

/** One small symbol per minigame or duel, for game badges (editor previews, the arcade's game tiles): the icon of its cover. Decorative. */
export function GameSymbol({ game }: { game: ArcadeGame }) {
  return <Icon name={GAME_COVERS[game]?.icon ?? 'zap'} />;
}
