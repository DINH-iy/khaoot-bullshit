import { roomAssert } from '../rooms/security.js';

/**
 * Uploads written to the media folder at the same moment (the Pi's is on a network share). An upload holds its slot
 * while its bytes arrive, seconds from a phone on Wi-Fi, so refusing the fifth made most of a room that sent its photos
 * together see "busy" and tap again. The rest now wait here, in the order they came, before any of their bytes are
 * read; only a queue that is full, or a wait that is too long, is still refused as RATE_LIMITED.
 */
export const UPLOADS_AT_ONCE = 4;
export const UPLOADS_WAITING = 64;
export const UPLOAD_WAIT_MS = 30_000;

export function createUploadSlots(atOnce = UPLOADS_AT_ONCE, { waiting = UPLOADS_WAITING, waitMs = UPLOAD_WAIT_MS } = {}) {
  let running = 0; const queue: (() => void)[] = [];
  const release = () => {
    const start = queue.shift();
    if (start) start(); else running--;
  };
  return {
    /** Waits for a slot; the returned function gives it back (call it once, in a finally). */
    async take(): Promise<() => void> {
      if (running < atOnce) { running++; return once(release); }
      roomAssert(queue.length < waiting, 'RATE_LIMITED');
      await new Promise<void>((resolve, reject) => {
        const start = () => { clearTimeout(timer); resolve(); };
        const timer = setTimeout(() => { const at = queue.indexOf(start); if (at >= 0) queue.splice(at, 1); reject(new Error('wait')); }, waitMs);
        queue.push(start);
      }).catch(() => roomAssert(false, 'RATE_LIMITED'));
      return once(release);
    },
    /** Uploads writing and waiting now (diagnostics, tests). */
    state: () => ({ running, waiting: queue.length }),
  };
}

const once = (give: () => void) => { let given = false; return () => { if (!given) { given = true; give(); } }; };
