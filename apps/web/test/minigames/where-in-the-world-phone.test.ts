import type { RoomSnapshot } from '@party/contracts';
import { describe, expect, it } from 'vitest';
import { clueLine, geoKm, geoPoints } from '../../src/minigames/where-in-the-world/people.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const stage = (settings: Record<string, unknown>, picture = false) =>
  ({ minigame: { settings }, media: picture ? { kind: 'image' } : undefined }) as unknown as Stage;

describe('Where in the world? on the phone', () => {
  it('writes points and distances as the boards do', () => {
    expect(geoPoints('1000000')).toBe('+1,000');
    expect(geoPoints('741000')).toBe('+741');
    expect(geoPoints(undefined)).toBe('0');
    expect(geoKm(6470)).toBe('647 km');
  });

  it('says anywhere inside counts only when it does', () => {
    expect(clueLine(stage({ answerKind: 'city' }))).toMatch(/inside/i);
    expect(clueLine(stage({ answerKind: 'country', inside: true }))).toMatch(/inside/i);
    expect(clueLine(stage({ answerKind: 'city', inside: false }))).toBeNull();
    expect(clueLine(stage({ answerKind: 'spot' }, true))).toMatch(/picture/i);
    expect(clueLine(stage({ answerKind: 'spot' }))).toBeNull();
  });
});
