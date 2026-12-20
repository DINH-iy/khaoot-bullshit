import { DidNotLoadPage } from '../ui/did-not-load.js';
import { useEffect, type ComponentType } from 'react';
import { FeedbackList } from './feedback-list.js';
import { PeoplePanel } from './people/people-panel.js';
import { PacksPanel } from './packs-panel.js';
import { JoinLookPanel } from './join-look-panel.js';
import { KlipyKeysPanel } from './klipy-keys-panel.js';
import { LogsPanel } from './logs-panel.js';
import { RolesPanel } from './people/roles.js';
import { ActionLogPanel, HealthPanel, LiveRoomsPanel, StoragePanel } from './system-panels.js';
import { AdminShell } from './admin-shell.js';
import { adminSection, DEFAULT_SECTION, type AdminSection } from './admin-sections.js';
import { useHostAccess } from '../owner/use-host-access.js';
import { replaceWithHome } from '../navigation.js';
import './admin.css';

const PANELS: Record<AdminSection, ComponentType> = {
  people: PeoplePanel, roles: RolesPanel, feedback: FeedbackList, packs: PacksPanel, look: JoinLookPanel, gifs: KlipyKeysPanel,
  rooms: LiveRoomsPanel, health: HealthPanel, logs: LogsPanel, storage: StoragePanel, actions: ActionLogPanel,
};

/** The owner's admin pages (/?admin, /?admin=people, …), in the admin sidebar (admin-shell.tsx). Same owner sign-in as the host menu. */
export function AdminPage() {
  const section = adminSection(location.search) ?? DEFAULT_SECTION;
  const check = useHostAccess(); const access = check?.role;
  useEffect(() => {
    if (access === 'editor' || access === 'denied') replaceWithHome();
  }, [access]);
  if (access === 'error') return <DidNotLoadPage error="Admin is temporarily unavailable" />;
  if (access !== 'owner') return null;
  const Panel = PANELS[section];
  return <AdminShell section={section}><Panel key={section} /></AdminShell>;
}
