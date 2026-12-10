import { StatePage } from './state-page.js';
import { Button } from './button.js';
import { CopyButton } from './state-icons.js';

/** An address that leads nowhere (board StNotFound): say so, and the way to the start. App colours, light or dark. */
export function NotFoundPage() {
  const details = `404 · ${location.pathname} · ${new Date().toLocaleTimeString()}`;
  return <StatePage icon="link" title="Nothing here" text="This link doesn’t lead anywhere. It may be old or mistyped."
    actions={<Button label="Go to the start" size="lg" full onClick={() => location.assign('/')} />}
    detail={<><code>404</code><CopyButton text={details} label="Copy details" /></>} />;
}
