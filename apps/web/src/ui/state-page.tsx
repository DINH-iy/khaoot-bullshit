import type { ReactNode } from 'react';
import { Icon, type IconName } from '../presentation/icons.js';
import './state-page.css';

/**
 * A whole-screen state (canvas page 11: did not load, not found, room closed…): an icon in a tinted tile, what happened,
 * what to do, and a quiet detail line. App colours (the tokens), light or dark with the device.
 */
export function StatePage({ icon, tone = 'accent', title, text, actions, detail }: {
  icon: IconName; tone?: 'accent' | 'warn' | 'neutral' | 'danger'; title: string; text: string; actions?: ReactNode; detail?: ReactNode;
}) {
  return <main className="state-page ui-scheme">
    <span className={`state-page-icon ${tone}`} aria-hidden="true"><Icon name={icon} size={32} /></span>
    <h1>{title}</h1>
    <p>{text}</p>
    {actions && <div className="state-page-actions">{actions}</div>}
    {detail && <p className="state-page-detail">{detail}</p>}
  </main>;
}
