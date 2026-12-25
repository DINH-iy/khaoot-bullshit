import type { ArcadeGame } from '@party/contracts';
import type { IconName } from './icon-paths.js';

/**
 * The default cover of every minigame and head-to-head game (canvas page 32): its colour, from a light glow at the
 * top left to a dark corner, and its Lucide icon. The owner can replace a cover with a picture later (Admin › Minigames).
 */
export const GAME_COVERS: Record<ArcadeGame, { icon: IconName; glow: string; dark: string }> = {
  'tap-race': { icon: 'pointer', glow: '#8a5bf5', dark: '#4c1d95' },
  reaction: { icon: 'zap', glow: '#f49d0b', dark: '#b45309' },
  'clap-beat': { icon: 'hand-metal', glow: '#eb4798', dark: '#9d174d' },
  'speed-run': { icon: 'flag', glow: '#10b880', dark: '#065f46' },
  'brick-rally': { icon: 'brick-wall', glow: '#ee4343', dark: '#7f1d1d' },
  'stop-clock': { icon: 'timer', glow: '#0ea4e7', dark: '#0c4a6e' },
  'lucky-doors': { icon: 'door-open', glow: '#f77216', dark: '#7c2d12' },
  'perfect-circle': { icon: 'circle-dashed', glow: '#14b7a5', dark: '#134e4a' },
  'cut-the-line': { icon: 'scissors', glow: '#df1c47', dark: '#4c0519' },
  'match-the-angle': { icon: 'triangle-right', glow: '#6265ef', dark: '#1e1b4b' },
  'count-the-dots': { icon: 'circle-dot', glow: '#3a81f5', dark: '#1e3a8a' },
  'draw-the-graph': { icon: 'chart-line', glow: '#22c45d', dark: '#14532d' },
  'heads-or-tails': { icon: 'coins', glow: '#e9b208', dark: '#713f12' },
  'red-or-black-roulette': { icon: 'ferris-wheel', glow: '#da2626', dark: '#1c1b28' },
  'relay-drawing': { icon: 'pencil', glow: '#a754f6', dark: '#581c87' },
  'draw-together': { icon: 'brush', glow: '#36a2eb', dark: '#312e81' },
  hangman: { icon: 'a-large-small', glow: '#63738a', dark: '#1e293b' },
  bus: { icon: 'bus', glow: '#f39d0c', dark: '#1e3a8a' },
  majority: { icon: 'arrow-left-right', glow: '#2662e9', dark: '#be123c' },
  undercover: { icon: 'venetian-mask', glow: '#465468', dark: '#0f172a' },
  'where-in-the-world': { icon: 'earth', glow: '#8b74ff', dark: '#272043' },
  rps: { icon: 'grab', glow: '#f33e5d', dark: '#881337' },
  tictactoe: { icon: 'grid-3x3', glow: '#06b5d3', dark: '#164e63' },
  chess: { icon: 'crown', glow: '#a6a09d', dark: '#292524' },
  'creature-duel': { icon: 'paw-print', glow: '#83cb16', dark: '#365314' },
  'eight-ball': { icon: 'circle-dot', glow: '#16a249', dark: '#052e16' },
  'country-duel': { icon: 'swords', glow: '#f59e0b', dark: '#4c0519' },
  territory: { icon: 'swords', glow: '#ef4444', dark: '#1d4ed8' },
};
