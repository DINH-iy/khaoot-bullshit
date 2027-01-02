/**
 * Play notices waiting back to back (minigames/shared/notice.ts): when a room's phones have several in a row for the same
 * part of the same round (40 answers on a quiz board in a second), only the last is worked out and sent, with `from`, the
 * first revision of the run. Every change in between changed only that part, so a phone whose view is at any revision of
 * the run, or just before it, gets the same view as a full read by taking the last one. The rest are just marked sent.
 */
export interface OutboxRow { id: string; sessionId: string; audience: string; type: string; revision: number; payload: unknown }

export function playRuns(events: readonly OutboxRow[]): { skip: Set<string>; from: Map<string, number> } {
  const skip = new Set<string>(); const from = new Map<string, number>();
  const last = new Map<string, { id: string; revision: number; key: string; from: number }>();
  for (const event of events) {
    if (event.audience !== 'PLAYER') continue;
    const payload = event.payload as { part?: unknown; stageRunId?: unknown } | null;
    const key = event.type === 'session.play' ? `${String(payload?.part)}:${String(payload?.stageRunId)}` : null;
    const before = last.get(event.sessionId);
    if (key && before && before.key === key && event.revision === before.revision + 1) {
      skip.add(before.id); from.delete(before.id); from.set(event.id, before.from);
      last.set(event.sessionId, { id: event.id, revision: event.revision, key, from: before.from });
    } else if (key) last.set(event.sessionId, { id: event.id, revision: event.revision, key, from: event.revision });
    else last.delete(event.sessionId);
  }
  return { skip, from };
}
