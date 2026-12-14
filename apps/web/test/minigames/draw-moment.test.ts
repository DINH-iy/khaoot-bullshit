import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import { minigameMoment } from '../../src/minigames/shared/frame/kit.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const state = (stage: Stage) => ({ role: 'player', view: { status: 'RUNNING', ownSubmission: null, stage } }) as unknown as RoomSnapshot;
const at = Date.parse('2026-12-14T12:00:00.000Z');
const games = ['tap-race', 'reaction'] as const;

describe('a minigame draw in one scene (game kit)', () => {
  it('shows the cards until drawn, the show until its end, then the drawn game’s Ready moment', () => {
    const waiting = { kind: 'minigame', status: 'ACTIVE', revealed: false, minigame: null, explain: null, minigameDraw: { games: [...games], drawn: null } } as unknown as Stage;
    expect(minigameMoment(state(waiting), waiting, at)).toBe('draw');
    const drawn = { ...waiting, minigame: { game: 'reaction', settings: {}, startsAt: null, goAt: null }, explain: { text: null, readyIds: [], auto: true },
      minigameDraw: { games: [...games], drawn: { index: 1, at: new Date(at).toISOString(), until: new Date(at + 8000).toISOString() } } } as unknown as Stage;
    expect(minigameMoment(state(drawn), drawn, at + 7999)).toBe('draw');
    expect(minigameMoment(state(drawn), drawn, at + 8000)).toBe('intro');
  });

  it('keeps an older run (drawn as it opened, without a show) on its game', () => {
    const older = { kind: 'minigame', status: 'ACTIVE', revealed: false, minigame: { game: 'reaction', settings: {}, startsAt: null, goAt: null }, explain: null,
      minigameDraw: { games: [...games], drawn: { index: 1, at: null, until: null } } } as unknown as Stage;
    expect(minigameMoment(state(older), older, at)).toBe('play');
  });
});
