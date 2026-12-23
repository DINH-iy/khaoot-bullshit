import type { CSSProperties } from 'react';
import type { ArcadeGame } from '@party/contracts';
import { Icon, type IconName } from './icons.js';
import { GAME_COVERS } from './game-covers.js';
import { useMinigameCovers } from './minigame-covers.js';
import './game-cover.css';

/**
 * A game's cover, 16:10, filling the width it is given (game pickers, the lobby, round headers, the shared-screen
 * intro). The default is drawn: the game's colour, a dot grid, its icon on a frosted tile and large in the corner.
 * The owner's picture (Admin › Minigames) fills it instead, cut to 16:10 around its chosen point; `picture` shows
 * another one (the admin page's preview), `drawn` always the default. Decorative unless it has a `label`.
 */
// `look`: another icon and colours on the game's cover (the arcade's map games are one game played several ways, page 49).
export function GameCover({ game, picture, focus, drawn = false, label, className, look }: { game: ArcadeGame; picture?: string | null | undefined; focus?: { x: number; y: number } | undefined;
  drawn?: boolean; label?: string; className?: string; look?: { icon: IconName; glow: string; dark: string } | undefined }) {
  const cover = look ?? GAME_COVERS[game]; const own = useMinigameCovers()[game];
  const shown = drawn ? null : picture ?? (own ? `/api/media/${own.mediaId}` : null); const point = picture ? focus : own;
  const classes = `game-cover${className ? ` ${className}` : ''}`;
  const named = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  if (shown) return <span className={`${classes} picture`} {...named}><img src={shown} alt="" draggable={false} style={point ? { objectPosition: `${point.x}% ${point.y}%` } : undefined} /></span>;
  return <span className={classes} style={{ '--cover-glow': cover.glow, '--cover-dark': cover.dark } as CSSProperties} {...named}>
    <span className="game-cover-tile"><Icon name={cover.icon} /></span>
    <span className="game-cover-big"><Icon name={cover.icon} /></span>
  </span>;
}
