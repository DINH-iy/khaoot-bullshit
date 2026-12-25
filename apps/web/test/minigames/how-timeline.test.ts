import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import { howElapsed } from '../../src/how-it-works/shown.js';
import { opensWithPoster, phaseAt } from '../../src/how-it-works/timeline.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const now = Date.parse('2026-12-25T20:00:00Z');
const stage = (left: number | null, more: Partial<Stage> = {}, explain: object = {}) => ({ explain: { text: null, readyIds: [], auto: true, readyMs: 15_000, ...explain },
  deadlineAt: left === null ? null : new Date(now + left).toISOString(), pausedRemainingMs: null, ...more }) as unknown as Stage;

describe('how far into How it works a screen opens', () => {
  it('counts from the server’s deadline, also before the room’s own countdown runs', () => {
    expect(howElapsed(stage(15_000), null, now)).toBe(0);
    expect(howElapsed(stage(10_100), null, now)).toBe(4900);
    expect(howElapsed(stage(null, { pausedRemainingMs: 9000 }), null, now)).toBe(6000);
  });
  it('counts from its start when the host starts the round', () => {
    expect(howElapsed(stage(null, {}, { auto: undefined, since: new Date(now - 8000).toISOString() }), null, now)).toBe(8000);
  });
  it('shows the poster only to a screen that is in time, and not in a short Ready moment', () => {
    expect([0, 999, 1000, 3300, 8000].map(ms => opensWithPoster(ms, 15_000))).toEqual([true, true, false, false, false]);
    expect(opensWithPoster(0, 5000)).toBe(false);
    expect(opensWithPoster(0, undefined)).toBe(true);
    expect([0, 3099, 3100, 3599, 3600].map(phaseAt)).toEqual(['poster', 'poster', 'change', 'change', 'steps']);
  });
});
