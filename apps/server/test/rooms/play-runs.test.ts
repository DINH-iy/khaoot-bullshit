import { describe, expect, it } from 'vitest';
import { HOLD_MS, HOLD_RUN_MS, playRuns, type OutboxRow } from '../../src/rooms/play-runs.js';

const NOW = 1_000_000; const OLD = new Date(NOW - 10_000);
const play = (id: string, revision: number, { part = 'quizBoard', sessionId = 'room', stageRunId = 'run', createdAt = OLD } = {}): OutboxRow => ({ id, sessionId, audience: 'PLAYER', type: 'session.play', revision, payload: { part, stageRunId }, createdAt });
const other = (id: string, revision: number, audience = 'PLAYER', type = 'session.changed'): OutboxRow => ({ id, sessionId: 'room', audience, type, revision, payload: {}, createdAt: OLD });

describe('play notices waiting back to back', () => {
  it('sends only the last of a run, from its first revision; the host and the shared screen do not break it', () => {
    const runs = playRuns([play('a', 5), other('h6', 6, 'HOST'), play('b', 6), other('d7', 7, 'DISPLAY'), play('c', 7)], NOW);
    expect([...runs.skip].sort()).toEqual(['a', 'b']); expect([...runs.from]).toEqual([['c', 5]]); expect(runs.hold.size).toBe(0);
  });
  it('breaks the run at anything else for the phones, another part or round, or a missing revision', () => {
    expect(playRuns([play('a', 5), other('x', 6), play('b', 7)], NOW).skip.size).toBe(0);
    expect(playRuns([play('a', 5), play('b', 6, { part: 'steps' })], NOW).skip.size).toBe(0);
    expect(playRuns([play('a', 5), play('b', 6, { stageRunId: 'other' })], NOW).skip.size).toBe(0);
    expect(playRuns([play('a', 5), play('b', 7)], NOW).skip.size).toBe(0);
  });
  it('keeps rooms apart', () => {
    const runs = playRuns([play('a', 5), play('x', 9, { sessionId: 'other' }), play('b', 6), play('y', 10, { sessionId: 'other' })], NOW);
    expect([...runs.skip].sort()).toEqual(['a', 'x']); expect([...runs.from].sort()).toEqual([['b', 5], ['y', 9]]);
  });
  it('holds a room\'s newest run while it grows, whole, but never longer than the run\'s time', () => {
    const fresh = new Date(NOW - HOLD_MS / 2);
    const growing = playRuns([play('a', 5, { createdAt: new Date(NOW - HOLD_RUN_MS / 2) }), play('b', 6, { createdAt: fresh })], NOW);
    expect([...growing.hold].sort()).toEqual(['a', 'b']); expect(growing.skip.size).toBe(0); expect(growing.from.size).toBe(0);
    const long = playRuns([play('a', 5, { createdAt: new Date(NOW - HOLD_RUN_MS) }), play('b', 6, { createdAt: fresh })], NOW);
    expect(long.hold.size).toBe(0); expect([...long.skip]).toEqual(['a']);
    // An older run before something else is sent at once.
    const earlier = playRuns([play('a', 5, { createdAt: fresh }), other('x', 6)], NOW);
    expect(earlier.hold.size).toBe(0);
  });
});
