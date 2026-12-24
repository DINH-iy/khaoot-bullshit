import { CLAP_END_MS, clapBeatCount } from '@party/contracts';
import { requireGame } from '../../game/errors.js';
import type { ResultJudge } from '../shared/judging.js';

export const clapBeat: ResultJudge = ({ settings, value, at, started }) => {
  requireGame(value.value <= clapBeatCount(settings) && at >= started + CLAP_END_MS - 150, 'INVALID_SUBMISSION');
  return { value: value.value };
};
