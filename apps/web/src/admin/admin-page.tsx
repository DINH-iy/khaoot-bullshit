import { DidNotLoadPage } from '../ui/did-not-load.js';
import { useEffect } from 'react';
import { FeedbackList } from './feedback-list.js';
import { PeoplePanel } from './people-panel.js';
import { PacksPanel } from './packs-panel.js';
import { JoinLookPanel } from './join-look-panel.js';
import { KlipyKeysPanel } from './klipy-keys-panel.js';
import { LogsPanel } from './logs-panel.js';
import { RolesPanel } from './roles-panel.js';
import { ActionLogPanel, HealthPanel, LiveRoomsPanel, StoragePanel } from './system-panels.js';
import { OwnerNav } from '../owner/owner-nav.js';
import { useHostAccess } from '../owner/use-host-access.js';
import { replaceWithHome } from '../navigation.js';
import './admin.css';

type Section = 'feedback' | 'people' | 'packs' | 'look' | 'gifs' | 'logs' | 'rooms' | 'storage' | 'actions' | 'health' | 'roles';
const TITLES: Record<Section, string> = { feedback: 'Feedback', people: 'People', packs: 'Chips & packs', look: 'Join screen', gifs: 'GIFs (KLIPY)', logs: 'Device logs', rooms: 'Live rooms', storage: 'Storage', actions: 'Action log', health: 'Health', roles: 'Roles' };

/** The owner's admin menu (/?admin, /?admin=people, /?admin=packs, /?admin=logs). Same owner sign-in as the host menu; the owner bar switches sections. */
export function AdminPage() {
  const wanted = new URLSearchParams(location.search).get('admin');
  const section: Section = wanted && wanted in TITLES ? wanted as Section : 'feedback';
  const check = useHostAccess(); const access = check?.role;
  useEffect(() => {
    if (access === 'editor' || access === 'denied') replaceWithHome();
  }, [access]);
  if (access === 'error') return <DidNotLoadPage error="Admin is temporarily unavailable" />;
  if (access !== 'owner') return null;
  return <>
    <OwnerNav current={section === 'feedback' ? 'admin' : section} role="owner" name={check?.name} title={TITLES[section]} />
    <main className="admin-page">
      <header className="admin-head"><div><p className="eyebrow">Admin</p><h1>{TITLES[section]}</h1></div></header>
      {section === 'feedback' ? <FeedbackList /> : section === 'people' ? <PeoplePanel /> : section === 'packs' ? <PacksPanel /> : section === 'logs' ? <LogsPanel />
        : section === 'rooms' ? <LiveRoomsPanel /> : section === 'storage' ? <StoragePanel /> : section === 'actions' ? <ActionLogPanel /> : section === 'health' ? <HealthPanel /> : section === 'roles' ? <RolesPanel /> : section === 'gifs' ? <KlipyKeysPanel /> : <JoinLookPanel />}
    </main>
  </>;
}
