import { COIN_SIDES, type MinigameKey, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { translate } from '../i18n/texts.js';
import { minigameResult } from '../minigames/shared/result-label.js';
import { betSummary } from '../minigames/red-or-black-roulette/roulette.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Entry = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>['entries'][number];

/**
 * Games whose phones play a reveal of their own first (the dots counted up, the coin, the wheel, the doors, the room's
 * side, Hangman's word, Undercover's roles, the graph's real line, the bus): how long it stays, counted from the
 * server's reveal, before the arcade's result page shows everyone's answer.
 */
export const REVEAL_HOLD_MS: Partial<Record<MinigameKey, number>> = {
  'count-the-dots': 10_000, 'heads-or-tails': 5000, 'red-or-black-roulette': 7000, 'lucky-doors': 5000, majority: 5000,
  hangman: 8000, undercover: 8000, 'draw-the-graph': 8000, bus: 6000,
};
/** A round in teams (any game) keeps the game kit's team result this long; a duel its board's end. */
export const TEAM_REVEAL_HOLD_MS = 8000;
export const DUEL_REVEAL_HOLD_MS = 6000;

/** Games whose server places only say who won (or none at all): the result page ranks them by the points instead. */
export const RANKED_BY_POINTS: ReadonlySet<string> = new Set(['heads-or-tails', 'red-or-black-roulette', 'lucky-doors', 'majority']);

/**
 * What a player answered or reached, beside their name on the result page (“Heads”, “Door 2”, “Guessed 47 · 3 off”,
 * “4 sips”). More per game, from the round's own view: arcade-answer-details.tsx.
 */
export function arcadeAnswer(game: MinigameKey, entry: Entry, settings: MinigameSettings): string {
  const { value } = entry;
  if (game === 'red-or-black-roulette' && entry.bets?.length) return betSummary(entry.bets);
  if (value === null) return '';
  switch (game) {
    case 'tap-race': return translate('minigame-kit', 'tapsN', { count: value });
    case 'count-the-dots': return entry.dotGuess === undefined ? minigameResult(game, value, settings)
      : `${translate('arcade-round', 'guessed', { guess: entry.dotGuess })} · ${translate('controls', 'dotOff', { value })}`;
    case 'heads-or-tails': return translate('coin', COIN_SIDES[value] ?? 'heads');
    default: return minigameResult(game, value, settings);
  }
}
