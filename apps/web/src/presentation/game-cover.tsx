import type { CSSProperties } from 'react';
import type { ArcadeGame } from '@party/contracts';
import { Icon } from './icons.js';
import { GAME_COVERS } from './game-covers.js';
import './game-cover.css';

/**
 * A game's cover, 16:10, filling the width it is given (game pickers, the lobby, round headers, the shared-screen
 * intro). The default is drawn: the game's colour, a dot grid, its icon on a frosted tile and large in the corner.
 * With `picture` (the owner's upload) the picture fills it instead. Decorative unless it has a `label`.
 */
export function GameCover({ game, picture, label, className }: { game: ArcadeGame; picture?: string | null | undefined; label?: string; className?: string }) {
  const cover = GAME_COVERS[game];
  const classes = `game-cover${className ? ` ${className}` : ''}`;
  const named = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  if (picture) return <span className={`${classes} picture`} {...named}><img src={picture} alt="" draggable={false} /></span>;
  return <span className={classes} style={{ '--cover-glow': cover.glow, '--cover-dark': cover.dark } as CSSProperties} {...named}>
    <span className="game-cover-tile"><Icon name={cover.icon} /></span>
    <span className="game-cover-big"><Icon name={cover.icon} /></span>
  </span>;
}
