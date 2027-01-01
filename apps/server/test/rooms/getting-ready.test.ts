import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Server, Socket } from 'socket.io';
import { registerGettingReady } from '../../src/rooms/getting-ready.js';
import type { Principal } from '../../src/rooms/gateway.js';

const ROOM = '10000000-0000-4000-8000-000000000001'; const id = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function room() {
  const sent: { to: string; event: string; data: unknown }[] = []; const rooms = new Map<string, Set<string>>(); let next = 0;
  const io = { to: (to: string) => ({ emit: (event: string, data: unknown) => sent.push({ to, event, data }) }), sockets: { adapter: { rooms } } } as unknown as Server;
  const ready = registerGettingReady(io);
  const join = (role: 'player' | 'host' | 'display', playerId?: string) => {
    const socket = new EventEmitter(); const key = String(++next); const own: unknown[] = [];
    // Listeners by hand: `emit` of a real socket goes to the device, not to the server's own listeners.
    const listeners = new Map<string, (input?: unknown) => void>();
    Object.assign(socket, { on: (event: string, run: (input?: unknown) => void) => { listeners.set(event, run); }, emit: (_event: string, data: unknown) => { own.push(data); } });
    for (const name of [`session:${ROOM}`, `${role}:${ROOM}`]) rooms.set(name, (rooms.get(name) ?? new Set()).add(key));
    ready.connect(socket as unknown as Socket, { sessionId: ROOM, role, actor: playerId ? { role: 'player', playerId } : { role } } as unknown as Principal);
    return { own, says: (data: unknown) => listeners.get('room.files')?.(data), leaves: () => { for (const set of rooms.values()) set.delete(key); listeners.get('disconnect')?.(); } };
  };
  return { sent, join };
}
describe('getting ready, told to the host', () => {
  beforeEach(() => { vi.useFakeTimers(); }); afterEach(() => { vi.useRealTimers(); });
  it('forty phones at once are one message, only to the host', () => {
    const { sent, join } = room(); join('host');
    for (let n = 1; n <= 40; n++) join('player', id(n)).says({ state: 'loading', quarter: 1 });
    vi.advanceTimersByTime(300);
    expect(sent).toHaveLength(1); expect(sent[0]).toMatchObject({ to: `host:${ROOM}`, event: 'room.files' });
    expect(Object.keys((sent[0]!.data as { players: object }).players)).toHaveLength(40);
  });
  it('a phone speaks only for itself, and nonsense is dropped', () => {
    const { sent, join } = room(); const phone = join('player', id(1));
    for (const nonsense of [null, 'ready', { state: 'done', quarter: 1 }, { state: 'ready', quarter: 9 }, { state: 'ready', quarter: 3, playerId: id(2) }]) phone.says(nonsense);
    vi.advanceTimersByTime(300); expect(sent).toEqual([]);
    phone.says({ state: 'ready', quarter: 3 }); vi.advanceTimersByTime(300);
    expect(sent[0]!.data).toEqual({ players: { [id(1)]: { state: 'ready', quarter: 3 } }, screen: null, screenMedia: null });
    // The host has no download to tell about.
    join('host').says({ state: 'ready', quarter: 3 }); vi.advanceTimersByTime(300); expect(sent).toHaveLength(1);
  });
  it('a phone that falls away is remembered, a screen that left is not, and an empty room is forgotten', () => {
    const { join } = room(); const phone = join('player', id(1)); const screen = join('display');
    phone.says({ state: 'loading', quarter: 2 }); screen.says({ state: 'simple', quarter: 3 }); vi.advanceTimersByTime(300);
    phone.leaves(); expect(join('host').own.at(-1)).toMatchObject({ players: { [id(1)]: { quarter: 2 } }, screen: { state: 'simple' } });
    screen.leaves(); const host = join('host'); expect(host.own.at(-1)).toMatchObject({ screen: null });
  });
});
