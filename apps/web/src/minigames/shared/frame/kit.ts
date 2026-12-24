import { MINIGAMES, type MinigameKey, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import type { IconName } from '../../../presentation/icons.js';
import { translate } from '../../../i18n/texts.js';
import { ordinal } from '../../../i18n/ordinal.js';
import { formatPoints } from '../../../room/results.js';
import { teamRule, teamScored } from './team-frame.js';

// The game kit (canvas page 22, DESIGN.md §9): every minigame has the same moments and one control pattern.
// This file says which moment a minigame is in and what its intro shows; the frame draws it.

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const k = (key: Parameters<typeof translate<'minigame-kit'>>[1], values?: Record<string, string | number>) => translate('minigame-kit', key, values);

/** The control patterns of the game kit: each minigame picks one. */
export type ControlPattern = 'pad' | 'choices' | 'aim' | 'number' | 'draw' | 'board' | 'stop' | 'turns';
const PATTERN: Record<MinigameKey, ControlPattern> = {
  'tap-race': 'pad', reaction: 'pad', 'clap-beat': 'pad', 'lucky-doors': 'choices', 'heads-or-tails': 'choices', majority: 'choices', bus: 'choices',
  'cut-the-line': 'aim', 'match-the-angle': 'aim', 'draw-the-graph': 'aim', 'count-the-dots': 'number', 'perfect-circle': 'draw', 'relay-drawing': 'draw',
  hangman: 'board', 'red-or-black-roulette': 'board', 'speed-run': 'board', 'brick-rally': 'board', 'stop-clock': 'stop', undercover: 'turns',
  // Where in the world?: aim (drop and drag the pin), then Lock in.
  'where-in-the-world': 'aim',
};
const PATTERN_ICON: Record<ControlPattern, IconName> = { pad: 'pointer', choices: 'split', aim: 'move', number: 'plus', draw: 'pencil', board: 'grid-3x3', stop: 'timer', turns: 'users' };
export const controlPattern = (game: MinigameKey) => PATTERN[game];
export const patternIcon = (game: MinigameKey) => PATTERN_ICON[PATTERN[game]];

/** The playing time this round shows on its intro: a tap race's own seconds, else the scene's timer. */
export function playSeconds(stage: Stage): number | null {
  const game = stage.minigame?.game as MinigameKey | undefined;
  if (game === 'tap-race') return (stage.minigame!.settings as MinigameSettings<'tap-race'>).seconds ?? 10;
  return stage.timerMs ? Math.round(stage.timerMs / 1000) : null;
}

/** What “On your phone” says on the shared screen's intro. */
export function phoneLine(game: MinigameKey, seconds: number | null): string {
  return game === 'tap-race' ? k('phone.tap-race', { seconds: seconds ?? 10 }) : k(`phone.${PATTERN[game]}`);
}

/** How a round is won, for the intro's chip; null for games without a winner by result (doors, coin, roulette…). */
export function winLine(game: MinigameKey): string | null {
  if (MINIGAMES[game].closeness && game !== 'stop-clock') return k('win.closest');
  switch (game) {
    case 'reaction': case 'tap-race': case 'clap-beat': case 'speed-run': case 'brick-rally': case 'stop-clock': case 'perfect-circle':
    case 'relay-drawing': case 'bus': case 'hangman': return k(`win.${game}`);
    default: return null;
  }
}

/** The intro's chips (board MgPhoneIntro): the time, how to win, the points for the first three places. */
export function introFacts(stage: Stage): { icon: IconName; text: string }[] {
  const game = stage.minigame?.game as MinigameKey | undefined; if (!game) return [];
  const seconds = playSeconds(stage); const win = winLine(game);
  const places = stage.minigame?.placesMilli?.slice(0, 3).map((milli, index) => k('places', { place: ordinal(index + 1), points: formatPoints(milli) })).join(' · ');
  return [
    ...(seconds ? [{ icon: 'timer' as const, text: k('seconds', { count: seconds }) }] : []),
    ...(win ? [{ icon: 'trophy' as const, text: win }] : []),
    ...(places ? [{ icon: 'medal' as const, text: places }] : []),
    // In teams: how the team score counts (it moved here from the phone's team card, page 50).
    ...(teamScored(stage) ? [{ icon: 'users' as const, text: k(({ best: 'teamRuleBest', total: 'teamRuleTotal', average: 'teamRuleAverage' } as const)[teamRule(stage)]) }] : []),
  ];
}

/** m:ss, for the header's time and the screen's “0:04 left”. */
export const clock = (ms: number) => { const seconds = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };

/** The moment a minigame is in, as one screen sees it (game kit: How to play → 3-2-1 → Play → Done → Result; Paused). */
export type Moment = 'draw' | 'intro' | 'countdown' | 'play' | 'done' | 'result' | 'paused';
/** A minigame draw in one scene still on screen: its cards before the draw, then the shuffle and "Next up" (step 5.2). */
export function drawShowing(stage: Stage, now: number): boolean {
  const draw = stage.minigameDraw;
  return Boolean(draw && !stage.revealed && (!draw.drawn || (draw.drawn.until !== null && now < Date.parse(draw.drawn.until))));
}
export function minigameMoment(state: RoomSnapshot, stage: Stage, now: number): Moment {
  if (stage.revealed) return 'result';
  if (drawShowing(stage, now)) return 'draw';
  if (state.view.status === 'PAUSED') return 'paused';
  if (stage.explain?.auto) return 'intro';
  if (stage.status === 'CLOSED') return 'done';
  const startsAt = stage.minigame?.startsAt ? Date.parse(stage.minigame.startsAt) : null;
  if (startsAt !== null && now < startsAt) return 'countdown';
  // Heads or Tails: the guess can change until the guesses close, so the coins stay; Where in the world?: the pin can move until time is up.
  if (state.role === 'player' && state.view.ownSubmission && stage.minigame?.game !== 'heads-or-tails' && stage.minigame?.game !== 'where-in-the-world') return 'done';
  return 'play';
}
