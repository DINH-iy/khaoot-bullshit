import { CLOSING_STAMP_MS } from '@party/contracts';
import type { Prisma } from '../generated/prisma/client.js';

// Between a game and its results: a closed round that is not revealed yet. Every screen counts from the same moment on
// the server's clock. The count stands still while the room is paused and while the host holds it (Wait).

interface Closing { by: 'time' | 'host'; /** Counts from here instead of the close: after a pause or Go on. */ from?: string; /** Standing still, this far in. */ heldMs?: number; /** Stopped by the host, not only by a pause. */ wait?: true }
type Run = { presentation: unknown; closedAt: Date | null; status: string; revealedAt: Date | null };

export function readClosing(presentation: unknown): Closing {
  const stored = (presentation as { closing?: Partial<Closing> } | null)?.closing;
  return { by: stored?.by === 'time' ? 'time' : 'host', ...(typeof stored?.from === 'string' ? { from: stored.from } : {}), ...(typeof stored?.heldMs === 'number' ? { heldMs: stored.heldMs } : {}), ...(stored?.wait === true ? { wait: true as const } : {}) };
}
export const withClosing = (presentation: unknown, closing: Closing) => ({ ...(presentation as Record<string, unknown> | null), closing }) as unknown as Prisma.InputJsonObject;

/** Heads or Tails set to wait for the host: the coin is flipped by the host's Reveal, never by closing or auto-reveal. */
export function hostFlips(stage: { kind: string; game?: string; settings?: unknown }): boolean {
  return stage.kind === 'minigame' && stage.game === 'heads-or-tails' && (stage.settings as { flip?: string } | undefined)?.flip === 'host';
}
/** Whether a round is closed and waits for its reveal. */
export const isClosing = (run: Run) => run.status === 'CLOSED' && !run.revealedAt && run.closedAt !== null;
export const closingFrom = (run: Run) => { const { from } = readClosing(run.presentation); return from ? new Date(from) : run.closedAt!; };

/** Stops the count (Wait, or the room pauses) or lets it go on; null when nothing changes. The host's Go on starts the question's own time again, without the stamp. */
export function holdClosing(run: Run, hold: boolean, by: 'host' | 'pause', now: Date): Closing | null {
  const closing = readClosing(run.presentation); const held = closing.heldMs !== undefined;
  if (hold) {
    if (held) return by === 'host' && !closing.wait ? { ...closing, wait: true } : null;
    return { by: closing.by, heldMs: Math.max(0, now.getTime() - closingFrom(run).getTime()), ...(by === 'host' ? { wait: true as const } : {}) };
  }
  if (!held || (by === 'pause' && closing.wait)) return null;
  return { by: closing.by, from: new Date(now.getTime() - (by === 'host' ? CLOSING_STAMP_MS : closing.heldMs!)).toISOString() };
}

/** What every screen gets: when it closed and why, how long until the result comes by itself (only when it does), and whether the count stands still. */
export function closingView(run: Run, allIn: boolean, revealSeconds: number | null, { nobody = false, poll = false }: { nobody?: boolean; poll?: boolean } = {}) {
  const { by, heldMs, wait } = readClosing(run.presentation);
  return { at: closingFrom(run).toISOString(), by: allIn ? 'all' as const : by, ...(revealSeconds === null ? {} : { revealMs: revealSeconds * 1000 }), ...(heldMs === undefined ? {} : { heldMs }), ...(wait ? { wait: true as const } : {}), ...(nobody ? { nobody: true as const } : {}), ...(poll ? { poll: true as const } : {}) };
}
