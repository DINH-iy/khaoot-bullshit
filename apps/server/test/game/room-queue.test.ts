import { describe, expect, it } from 'vitest';
import { createRoomQueue, RoomQueueFull } from '../../src/game/room-queue.js';
import { createSyncLimit } from '../../src/rooms/sync-limit.js';

const gate = () => { let open!: () => void; const shut = new Promise<void>(resolve => { open = resolve; }); return { shut, open }; };

describe("a room's commands one at a time", () => {
  it('runs one command per room at a time, in order, with the host before the players still waiting', async () => {
    const queue = createRoomQueue(); const order: string[] = []; const first = gate();
    const running = queue.run('room', false, async () => { order.push('ada'); await first.shut; });
    const waiting = [queue.run('room', false, async () => { order.push('ben'); }), queue.run('room', false, async () => { order.push('cy'); }),
      queue.run('room', true, async () => { order.push('host'); })];
    // Another room does not wait for this one.
    await queue.run('other', false, async () => { order.push('elsewhere'); });
    expect(queue.waiting('room')).toBe(3);
    first.open(); await Promise.all([running, ...waiting]);
    expect(order).toEqual(['ada', 'elsewhere', 'host', 'ben', 'cy']);
    expect(queue.waiting('room')).toBe(0);
  });
  it('goes on after a command that fails, and refuses more than it keeps', async () => {
    const queue = createRoomQueue(1); const first = gate();
    const failing = queue.run('room', false, async () => { await first.shut; throw new Error('no'); });
    const next = queue.run('room', false, async () => 'done');
    await expect(queue.run('room', false, async () => 'too many')).rejects.toBeInstanceOf(RoomQueueFull);
    first.open();
    await expect(failing).rejects.toThrow('no'); await expect(next).resolves.toBe('done');
  });
});

describe('room reloads a few at a time', () => {
  it('builds at most that many at once, the screens before the phones', async () => {
    const limit = createSyncLimit(2); const order: string[] = []; const gates = [gate(), gate(), gate()];
    const busy = [0, 1].map(index => limit.run(false, async () => { order.push(`phone${index}`); await gates[index]!.shut; }));
    const later = [limit.run(false, async () => { order.push('phone2'); }), limit.run(true, async () => { order.push('tv'); await gates[2]!.shut; })];
    expect(limit.waiting()).toBe(2); expect(order).toEqual(['phone0', 'phone1']);
    // A place comes free: the TV's reload goes first, though the phone asked before it.
    gates[0]!.open(); await busy[0]; await new Promise(resolve => setTimeout(resolve, 0));
    expect(order).toEqual(['phone0', 'phone1', 'tv']); expect(limit.waiting()).toBe(1);
    gates[1]!.open(); gates[2]!.open(); await Promise.all([...busy, ...later]);
    expect(order).toEqual(['phone0', 'phone1', 'tv', 'phone2']);
  });
});
