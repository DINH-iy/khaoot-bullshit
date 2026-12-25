import type { Server, Socket } from 'socket.io';
import { FilesStateSchema, type FilesState, type RoomFiles } from '@party/contracts';
import type { Principal } from './gateway.js';

/** The host hears the room's phones together, at most this often: forty phones are a few messages, not a stream. */
const EVERY_MS = 250;
/** States one device may send per ten seconds (a whole download is six); more are dropped, the next one says it again. */
const PER_TEN_SECONDS = 30;

/**
 * Getting ready (page 56): phones and the shared screen say how far they are with the game's big files, and only the
 * host's screens hear it. A phone speaks for its own seat only (taken from its key, not from what it sends). Kept in
 * this process while someone is in the room, so a phone that reconnects is shown where it was; nothing depends on it.
 */
export function registerGettingReady(io: Server) {
  const rooms = new Map<string, { players: Map<string, FilesState>; screen: FilesState | null; timer: ReturnType<typeof setTimeout> | null }>();
  const told = (sessionId: string): RoomFiles => { const room = rooms.get(sessionId); return { players: Object.fromEntries(room?.players ?? []), screen: room?.screen ?? null }; };
  const tell = (sessionId: string) => {
    const room = rooms.get(sessionId); if (!room || room.timer) return;
    room.timer = setTimeout(() => { room.timer = null; io.to(`host:${sessionId}`).emit('room.files', told(sessionId)); }, EVERY_MS); room.timer.unref();
  };
  return {
    connect(socket: Socket, principal: Principal) {
      const { sessionId, role, actor } = principal;
      if (role === 'host' && rooms.has(sessionId)) socket.emit('room.files', told(sessionId));
      if (role === 'display' || actor.role === 'player') {
        let from = 0; let count = 0;
        socket.on('room.files', (input: unknown) => {
          const now = Date.now(); if (now - from > 10_000) { from = now; count = 0; }
          if (++count > PER_TEN_SECONDS) return;
          const parsed = FilesStateSchema.safeParse(input); if (!parsed.success) return;
          let room = rooms.get(sessionId); if (!room) rooms.set(sessionId, room = { players: new Map(), screen: null, timer: null });
          if (actor.role === 'player') room.players.set(actor.playerId, parsed.data); else room.screen = parsed.data;
          tell(sessionId);
        });
      }
      socket.on('disconnect', () => {
        // The last one out: nothing is kept.
        if (!io.sockets.adapter.rooms.get(`session:${sessionId}`)?.size) { const room = rooms.get(sessionId); if (room?.timer) clearTimeout(room.timer); rooms.delete(sessionId); }
        else if (role === 'display' && !io.sockets.adapter.rooms.get(`display:${sessionId}`)?.size) { const room = rooms.get(sessionId); if (room?.screen) { room.screen = null; tell(sessionId); } }
      });
    },
  };
}
