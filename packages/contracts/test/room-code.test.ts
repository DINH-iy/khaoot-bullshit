import { describe, expect, it } from 'vitest';
import { cleanRoomCode, formatRoomCode, RoomCodeSchema } from '../src/rooms.js';

describe('room codes', () => {
  it('are shown as three, a dash and three; the dash is only for reading', () => {
    expect(formatRoomCode('KX7Q2M')).toBe('KX7-Q2M');
    expect(cleanRoomCode(formatRoomCode('KX7Q2M'))).toBe('KX7Q2M');
    expect(RoomCodeSchema.safeParse(cleanRoomCode('kx7-q2m')).success).toBe(true);
  });
  it('show a half-typed code as typed', () => {
    expect(formatRoomCode('KX')).toBe('KX');
    expect(formatRoomCode('KX7Q')).toBe('KX7-Q');
  });
});
