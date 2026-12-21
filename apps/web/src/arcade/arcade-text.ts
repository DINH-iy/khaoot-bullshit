import { MINIGAMES, formatMinigameResult, type MinigameKey } from '@party/contracts';
import { translate, type TextKeyOf } from '../i18n/texts.js';

/** What went wrong, in words, for the arcade's error codes. */
export function arcadeProblem(error: unknown): string {
  const code = error instanceof Error ? error.message : '';
  const key = ({
    LOBBY_PASSWORD_REQUIRED: 'problemPassword', LOBBY_LOCKED: 'problemLocked', LOBBY_FULL: 'problemFull', ARCADE_FULL: 'problemArcadeFull', ROUND_ON: 'problemRoundOn',
    NOT_ENOUGH_PLAYERS: 'problemPlayers', ROOM_NOT_AVAILABLE: 'problemClosed', FORBIDDEN: 'problemLeader', UNAUTHORIZED: 'problemNotIn', RATE_LIMITED: 'problemSlow',
    AUTH_UNAVAILABLE: 'problemUnavailable', INVALID_STATE: 'problemChanged',
  } as const satisfies Record<string, TextKeyOf<'arcade-lobby'>>)[code as 'FORBIDDEN'] ?? 'problemOther';
  return translate('arcade-lobby', key);
}

/** A result as the arcade shows it. A leaderboard's Stop the clock value is how far off the target it was. */
export function arcadeResult(game: MinigameKey, value: number | null, best = false): string {
  if (best && game === 'stop-clock' && value !== null) return `${(value / 1000).toFixed(2)} s off`;
  return formatMinigameResult(game, value, MINIGAMES[game].defaults);
}
