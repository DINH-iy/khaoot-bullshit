import { Component, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Loader } from './ui/loader.js';
import { StatePage } from './ui/state-page.js';
import { Button } from './ui/button.js';
import { CopyButton } from './ui/state-icons.js';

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
    const details = `${this.state.error} · ${this.state.at}`;
    return <StatePage icon="plug" tone="warn" title="This page did not load" text="Your connection may have dropped, or we’re updating. Your games and rooms are safe."
      actions={<><Button label="Try again" size="lg" full onClick={() => location.reload()} /><Button label="Go to the start" kind="secondary" size="lg" full onClick={() => location.assign('/')} /></>}
      detail={<><code>{`${this.state.error.length > 28 ? `${this.state.error.slice(0, 28)}…` : this.state.error} · ${this.state.at}`}</code><CopyButton text={details} label="Copy details" /></>} />;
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
