import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import { sameRoom } from '../../src/room/use-room.js';

const room = (revision: number, serverTime: string, connected = true) => ({ roomCode: 'ABCD', view: { revision, serverTime, status: 'RUNNING' },
  players: [{ id: 'a', displayName: 'Ann', connected }] }) as unknown as RoomSnapshot;

// A sync that brings nothing new keeps the screen as it is (no render of the whole room).
describe('a sync of the same room', () => {
  it('is the same when only the server time differs', () => {
    expect(sameRoom(room(4, '2026-12-31T10:00:00.000Z'), room(4, '2026-12-31T10:00:02.000Z'))).toBe(true);
  });
  it('is new when anything else changed, even at the same revision', () => {
    expect(sameRoom(room(4, 'x'), room(4, 'x', false))).toBe(false);
    expect(sameRoom(room(4, 'x'), room(5, 'x'))).toBe(false);
  });
});
