import type { CSSProperties } from 'react';
import { Icon, type IconName } from '../presentation/icons.js';
import './components.css';

export type RowTrail = 'chevron' | 'check' | 'more' | 'none';

/**
 * A row in a list: an icon in a tinted square (or an emoji `glyph` when the row is about content, such as a game
 * or an award), a title and a one-line sub, then a chevron, check, ••• or badge. Text never wraps; it truncates.
 * `tint` overrides the square's colours.
 */
export function ListRow({ title, sub, icon, glyph, tint, trail = 'chevron', badge, badgeTone = 'muted', selected = false, disabled = false, surface = 'desktop', onClick }: {
  title: string; sub?: string; icon?: IconName; glyph?: string; tint?: { background: string; color: string }; trail?: RowTrail;
  badge?: string; badgeTone?: 'muted' | 'accent' | 'ok' | 'warn'; selected?: boolean; disabled?: boolean; surface?: 'desktop' | 'phone'; onClick?: () => void;
}) {
  const square: CSSProperties | undefined = tint ? { background: tint.background, color: tint.color } : undefined;
  return <button type="button" className={`ui-row ui-press${selected ? ' selected' : ''}${surface === 'phone' ? ' phone' : ''}`} disabled={disabled}
    aria-pressed={trail === 'check' ? selected : undefined} onClick={onClick}>
    {(icon || glyph) && <span className="ui-row-icon" style={square} aria-hidden="true">{glyph ?? (icon && <Icon name={icon} size={surface === 'phone' ? 18 : 16} />)}</span>}
    <span className="ui-row-text">
      <span className="ui-row-title ui-ell">{title}</span>
      {sub && <span className="ui-row-sub ui-ell">{sub}</span>}
    </span>
    {badge && <span className={`ui-badge ${badgeTone}`}>{badge}</span>}
    {trail === 'chevron' && <Icon name="chevron-right" size={16} className="ui-row-trail" />}
    {trail === 'more' && <Icon name="ellipsis" size={16} className="ui-row-trail" />}
    {trail === 'check' && <span className="ui-check" aria-hidden="true">{selected && <Icon name="check" size={12} />}</span>}
  </button>;
}
