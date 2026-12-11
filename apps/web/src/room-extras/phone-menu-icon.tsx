import { PHONE_MENU_DEFAULTS, type PHONE_MENU_GLYPHS, type PhoneMenuAction, type PhoneMenuIcons } from '@party/contracts';
import { Icon, type IconName } from '../presentation/icons.js';

type Glyph = (typeof PHONE_MENU_GLYPHS)[number] | 'muted';
// The glyph names are saved in games (presentation.phoneMenuIcons) and stay as they are; each is drawn with its Lucide icon.
const GLYPH_ICON: Record<Glyph, IconName> = {
  scoreboard: 'trophy', teams: 'users', chat: 'message-square-text', smile: 'smile', pause: 'circle-pause',
  minigame: 'gamepad-2', duel: 'swords', sound: 'volume-2', muted: 'volume-x', gear: 'settings',
  cake: 'cake', exit: 'log-out', globe: 'globe',
  reels: 'cherry', cards: 'spade', wheel: 'ferris-wheel', coin: 'coins', gift: 'gift', bars: 'chart-column',
  phone: 'smartphone', star: 'star', sparkles: 'sparkles', flag: 'flag', heart: 'heart', cigarette: 'cigarette',
};

export function PhoneMenuIcon({ action, icons, muted = false, breakMark }: {
  action: PhoneMenuAction; icons?: PhoneMenuIcons | undefined; muted?: boolean; breakMark?: string | undefined;
}) {
  const override = icons?.[action];
  const name: Glyph = override ?? (action === 'sound' && muted ? 'muted' : PHONE_MENU_DEFAULTS[action]);
  return <span className="phone-menu-icon" aria-hidden="true" data-menu-icon={name}>
    {action === 'break' && breakMark && !override ? breakMark : <Icon name={GLYPH_ICON[name]} size={22} />}
  </span>;
}
