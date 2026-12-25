import { CLAP_END_MS, clapBeatCount } from '@party/contracts';
import { requireGame } from '../../game/errors.js';
import type { ResultJudge } from '../shared/judging.js';

export const clapBeat: ResultJudge = ({ settings, value, at, started }) => {
  requireGame(value.value <= clapBeatCount(settings) && at >= started + CLAP_END_MS - 150, 'INVALID_SUBMISSION');
  // Which beats: absent from a phone still on an older page, otherwise exactly the number it claims.
  const { beats } = value;
  requireGame(!beats || (beats.length === value.value && beats.every(beat => beat < clapBeatCount(settings))), 'INVALID_SUBMISSION');
  return { value: value.value, ...(beats ? { beats } : {}) };
};
