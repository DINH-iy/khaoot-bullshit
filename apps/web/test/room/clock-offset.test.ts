import { describe, expect, it } from 'vitest';
import { estimateClockOffset } from '../../src/room/clock-offset.js';

// A phone whose clock is 2 s behind the server's; the server reads its clock halfway through each heartbeat.
const SKEW = 2000;
const beat = (sentAt: number, out: number, back: number) => ({ sentAt, roundTripMs: out + back, serverTime: sentAt + out + SKEW });

describe('the phone clock against the server clock', () => {
  it('is unknown before any heartbeat', () => {
    expect(estimateClockOffset([])).toBeNull();
  });

  it('counts the time a reply takes to arrive, so a phone does not run late', () => {
    // Taking the server time as “now” on arrival would put the phone 150 ms late: its time-up answer would leave late too.
    expect(estimateClockOffset([beat(10_000, 150, 150)])).toBe(SKEW);
  });

  it('trusts the quickest heartbeat over slow ones', () => {
    // A slow heartbeat waited on the way out (a busy server or Wi-Fi), which halving its trip cannot tell apart.
    const samples = [beat(0, 900, 100), beat(10_000, 40, 40), beat(20_000, 600, 50)];
    expect(estimateClockOffset(samples)).toBe(SKEW);
  });
});
