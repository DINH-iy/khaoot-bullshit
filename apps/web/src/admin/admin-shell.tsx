import { createContext, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AdminCountsSchema, type AdminCounts } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { navigate } from '../navigation.js';
import { Icon } from '../presentation/icons.js';
import { CommandMenu, type MenuCommand } from '../ui/command-menu.js';
import { openFeedback } from '../feedback/open-feedback.js';
import { openPatchNotes, PatchNotesButton } from '../patch-notes/patch-notes.js';
import { useTexts, type Translate, type TextKeyOf } from '../i18n/texts.js';
import { ADMIN_GROUPS, adminHref, type AdminGroup, type AdminSection } from './admin-sections.js';
import './admin-shell.css';

type T = Translate<TextKeyOf<'owner'>>;
const LABELS = {
  people: 'people', roles: 'roles', feedback: 'feedback', packs: 'packs', minigames: 'minigames', look: 'joinScreen', gifs: 'gifKeys', maps: 'mapKeys',
  rooms: 'liveRooms', health: 'health', logs: 'deviceLogs', storage: 'storage', actions: 'actionLog',
} as const satisfies Record<AdminSection, TextKeyOf<'owner'>>;
const GROUPS = { people: 'people', content: 'adminContent', system: 'adminSystem' } as const satisfies Record<AdminGroup, TextKeyOf<'owner'>>;
export const sectionLabel = (t: T, section: AdminSection) => t(LABELS[section]);
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** The sidebar's counts; refreshed on every page change, every 30 seconds and when a page changes something. Null until known. */
function useCounts(section: AdminSection) {
  const [counts, setCounts] = useState<AdminCounts | null>(null); const [asked, setAsked] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () => roomApi<unknown>('/api/host/admin/counts').then(raw => { if (live) setCounts(AdminCountsSchema.parse(raw)); }).catch(() => {});
    void load(); const timer = setInterval(() => void load(), 30_000);
    return () => { live = false; clearInterval(timer); };
  }, [section, asked]);
  return { counts, refresh: () => setAsked(count => count + 1) };
}

/**
 * What a page puts in the header (boards Adm_person, Adm_groups…): another title (a person's name), a way back
 * (“‹ All people /”), or a different badge (null: none). Tabs and buttons go in through <AdminHeaderTabs> / <AdminHeaderActions>.
 */
export interface AdminHead { title?: string; back?: { label: string; href: string }; badge?: string | null }
const HeadContext = createContext<{ setHead: (head: AdminHead) => void; tabs: HTMLElement | null; actions: HTMLElement | null; refreshCounts: () => void } | null>(null);
/** Sets the header while the page is shown (strings only, so it changes only when they do). */
export function useAdminHead(head: AdminHead) {
  const context = useContext(HeadContext); const key = JSON.stringify(head);
  useEffect(() => { context?.setHead(JSON.parse(key) as AdminHead); return () => context?.setHead({}); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** Asks the sidebar for fresh counts, after a change on the page (a person added, feedback marked done…). */
export const useRefreshCounts = () => useContext(HeadContext)?.refreshCounts ?? (() => {});
export function AdminHeaderTabs({ children }: { children: ReactNode }) { const slot = useContext(HeadContext)?.tabs; return slot ? createPortal(children, slot) : null; }
export function AdminHeaderActions({ children }: { children: ReactNode }) { const slot = useContext(HeadContext)?.actions; return slot ? createPortal(children, slot) : null; }

/** What a sidebar row shows after its name: only counts that tell the owner something (boards Adm_people, Adm_rooms). */
function badge(t: T, section: AdminSection, counts: AdminCounts | null): { text: string; tone: 'muted' | 'warn' | 'ok' } | null {
  if (!counts) return null;
  if (section === 'people') return { text: String(counts.people), tone: 'muted' };
  if (section === 'roles') return { text: String(counts.roles), tone: 'muted' };
  if (section === 'feedback' && counts.openFeedback) return { text: t('adminOpenCount', { count: counts.openFeedback }), tone: 'warn' };
  if (section === 'rooms' && counts.liveRooms) return { text: String(counts.liveRooms), tone: 'ok' };
  if (section === 'health' && counts.healthWarnings) return { text: String(counts.healthWarnings), tone: 'warn' };
  return null;
}
/** The grey badge after the page title (boards: “42”, “5 open”, “3 live”). */
function titleBadge(t: T, section: AdminSection, counts: AdminCounts | null) {
  if (!counts) return null;
  if (section === 'people') return String(counts.people);
  if (section === 'feedback' && counts.openFeedback) return t('adminOpenCount', { count: counts.openFeedback });
  if (section === 'rooms') return t('adminLiveCount', { count: counts.liveRooms });
  return null;
}

/** A same-page link: a plain click moves without reloading; Ctrl/⌘-click and middle-click still open a new tab. */
const goTo = (href: string, done?: () => void) => (event: MouseEvent<HTMLAnchorElement>) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault(); done?.(); navigate(href);
};

/**
 * The admin frame (step 9.1; boards Adm_people … Adm_actions, Adm_roomsDark): a 232 px sidebar grouped People / Content /
 * System with the counts that need the owner, Games and Host menu at its foot, and a 56 px header with the page's
 * title. The top row (and Ctrl/⌘ K) opens the quick jump. On a phone the sidebar is a sheet behind the menu button.
 */
export function AdminShell({ section, children }: { section: AdminSection; children: ReactNode }) {
  const t = useTexts('owner'); const { counts, refresh: refreshCounts } = useCounts(section);
  const [head, setHead] = useState<AdminHead>({}); const [tabs, setTabs] = useState<HTMLElement | null>(null); const [actions, setActions] = useState<HTMLElement | null>(null);
  const [jumping, setJumping] = useState(false); const [sheet, setSheet] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null); const side = useRef<HTMLElement>(null);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') { event.preventDefault(); setSheet(false); setJumping(open => !open); }
    };
    document.addEventListener('keydown', keys); return () => document.removeEventListener('keydown', keys);
  }, []);
  // The phone sheet: focus moves in on open and back to the menu button on close; Esc closes it.
  useEffect(() => {
    if (!sheet) return;
    side.current?.querySelector<HTMLElement>('[aria-current=page]')?.focus();
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); setSheet(false); menuButton.current?.focus(); } };
    document.addEventListener('keydown', escape); return () => document.removeEventListener('keydown', escape);
  }, [sheet]);
  useEffect(() => { document.title = `${head.title ?? sectionLabel(t, section)} · ${t('admin')}`; }, [section, t, head.title]);

  const close = () => setSheet(false);
  const commands: MenuCommand<AdminGroup | 'goTo'>[] = [
    ...ADMIN_GROUPS.flatMap(group => group.items.map(item => {
      const hint = badge(t, item.key, counts)?.text;
      return { key: item.key, group: group.key, icon: item.icon, label: sectionLabel(t, item.key), always: true, ...(hint ? { hint } : {}), run: () => navigate(adminHref(item.key)) };
    })),
    { key: 'games', group: 'goTo', icon: 'gamepad-2', label: t('games'), always: true, run: () => { location.href = '/?host=1#my-games'; } },
    { key: 'host', group: 'goTo', icon: 'arrow-up-right', label: t('adminHostMenu'), always: true, run: () => { location.href = '/?host=1'; } },
    { key: 'join', group: 'goTo', icon: 'log-in', label: t('joinAsPlayer'), run: () => { location.href = '/'; } },
    { key: 'news', group: 'goTo', icon: 'sparkles', label: t('patchNotes'), run: openPatchNotes },
    { key: 'feedback-send', group: 'goTo', icon: 'flag', label: t('adminSendFeedback'), run: openFeedback },
  ];
  const groups = [...ADMIN_GROUPS.map(group => ({ key: group.key, label: t(GROUPS[group.key]) })), { key: 'goTo' as const, label: t('goTo') }];

  return <div className="admin-shell">
    {sheet && <div className="admin-scrim" onPointerDown={close} />}
    <aside ref={side} id="admin-side" className={`admin-side${sheet ? ' open' : ''}`} aria-label={t('admin')} {...(sheet ? { role: 'dialog', 'aria-modal': true } : {})}>
      <button type="button" className="admin-brand ui-press" onClick={() => { close(); setJumping(true); }} aria-keyshortcuts={MAC ? 'Meta+K' : 'Control+K'} title={t('adminQuickJump')}>
        <span className="admin-p" aria-hidden="true">p.</span><span className="admin-brand-name">{t('admin')}</span><kbd>{MAC ? '⌘K' : 'Ctrl+K'}</kbd>
      </button>
      {ADMIN_GROUPS.map(group => <nav key={group.key} className="admin-group" aria-label={t(GROUPS[group.key])}>
        <span className="admin-group-label" aria-hidden="true">{t(GROUPS[group.key])}</span>
        {group.items.map(item => {
          const count = badge(t, item.key, counts);
          return <a key={item.key} href={adminHref(item.key)} className="admin-nav ui-press" aria-current={item.key === section ? 'page' : undefined} onClick={goTo(adminHref(item.key), close)}>
            <Icon name={item.icon} size={14} /><span className="admin-nav-label">{sectionLabel(t, item.key)}</span>
            {count && <span key={count.text} className={`admin-count ${count.tone}${count.tone === 'warn' ? ' ui-nudge' : ''}`}>{count.text}</span>}
          </a>;
        })}
      </nav>)}
      <span className="admin-side-gap" />
      <a className="admin-nav ui-press" href="/?host=1#my-games"><Icon name="gamepad-2" size={14} /><span className="admin-nav-label">{t('games')}</span></a>
      <a className="admin-nav ui-press" href="/?host=1"><Icon name="arrow-up-right" size={14} /><span className="admin-nav-label">{t('adminHostMenu')}</span></a>
    </aside>
    <div className="admin-main">
      <header className="admin-top">
        <button ref={menuButton} type="button" className="admin-menu-button ui-press" aria-label={t('adminOpenMenu')} aria-expanded={sheet} aria-controls="admin-side" onClick={() => setSheet(!sheet)}>
          <Icon name={sheet ? 'x' : 'menu'} size={20} /></button>
        <span className="admin-top-p" aria-hidden="true">p.</span>
        {head.back && <><a className="admin-back ui-press" href={head.back.href} onClick={goTo(head.back.href)}><Icon name="chevron-left" size={14} />{head.back.label}</a><span className="admin-crumb-gap" aria-hidden="true">/</span></>}
        <h1 className="admin-title">{head.title ?? sectionLabel(t, section)}</h1>
        {(head.badge !== undefined ? head.badge : titleBadge(t, section, counts)) && <span className="admin-badge">{head.badge !== undefined ? head.badge : titleBadge(t, section, counts)}</span>}
        <div ref={setTabs} className="admin-top-tabs" />
        <span className="admin-top-gap" />
        <div ref={setActions} className="admin-top-actions" />
      </header>
      <main className="admin-page"><HeadContext.Provider value={{ setHead, tabs, actions, refreshCounts }}>{children}</HeadContext.Provider></main>
    </div>
    {jumping && <CommandMenu commands={commands} groups={groups} label={t('adminQuickJump')} searchLabel={t('adminQuickJumpSearch')} placeholder={t('adminQuickJumpPlaceholder')} onClose={() => setJumping(false)} />}
    <PatchNotesButton trigger={false} />
  </div>;
}
