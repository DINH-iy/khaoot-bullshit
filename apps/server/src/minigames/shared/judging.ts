import type { BrickField, GeoPlayValue, GeoPoint, MinigameSettings, RouletteBets } from '@party/contracts';
import type { Fairness } from './fairness.js';
import type { MinigameRun } from './rules.js';

export interface ClaimedResult {
  value: number;
  early?: true | undefined;
  brickTrace?: string | undefined;
  /** Clap the beat: which beats were hit. */
  beats?: number[] | undefined;
  stroke?: number[] | undefined;
  graphLine?: number[] | undefined;
  teamId?: string | undefined;
  bets?: RouletteBets | undefined;
  pin?: GeoPoint | undefined;
  /** Where in the world?: dropped, not locked in. */
  open?: true | undefined;
  /** Where in the world? with fog of war: the phone's fog taps. */
  taps?: number | undefined;
  /** The other map games: the phone's answer beside the pin (modes.ts). */
  geo?: GeoPlayValue | undefined;
}

export interface JudgedResult {
  value: number;
  early?: true;
  bricks?: BrickField;
  beats?: number[];
  stroke?: number[];
  teamId?: string;
  cut?: number;
  angle?: number;
  dotGuess?: number;
  graphLine?: number[];
  bets?: RouletteBets;
  pin?: GeoPoint;
  open?: true;
  taps?: number;
  geo?: GeoPlayValue;
}

export type ResultJudge = (input: {
  settings: MinigameSettings;
  run: MinigameRun;
  value: ClaimedResult;
  at: number;
  started: number;
  fair: Fairness;
}) => JudgedResult;
