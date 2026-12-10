import { StatePage } from './state-page.js';
import { Button } from './button.js';
import { CopyButton } from './state-icons.js';

/**
 * A page that could not load (boards StFailed, StFailedDesktop): what happened, Try again (reload) or a way out, and
 * the error with the time to copy for a report. `leave`: the second button (default *Go to the start*).
 */
export function DidNotLoadPage({ error, leave = 'Go to the start' }: { error: string; leave?: string }) {
  const at = new Date().toLocaleTimeString(); const details = `${error} · ${at}`;
  return <StatePage icon="plug" tone="warn" title="This page did not load" text="Your connection may have dropped, or we’re updating. Your games and rooms are safe."
    actions={<><Button label="Try again" size="lg" full onClick={() => location.reload()} /><Button label={leave} kind="secondary" size="lg" full onClick={() => location.assign('/')} /></>}
    detail={<><code role="alert">{`${error.length > 28 ? `${error.slice(0, 28)}…` : error} · ${at}`}</code><CopyButton text={details} label="Copy details" /></>} />;
}
