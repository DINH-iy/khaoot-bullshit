/**
 * Room reloads (a screen's snapshot) built a few at a time (owner, 1 Jan 2027: a queue instead of hogging). Each one holds
 * database connections for its whole read, so forty phones reloading at once used to take every connection and the
 * host's commands waited behind them. The rest wait here, holding nothing; the host's and the shared screen's go first,
 * as everyone watches those. Each socket already asks for one reload at a time (network.ts, `syncing`), so a phone that
 * asks again while waiting gets one fresh copy, not several.
 */

/** Reloads built at the same moment: with the pool's 12 connections (config.ts) this leaves room for commands. */
export const SYNCS_AT_ONCE = 3;

export function createSyncLimit(atOnce = SYNCS_AT_ONCE) {
  let running = 0; const screens: (() => void)[] = []; const phones: (() => void)[] = [];
  const next = () => {
    running--;
    const start = screens.shift() ?? phones.shift();
    if (start) { running++; start(); }
  };
  return {
    /** Builds one reload when there is room; `screen`: the host's or the shared screen's, before the phones'. */
    async run<T>(screen: boolean, job: () => Promise<T>): Promise<T> {
      if (running >= atOnce) await new Promise<void>(resolve => (screen ? screens : phones).push(resolve));
      else running++;
      try { return await job(); } finally { next(); }
    },
    /** Reloads waiting now (diagnostics, tests). */
    waiting: () => screens.length + phones.length,
  };
}
