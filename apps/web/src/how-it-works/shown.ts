import { howToPlayKey, isHeadToHeadKey, type ArcadeGame, type HeadToHeadKey, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import type { CSSProperties } from 'react';
import { howItWorks, type HowItWorks } from '../minigames/shared/frame/how-steps.js';
import { playSeconds } from '../minigames/shared/frame/kit.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** The game a How it works is about, with the settings its words follow; null for a round that is not a game. */
export function explainedGame(stage: Stage): { game: ArcadeGame; settings: Record<string, unknown> | undefined } | null {
  // Territory's own moment, before the first round with it (its scene's game explains itself after).
  if (stage.explain?.territory) return { game: 'territory', settings: stage.explain.territory };
  if (stage.minigame) return { game: stage.minigame.game as MinigameKey, settings: stage.minigame.settings as Record<string, unknown> };
  const contest = stage.duel?.contest;
  if (contest?.kind === 'game' && isHeadToHeadKey(contest.game)) return { game: contest.game as HeadToHeadKey, settings: contest.firstTo ? { firstTo: contest.firstTo } : undefined };
  return null;
}

/**
 * What a How it works shows: the game's poster and steps, or null when the maker wrote their own (a text, their own *how
 * to play* in Look › Texts, a heading, a picture or anything laid over it), which is shown in the game's style instead.
 */
export function howShown(state: RoomSnapshot, stage: Stage): HowItWorks | null {
  const explain = stage.explain; const about = explainedGame(stage); if (!explain || !about) return null;
  if (typeof explain.text === 'string' || explain.picture || explain.heading || explain.textBoxes?.length || explain.slideImages?.length) return null;
  if (stage.minigame && !explain.territory && state.view.presentation.texts?.[howToPlayKey(about.game as MinigameKey)]) return null;
  return howItWorks(about.game, about.settings, !state.displayConnected);
}

/** The seconds of play in the corner: a game with a time; a duel or Territory has none of its own. */
export const howSeconds = (stage: Stage): number | null => stage.explain?.territory ? null : stage.minigame ? playSeconds(stage) : stage.duel ? null : stage.timerMs ? Math.round(stage.timerMs / 1000) : null;

/** The game's own one of the style's answer colours, for how-it-works.css. */
export const howTint = (how: Pick<HowItWorks, 'tint'>) => ({ '--how-tint': `var(--a${how.tint})` }) as CSSProperties;

/** How far into the explanation the room is, by the server's clock (`now`): 0 when an older server does not say. */
export function howElapsed(stage: Stage, remaining: number | null, now: number): number {
  const explain = stage.explain; if (!explain) return 0;
  if (explain.auto) {
    // From the deadline itself: the room's countdown (`remaining`) only starts after a screen's first picture.
    const left = stage.pausedRemainingMs ?? (stage.deadlineAt ? Date.parse(stage.deadlineAt) - now : remaining);
    return explain.readyMs !== undefined && left !== null ? explain.readyMs - left : 0;
  }
  return explain.since ? now - Date.parse(explain.since) : 0;
}
