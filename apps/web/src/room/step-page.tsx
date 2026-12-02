import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '../presentation/icons.js';
import { translate } from '../i18n/texts.js';
import { KEY_SEAT_TEXTS } from '../people/key-seat.text.js';

/**
 * A full-page step on the way into a room (canvas page 07): a bar with Back and its name, the heading and its line,
 * the step's own content, and the actions pinned at the bottom. Wears the site's or the room's look, like the join screen.
 */
export function StepPage({ bar, onBack, title, intro, children, actions, style, className }: {
  bar?: string; onBack?: () => void; title: string; intro: string; children?: ReactNode; actions: ReactNode; style: CSSProperties; className: string;
}) {
  return <main className={`room room-join join-page entry-page ${className}`} style={style}>
    <header className="entry-bar">
      {onBack && <button type="button" className="entry-back" aria-label={translate(KEY_SEAT_TEXTS, 'back')} onClick={onBack}><Icon name="chevron-left" size={22} /></button>}
      {bar && <span className="entry-bar-title">{bar}</span>}
    </header>
    <section className="entry-body" aria-labelledby="entry-heading">
      <div className="entry-head"><h1 id="entry-heading">{title}</h1><p>{intro}</p></div>
      {children}
    </section>
    <div className="entry-actions">{actions}</div>
  </main>;
}
