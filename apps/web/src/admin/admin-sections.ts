import type { IconName } from '../presentation/icons.js';

/** The admin pages, in the sidebar's order (boards Adm_people, Adm_rooms…): the address is /?admin=<key>. */
export const ADMIN_GROUPS = [
  { key: 'people', items: [{ key: 'people', icon: 'users' }, { key: 'roles', icon: 'shield' }] },
  { key: 'content', items: [{ key: 'feedback', icon: 'message-circle' }, { key: 'packs', icon: 'gift' }, { key: 'minigames', icon: 'gamepad-2' }, { key: 'look', icon: 'smartphone' }, { key: 'gifs', icon: 'image' }, { key: 'maps', icon: 'map' }] },
  { key: 'system', items: [{ key: 'rooms', icon: 'radio' }, { key: 'health', icon: 'stethoscope' }, { key: 'logs', icon: 'file-text' }, { key: 'storage', icon: 'hard-drive' }, { key: 'actions', icon: 'history' }] },
] as const satisfies readonly { key: string; items: readonly { key: string; icon: IconName }[] }[];

export type AdminGroup = typeof ADMIN_GROUPS[number]['key'];
export type AdminSection = typeof ADMIN_GROUPS[number]['items'][number]['key'];
export const ADMIN_SECTIONS: readonly AdminSection[] = ADMIN_GROUPS.flatMap(group => group.items.map(item => item.key));
/** /?admin on its own opens Feedback, as before the sidebar. */
export const DEFAULT_SECTION: AdminSection = 'feedback';
export const adminHref = (section: AdminSection) => section === DEFAULT_SECTION ? '/?admin' : `/?admin=${section}`;
export function adminSection(search: string): AdminSection | null {
  const wanted = new URLSearchParams(search).get('admin');
  if (wanted === null) return null;
  return wanted === '' ? DEFAULT_SECTION : (ADMIN_SECTIONS as readonly string[]).includes(wanted) ? wanted as AdminSection : null;
}
