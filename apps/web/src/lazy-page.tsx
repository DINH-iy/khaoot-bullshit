import { DidNotLoadPage } from './ui/did-not-load.js';
import { Component, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Loader } from './ui/loader.js';

// Parts of the app that load when opened (editor, admin, arcade, test bench). The page never reloads by itself:
// a failed download (a network blip on a phone) is tried again a few times, and only if it keeps failing does the
// page say so, with a Reload button for the person to press, instead of going blank.
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>) {
  return lazy(async () => {
    for (const pause of [500, 1500, 3000]) { try { return { default: await load() }; } catch { await wait(pause); } }
    return { default: await load() };
  });
}

class LoadProblem extends Component<{ children: ReactNode }, { failed: boolean; error: string; at: string }> {
  override state = { failed: false, error: '', at: '' };
  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error: error instanceof Error ? error.message.slice(0, 120) : 'Unknown error', at: new Date().toLocaleTimeString() };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    // Canvas board StFailed: what happened, Try again (reload) or Go to the start, and the details to copy for a report.
    return <DidNotLoadPage error={this.state.error} />;
  }
}

/** While a part downloads: the shared loader (nothing for the first moment, so a quick load shows no loader at all). */
function PageLoader({ what }: { what: string }) {
  return <Loader full label={`Opening the ${what}…`} />;
}

/** A part loaded on demand, with a loader while it loads and a way out if it cannot. */
export function OnDemand({ what, children }: { what: string; children: ReactNode }) {
  return <LoadProblem><Suspense fallback={<PageLoader what={what} />}>{children}</Suspense></LoadProblem>;
}

/** Downloads parts ahead, once the page is idle, so opening them later needs no loader (only the parts asked for). */
export function prefetchLater(...loads: (() => Promise<unknown>)[]) {
  const run = () => { for (const load of loads) void load().catch(() => {}); };
  const idle = (window as { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(run, { timeout: 4000 }); else setTimeout(run, 1500);
}
