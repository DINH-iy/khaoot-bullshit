/**
 * A room's commands one at a time, in this process (owner, 1 Jan 2027: a queue instead of hogging). Without it, forty
 * answers in the same second each took a database connection and then waited on the room's lock while holding it, so
 * the host's Next and everyone's reloads queued behind them. Now each waits here, holding nothing, and takes a connection
 * only for its own turn. The host's commands go before players' waiting ones. The database lock stays the guarantee
 * (the server is the room's only writer; see network.ts), this only orders who asks for it.
 */

/** Waiting commands a room keeps at most; past that the server is too busy and the command is refused to be sent again. */
export const ROOM_QUEUE_MAX = 400;

interface Waiting { first: boolean; start: () => void }
interface Room { running: boolean; waiting: Waiting[] }

export class RoomQueueFull extends Error {}

export function createRoomQueue(max = ROOM_QUEUE_MAX) {
  const rooms = new Map<string, Room>();
  const next = (key: string, room: Room) => {
    const waiting = room.waiting.shift();
    if (waiting) waiting.start(); else { room.running = false; rooms.delete(key); }
  };
  return {
    /** Runs `job` when it is this room's turn; `first`: it goes before the players' commands still waiting (the host's). */
    async run<T>(key: string, first: boolean, job: () => Promise<T>): Promise<T> {
      let room = rooms.get(key); if (!room) rooms.set(key, room = { running: false, waiting: [] });
      if (room.running) {
        if (room.waiting.length >= max) throw new RoomQueueFull();
        await new Promise<void>(resolve => {
          const entry = { first, start: resolve };
          // After the other host commands, before every player's.
          const at = first ? room!.waiting.findIndex(other => !other.first) : -1;
          if (at < 0) room!.waiting.push(entry); else room!.waiting.splice(at, 0, entry);
        });
      }
      room.running = true;
      try { return await job(); } finally { next(key, room); }
    },
    /** How many commands wait in each busy room (diagnostics, tests). */
    waiting(key: string) { return rooms.get(key)?.waiting.length ?? 0; },
  };
}

/** The process's one queue: every game service in this server shares it, as they share the rooms. */
export const roomQueue = createRoomQueue();
