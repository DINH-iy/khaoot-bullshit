/**
 * How far this device is with the map's files (page 56, Getting ready): the map library, its worker and our country
 * shapes. One place every screen reads; it only watches the download, nothing waits for it.
 *
 * `none`: nothing asked for them (a game without a map). `simple`: this device plays on the simpler map, because the
 * detailed one did not come (`retry`) or because it cannot draw it (an old phone, no WebGL).
 */
export type MapFiles = { phase: 'none' } | { phase: 'loading'; share: number | null; since: number } | { phase: 'ready' } | { phase: 'simple'; retry: boolean };
export type MapFile = 'library' | 'worker' | 'shapes';

/** The files' sizes unpacked, about: what is really in is counted against these (a test compares them with the files). */
export const MAP_FILE_BYTES: Record<MapFile, number> = { library: 1_040_000, worker: 507_000, shapes: 502_000 };
/** The waits before the second and the third try; after that the simpler map is what this device has. */
export const RETRY_WAITS = [1000, 3000] as const;
/** A download that brings nothing for this long is tried again (a connection that fell away without an error). */
const STALL_MS = 15_000;

export function createMapFiles(now: () => number = Date.now) {
  let state: MapFiles = { phase: 'none' }; let needed: readonly MapFile[] = [];
  const loaded = new Map<MapFile, number>(); const listeners = new Set<() => void>();
  const set = (next: MapFiles) => { state = next; for (const listener of listeners) listener(); };
  return {
    get: (): MapFiles => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** The download starts (or starts again: what is in stays in, so the ring goes on where it was). */
    begin(files: readonly MapFile[]) { needed = files; set({ phase: 'loading', share: state.phase === 'loading' ? state.share : null, since: now() }); },
    /** So many bytes of a file are in. Never goes back: a second try counts again only past where the first one was. */
    count(file: MapFile, bytes: number) {
      if (state.phase !== 'loading') return;
      loaded.set(file, Math.max(loaded.get(file) ?? 0, Math.min(bytes, MAP_FILE_BYTES[file])));
      const total = needed.reduce((sum, name) => sum + MAP_FILE_BYTES[name], 0);
      // Full only when it is ready: the files still have to be read after the last byte.
      const share = Math.min(.98, needed.reduce((sum, name) => sum + (loaded.get(name) ?? 0), 0) / total);
      if (share > (state.share ?? 0)) set({ ...state, share });
    },
    ready() { if (state.phase === 'loading') set({ phase: 'ready' }); },
    simple(retry: boolean) { if (state.phase === 'loading') set({ phase: 'simple', retry }); },
  };
}
export const mapFiles = createMapFiles();

/** Back online (at once when the browser never says it is offline). */
const online = () => new Promise<void>(done => { if (navigator.onLine !== false) done(); else window.addEventListener('online', () => done(), { once: true }); });
const wait = (ms: number) => new Promise<void>(done => { setTimeout(done, ms); });

/** Runs a download up to three times, waiting for the connection first. */
export async function withRetries<T>(run: () => Promise<T>, pause: (ms: number) => Promise<void> = wait, connected: () => Promise<void> = online): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    await connected();
    try { return await run(); } catch (error) { if (attempt >= RETRY_WAITS.length) throw error; await pause(RETRY_WAITS[attempt]!); }
  }
}

/** Fetches one of our own files, counting its bytes as they come in. */
export async function countedFetch(url: string, file: MapFile): Promise<Response> {
  const stop = new AbortController(); let stall = setTimeout(() => stop.abort(), STALL_MS);
  const alive = () => { clearTimeout(stall); stall = setTimeout(() => stop.abort(), STALL_MS); };
  try {
    const response = await fetch(url, { signal: stop.signal });
    if (!response.ok) throw new Error(`${file} ${response.status}`);
    if (!response.body) return response;
    const reader = response.body.getReader(); const parts: Uint8Array<ArrayBuffer>[] = []; let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      alive(); parts.push(value); bytes += value.byteLength; mapFiles.count(file, bytes);
    }
    return new Response(new Blob(parts), { headers: { 'content-type': response.headers.get('content-type') ?? '' } });
  } finally { clearTimeout(stall); }
}

/** How long a round's first map may wait for files that only just started to come in (a page opened during the round). */
const ROUND_WAIT_MS = 3000;
let decided: { round: string; kind: 'gl' | 'simple' } | null = null;
/**
 * Which map a round plays on: decided once, when its first map shows, so it never changes halfway (page 56). The
 * detailed one when its files are in; the simpler one when they are not. `wait`: ask again after so many ms.
 */
export function mapForRound(round: string, files: MapFiles = mapFiles.get(), now = Date.now()): { kind: 'gl' | 'simple' } | { wait: number } {
  if (decided?.round === round) return { kind: decided.kind };
  const left = files.phase === 'loading' ? files.since + ROUND_WAIT_MS - now : 0;
  if (files.phase === 'none' || left > 0) return { wait: files.phase === 'none' ? 50 : left };
  decided = { round, kind: files.phase === 'ready' ? 'gl' : 'simple' };
  return { kind: decided.kind };
}
