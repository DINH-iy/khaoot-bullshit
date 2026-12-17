import { describe, expect, it } from 'vitest';
import { wheelCues } from '../../src/room-extras/wheel-clicks.js';

const song = { kind: 'media' as const, id: '1c6f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b' };

describe('the wheel’s sounds', () => {
  it('take the scene’s own choice first, then the game’s (owner, 17 Dec 2026)', () => {
    expect(wheelCues({ wheelWin: 'fanfare', wheelClick: 'off' }, { wheelWin: song })).toEqual({ wheelWin: song, wheelClick: 'off' });
    // A scene that keeps the standard choice leaves the game's in place.
    expect(wheelCues({ wheelWin: 'fanfare' }, { wheelWin: 'default' })).toEqual({ wheelWin: 'fanfare' });
    expect(wheelCues(undefined, { wheelWin: 'applause' })).toEqual({ wheelWin: 'applause' });
    expect(wheelCues(undefined, undefined)).toBeUndefined();
  });
});
