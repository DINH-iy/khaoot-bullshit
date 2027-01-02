import { describe, expect, it } from 'vitest';
import { playRuns, type OutboxRow } from '../../src/rooms/play-runs.js';

const play = (id: string, revision: number, part = 'quizBoard', sessionId = 'room', stageRunId = 'run'): OutboxRow => ({ id, sessionId, audience: 'PLAYER', type: 'session.play', revision, payload: { part, stageRunId } });
const other = (id: string, revision: number, audience = 'PLAYER', type = 'session.changed'): OutboxRow => ({ id, sessionId: 'room', audience, type, revision, payload: {} });

describe('play notices waiting back to back', () => {
  it('sends only the last of a run, from its first revision; the host and the shared screen do not break it', () => {
    const runs = playRuns([play('a', 5), other('h6', 6, 'HOST'), play('b', 6), other('d7', 7, 'DISPLAY'), play('c', 7)]);
    expect([...runs.skip].sort()).toEqual(['a', 'b']); expect([...runs.from]).toEqual([['c', 5]]);
  });
  it('breaks the run at anything else for the phones, another part or round, or a missing revision', () => {
    expect(playRuns([play('a', 5), other('x', 6), play('b', 7)]).skip.size).toBe(0);
    expect(playRuns([play('a', 5), play('b', 6, 'steps')]).skip.size).toBe(0);
    expect(playRuns([play('a', 5), play('b', 6, 'quizBoard', 'room', 'other')]).skip.size).toBe(0);
    expect(playRuns([play('a', 5), play('b', 7)]).skip.size).toBe(0);
  });
  it('keeps rooms apart', () => {
    const runs = playRuns([play('a', 5), play('x', 9, 'quizBoard', 'other'), play('b', 6), play('y', 10, 'quizBoard', 'other')]);
    expect([...runs.skip].sort()).toEqual(['a', 'x']); expect([...runs.from].sort()).toEqual([['b', 5], ['y', 9]]);
  });
});
