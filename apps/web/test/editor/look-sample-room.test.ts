import { describe, expect, it } from 'vitest';
import { RoomSnapshotSchema } from '@party/contracts';
import { sampleRoom } from '../../src/editor/look/sample-room.js';

// The Look tab draws its moments with the room's own screens from a made-up room: it must be a room the server could send.
describe('the Look tab’s sample room', () => {
  for (const role of ['display', 'player'] as const) for (const moment of ['lobby', 'question', 'saved', 'before', 'results', 'scores'] as const) {
    it(`is a valid room for the ${role === 'display' ? 'shared screen' : 'phone'} at “${moment}”`, () => {
      const room = sampleRoom({ title: 'Kerst', prompt: 'Een?', options: ['1', '2', '3', '4'], role, moment });
      expect(RoomSnapshotSchema.safeParse(room).error?.issues ?? []).toEqual([]);
    });
  }
});
