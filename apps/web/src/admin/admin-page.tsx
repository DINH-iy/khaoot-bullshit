import { DidNotLoadPage } from '../ui/did-not-load.js';
import { useEffect, type ComponentType } from 'react';
import { FeedbackPage } from './feedback/feedback-page.js';
import { PeoplePanel } from './people/people-panel.js';
import { PacksPage } from './packs/packs-page.js';
import { JoinPage } from './join/join-page.js';
import { CoversPage } from './covers/covers-page.js';
import { KlipyKeysPanel } from './klipy-keys-panel.js';
import { MapillaryKeyPanel } from './mapillary-key-panel.js';
import { RolesPanel } from './people/roles.js';
import { RoomsPage } from './system/rooms-page.js';
import { HealthPage } from './system/health-page.js';
import { LogsPage } from './system/logs-page.js';
import { StoragePage } from './system/storage-page.js';
import { ActionsPage } from './system/actions-page.js';
import { AdminShell } from './admin-shell.js';
import { adminSection, DEFAULT_SECTION, type AdminSection } from './admin-sections.js';
import { useHostAccess } from '../owner/use-host-access.js';
import { replaceWithHome } from '../navigation.js';
import './admin.css';

const PANELS: Record<AdminSection, ComponentType> = {
  people: PeoplePanel, roles: RolesPanel, feedback: FeedbackPage, packs: PacksPage, minigames: CoversPage, look: JoinPage, gifs: KlipyKeysPanel, maps: MapillaryKeyPanel,
  rooms: RoomsPage, health: HealthPage, logs: LogsPage, storage: StoragePage, actions: ActionsPage,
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
