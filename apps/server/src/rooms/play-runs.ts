/**
 * Play notices waiting back to back (minigames/shared/notice.ts): when a room's phones have several in a row for the same
 * part of the same round (40 answers on a quiz board in a second), only the last is worked out and sent, with `from`, the
 * first revision of the run. Every change in between changed only that part, so a phone whose view is at any revision of
 * the run, or just before it, gets the same view as a full read by taking the last one. The rest are just marked sent.
 *
 * A run still growing waits a moment (`hold`: its newest notice is younger than HOLD_MS and the run younger than
 * HOLD_RUN_MS), so a burst goes out as a few notices, not one per move: working out 40 phones' views for every move held
 * up the moves themselves on the Pi (load test, 2 Jan 2027). The phones waited 100–300 ms before reading the room anyway.
 */
export interface OutboxRow { id: string; sessionId: string; audience: string; type: string; revision: number; payload: unknown; createdAt: Date }
export const HOLD_MS = 100; export const HOLD_RUN_MS = 300;

export function playRuns(events: readonly OutboxRow[], now = Date.now()): { skip: Set<string>; hold: Set<string>; from: Map<string, number> } {
  const skip = new Set<string>(); const from = new Map<string, number>();
  type Run = { ids: string[]; revision: number; key: string; from: number; startedAt: number; lastAt: number };
  const open = new Map<string, Run>(); const runs: Run[] = [];
  for (const event of events) {
    if (event.audience !== 'PLAYER') continue;
    const payload = event.payload as { part?: unknown; stageRunId?: unknown } | null;
    const key = event.type === 'session.play' ? `${String(payload?.part)}:${String(payload?.stageRunId)}` : null;
    const before = open.get(event.sessionId); const at = event.createdAt.getTime();
    if (key && before && before.key === key && event.revision === before.revision + 1) {
      before.ids.push(event.id); before.revision = event.revision; before.lastAt = at;
    } else if (key) { const run = { ids: [event.id], revision: event.revision, key, from: event.revision, startedAt: at, lastAt: at }; open.set(event.sessionId, run); runs.push(run); }
    else open.delete(event.sessionId);
  }
  // Only a room's newest run can still grow; the others are sent now.
  const newest = new Set(open.values()); const hold = new Set<string>();
  for (const run of runs) {
    if (newest.has(run) && now - run.lastAt < HOLD_MS && now - run.startedAt < HOLD_RUN_MS) { for (const id of run.ids) hold.add(id); continue; }
    for (const id of run.ids.slice(0, -1)) skip.add(id);
    if (run.ids.length > 1) from.set(run.ids.at(-1)!, run.from);
  }
  return { skip, hold, from };
}
