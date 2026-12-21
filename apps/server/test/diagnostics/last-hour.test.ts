import { describe, expect, it } from 'vitest';
import { LastHour } from '../../src/diagnostics/last-hour.js';

describe('the last hour of server answers and reconnects', () => {
  it('counts only the last 60 minutes, reusing a minute an hour later', () => {
    let now = Date.UTC(2026, 11, 21, 20, 0, 30);
    const hour = new LastHour(() => now);
    hour.add(); hour.add();
    now += 30 * 60_000; hour.add();
    expect(hour.count()).toBe(3);
    now += 31 * 60_000; // the first minute is now over an hour ago
    expect(hour.count()).toBe(1);
    now += 60 * 60_000;
    expect(hour.count()).toBe(0);
    hour.add(); // the same slot as the first minute, two hours later: starts from zero
    expect(hour.count()).toBe(1);
  });

  it('reads the median inside its bucket, and none without answers', () => {
    const hour = new LastHour(() => 0);
    expect(hour.median()).toBeNull();
    for (const ms of [30, 35, 38, 39, 40, 900, 4000]) hour.add(ms);
    const median = hour.median()!;
    // The middle answer (39 ms) is in the 30–40 bucket.
    expect(median).toBeGreaterThan(30); expect(median).toBeLessThanOrEqual(40);
    const slow = new LastHour(() => 0); slow.add(9000);
    expect(slow.median()).toBe(5000); // past the last bound: its lower edge, never infinity
  });
});
