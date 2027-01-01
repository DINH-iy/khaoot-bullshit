/**
 * What every screen of a room reads alike, read once per revision: when 40 phones read the room within moments (after
 * every Next, Close, Reveal…), the round, its answers, the scores and the teams were queried 40 times over. On a
 * Raspberry Pi that kept its one busy core full for seconds, and answers waited behind it (load test, 1 Jan 2027).
 *
 * Keyed by the room and its revision, so a command (which always raises the revision) is never answered from before it.
 * Kept SHARE_MS at most, and forgotten for the room at once when something changes without a new revision that the
 * screens are told of (forgetRoom: somebody connects or goes). Only what does not depend on who is reading goes in; each
 * phone's own part (its seat, its own answer) is read for it. Values are frozen: a reader cannot change them for the others.
 */
export const SHARE_MS = 500;
const MAX_ENTRIES = 4000;
const entries = new Map<string, { at: number; value: Promise<unknown> }>();

export function shared<T>(sessionId: string, revision: number, name: string, load: () => Promise<T>): Promise<T> {
  const key = `${sessionId}:${revision}:${name}`; const now = Date.now(); const hit = entries.get(key);
  if (hit && now - hit.at < SHARE_MS) return hit.value as Promise<T>;
  const value = load().then(deepFreeze);
  entries.set(key, { at: now, value });
  // A failed read is not kept: the next reader tries again.
  value.catch(() => { if (entries.get(key)?.value === value) entries.delete(key); });
  if (entries.size > MAX_ENTRIES) for (const [old, entry] of entries) if (now - entry.at >= SHARE_MS || entries.size > MAX_ENTRIES / 2) entries.delete(old);
  return value;
}

export function forgetRoom(sessionId: string) {
  const prefix = `${sessionId}:`;
  for (const key of entries.keys()) if (key.startsWith(prefix)) entries.delete(key);
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !(value instanceof Date) && !Object.isFrozen(value)) {
    Object.freeze(value); for (const part of Object.values(value)) deepFreeze(part);
  }
  return value;
}

/**
 * Each connected room's latest revision that its screens were told of (rooms/network.ts publishes it). A picture's
 * download (assets/picture-reads.ts) keys its shared reads on it instead of reading the revision for every picture:
 * a vote on 40 photos made 320 downloads, a quarter of that moment's database trips. A room not known here (not
 * connected, or after a restart) is read from the database. Told of just after each commit, so a download can be
 * answered from the revision before for at most SHARE_MS.
 */
const announced = new Map<string, number>();
export function announce(sessionId: string, revision: number) { if (revision > (announced.get(sessionId) ?? -1)) announced.set(sessionId, revision); }
export const announcedRevision = (sessionId: string): number | undefined => announced.get(sessionId);
/** Keeps only the rooms that are still connected. */
export function keepAnnounced(sessionIds: readonly string[]) { const keep = new Set(sessionIds); for (const key of announced.keys()) if (!keep.has(key)) announced.delete(key); }
