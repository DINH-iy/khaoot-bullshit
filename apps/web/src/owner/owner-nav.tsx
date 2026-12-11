import { useEffect, useRef, useState } from 'react';
import { openFeedback } from '../feedback/open-feedback.js';
import { FEEDBACK_UI } from '../feedback/describe-element.js';
import { openPatchNotes, PatchNotesButton } from '../patch-notes/patch-notes.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts, type Translate } from '../i18n/texts.js';
import { chooseLanguage, LANGUAGES, useLanguage, type Language } from '../i18n/language.js';
import type { HostRole } from './use-host-access.js';
import { lastEditedGame } from './last-game.js';
import { OWNER_TEXTS } from './owner.text.js';
import './owner-nav.css';

export type OwnerSection = 'play' | 'host' | 'games' | 'editor' | 'admin' | 'people' | 'packs' | 'look' | 'gifs' | 'logs' | 'rooms' | 'storage' | 'actions' | 'health' | 'roles';
type T = Translate<keyof typeof OWNER_TEXTS.en>;
type Text = Parameters<T>[0];
type Link = { key: OwnerSection; label: Text; href: string; icon: IconName };
type Tab = Link & { disabled?: boolean; tip: Text };

/** Host and Games for whoever may (Host only with rooms.host), Editor back to the last game edited here, Admin for the owner. */
const tabs = (role: HostRole, permissions: readonly string[]): Tab[] => {
  const last = lastEditedGame(); const hosts = role === 'owner' || permissions.includes('rooms.host');
  return [
    ...(hosts ? [{ key: 'host' as const, label: 'host' as const, href: '/?host=1', icon: 'play' as const, tip: 'hostTip' as const }] : []),
    { key: 'games', label: 'games', href: '/?host=1#my-games', icon: 'layout-grid', tip: 'gamesTip' },
    { key: 'editor', label: 'editor', href: last ? `/?edit=${last}` : '', icon: 'pencil', disabled: !last, tip: last ? 'editorTip' : 'editorNone' },
    ...(role === 'owner' ? [{ key: 'admin' as const, label: 'admin' as const, href: '/?admin', icon: 'settings' as const, tip: 'adminTip' as const }] : []),
  ];
};
// The owner's own pages (until the admin sidebar, step 9.1): in the p. menu.
const OWNER: Link[] = [
  { key: 'admin', label: 'feedbackReports', href: '/?admin', icon: 'flag' },
  { key: 'people', label: 'people', href: '/?admin=people', icon: 'users' },
  { key: 'roles', label: 'roles', href: '/?admin=roles', icon: 'lock' },
  { key: 'packs', label: 'packs', href: '/?admin=packs', icon: 'star' },
  { key: 'look', label: 'joinScreen', href: '/?admin=look', icon: 'info' },
  { key: 'gifs', label: 'gifKeys', href: '/?admin=gifs', icon: 'image' },
  { key: 'logs', label: 'deviceLogs', href: '/?admin=logs', icon: 'zap' },
  { key: 'rooms', label: 'liveRooms', href: '/?admin=rooms', icon: 'tv' },
  { key: 'storage', label: 'storage', href: '/?admin=storage', icon: 'square' },
  { key: 'actions', label: 'actionLog', href: '/?admin=actions', icon: 'clock' },
  { key: 'health', label: 'health', href: '/?admin=health', icon: 'heart' },
];
const ADMIN_PAGES = new Set<OwnerSection>(OWNER.map(link => link.key));

/** A small menu that closes on Escape, a click outside or picking an item. */
function useMenu() {
  const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (box.current?.contains(document.activeElement)) box.current.querySelector('button')?.focus();
      setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', escape); };
  }, [open]);
  return { open, setOpen, box };
}

/** One more thing the p. menu offers on this page (the host page's Minigame Tryout). */
export type OwnerMenuItem = { label: string; icon: IconName; run: () => void; disabled?: boolean };

/**
 * The owner bar (canvas pages 12–14, boards HostNoSel, HostGames): the p. menu, the page's name, Host / Games / Editor /
 * Admin as tabs in the middle, then Join as a player, the language and who is signed in. On a phone the head keeps the
 * p., the page's title, the language and the avatar, and the places move to a floating bar at the bottom.
 */
export function OwnerNav({ current, role, permissions = [], title, items = [], name }: {
  current: OwnerSection; role: HostRole | null; permissions?: readonly string[] | undefined; title?: string; items?: OwnerMenuItem[]; name?: string | undefined;
}) {
  const menu = useMenu(); const languages = useMenu(); const t = useTexts(OWNER_TEXTS); const language = useLanguage();
  if (!role) return null;
  const places = tabs(role, permissions);
  const here = ADMIN_PAGES.has(current) ? 'admin' : current;
  const tab = (link: Tab, phone: boolean) => {
    const content = <><Icon name={link.icon} size={phone ? 18 : 16} /><span>{t(link.label)}</span></>;
    return link.disabled
      ? <span key={link.key} className="owner-tab disabled" aria-disabled="true" title={t(link.tip)}>{content}</span>
      : <a key={link.key} className="owner-tab ui-press" href={link.href} title={t(link.tip)} aria-current={link.key === here ? 'page' : undefined}>{content}</a>;
  };
  // The signed-in person's initial (decision 15); O or E while the name is not known.
  const initial = (name?.trim() ? [...name.trim()][0]! : (role === 'owner' ? t('owner') : t('editor')).slice(0, 1)).toUpperCase();
  return <>
    <header className="owner-bar">
      <div className="owner-start" ref={menu.box}>
        <button type="button" className="owner-p ui-press" aria-haspopup="menu" aria-expanded={menu.open} aria-label={`p. ${t('logoMenu')}`} onClick={() => menu.setOpen(!menu.open)}>
          <span className="owner-p-mark" aria-hidden="true">p.</span><span className={`ui-turn${menu.open ? ' turned' : ''}`}><Icon name="chevron-down" size={14} /></span></button>
        <span className="owner-name">{t('brandName')}</span>
        {title && <span className="owner-title">{title}</span>}
        {menu.open && <div className="owner-menu ui-pop-in start" role="menu" aria-label={t('logoMenu')}>
          {items.map(item => <button key={item.label} type="button" role="menuitem" disabled={item.disabled} onClick={() => { menu.setOpen(false); item.run(); }}><Icon name={item.icon} size={16} />{item.label}</button>)}
          <button type="button" role="menuitem" onClick={() => { menu.setOpen(false); openPatchNotes(); }}><Icon name="sparkles" size={16} />{t('patchNotes')}</button>
          <button type="button" role="menuitem" {...{ [FEEDBACK_UI]: '' }} onClick={() => { menu.setOpen(false); openFeedback(); }}><Icon name="flag" size={16} />{t('feedback')}</button>
          {role === 'owner' && <><p className="owner-menu-head">{t('admin')}</p>
            {OWNER.map(link => <a key={link.key} role="menuitem" href={link.href} aria-current={link.key === current ? 'page' : undefined}><Icon name={link.icon} size={16} />{t(link.label)}</a>)}</>}
        </div>}
      </div>
      <nav className="owner-tabs" aria-label={t('main')}>{places.map(link => tab(link, false))}</nav>
      <div className="owner-end">
        <a className="owner-join ui-press" href="/">{t('joinAsPlayer')}</a>
        <div className="owner-language" ref={languages.box}>
          <button type="button" className="owner-lang ui-press" aria-haspopup="menu" aria-expanded={languages.open} aria-label={`${language.toUpperCase()} · ${t('languageNow', { language: LANGUAGES[language] })}`}
            onClick={() => languages.setOpen(!languages.open)}>{language.toUpperCase()}</button>
          {languages.open && <div className="owner-menu ui-pop-in end" role="menu" aria-label={t('language')}>
            {(Object.entries(LANGUAGES) as [Language, string][]).map(([code, name]) => <button key={code} type="button" role="menuitemradio" lang={code} aria-checked={code === language}
              onClick={() => { languages.setOpen(false); chooseLanguage(code); }}>{name}{code === language && <Icon name="check" size={14} className="owner-menu-check" />}</button>)}
          </div>}
        </div>
        <span className="owner-avatar" role="img" aria-label={name?.trim() ? t('signedInAs', { name: name.trim() }) : t(role === 'owner' ? 'signedInOwner' : 'signedInEditor')} title={name?.trim() || undefined}>{initial}</span>
      </div>
    </header>
    <PatchNotesButton trigger={false} className="owner-news" />
    <nav className="owner-dock" aria-label={t('main')} style={{ gridTemplateColumns: `repeat(${places.length}, minmax(0, 1fr))` }}>{places.map(link => tab(link, true))}</nav>
  </>;
}
