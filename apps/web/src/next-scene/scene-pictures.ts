import type { ArcadeGame, NextSceneFit, RunningOrderRow } from '@party/contracts';
import { GAME_COVERS } from '../presentation/game-covers.js';
import type { IconName } from '../presentation/icons.js';

/** The picture of the scene that comes: an icon on one of the style's answer colours (1 to 6; the boards' colours). */
export interface ScenePicture { icon: IconName; color: number }
const KINDS: Record<NextSceneFit, ScenePicture> = {
  quiz: { icon: 'quiz', color: 2 }, minigame: { icon: 'gamepad-2', color: 6 }, drawing: { icon: 'brush-round', color: 4 }, music: { icon: 'music', color: 5 }, photos: { icon: 'photo', color: 6 }, map: { icon: 'map-pin', color: 2 },
  writing: { icon: 'pen', color: 6 }, duel: { icon: 'swords', color: 1 }, number: { icon: 'number', color: 5 }, order: { icon: 'order', color: 2 }, poll: { icon: 'chart-column', color: 3 }, vote: { icon: 'vote', color: 6 },
  challenge: { icon: 'trophy', color: 5 }, whowrote: { icon: 'user-search', color: 1 }, aboutplayer: { icon: 'heart', color: 4 }, mostlikely: { icon: 'crown', color: 3 }, together: { icon: 'brush-round', color: 5 }, route: { icon: 'route', color: 3 },
  teams: { icon: 'teams', color: 2 }, scoreboard: { icon: 'bars', color: 3 }, answers: { icon: 'gallery-horizontal-end', color: 6 }, info: { icon: 'text', color: 2 }, round: { icon: 'flag', color: 1 }, first: { icon: 'flag', color: 1 }, end: { icon: 'trophy', color: 3 }, other: { icon: 'quiz', color: 2 },
};
const GAMES: Partial<Record<string, number>> = { reaction: 6, 'clap-beat': 1, 'tap-race': 5, 'speed-run': 4, 'brick-rally': 1, 'stop-clock': 2, 'lucky-doors': 6, 'perfect-circle': 4, 'cut-the-line': 1, 'match-the-angle': 5, 'count-the-dots': 2, 'draw-the-graph': 4,
  'heads-or-tails': 3, 'red-or-black-roulette': 1, 'relay-drawing': 5, 'draw-together': 5, hangman: 5, undercover: 5, majority: 2, 'eight-ball': 4 };
export function scenePicture(fit: NextSceneFit, game?: string): ScenePicture {
  const cover = game && Object.hasOwn(GAME_COVERS, game) ? GAME_COVERS[game as ArcadeGame] : undefined;
  return cover ? { icon: cover.icon, color: GAMES[game!] ?? KINDS.minigame.color } : KINDS[fit];
}
export const gameOf = (row: RunningOrderRow | undefined) => row?.game;
