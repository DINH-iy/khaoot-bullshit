import { useEffect, useState } from 'react';
import { PeopleSummarySchema, type PeopleSummary, type PersonKeyView } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { navigate, onNavigate } from '../../navigation.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { AdminHeaderActions, AdminHeaderTabs, useAdminHead, useRefreshCounts } from '../admin-shell.js';
import { AdminSeg } from '../admin-ui.js';
import { AddPersonDialog, KeyDialog } from './person-dialogs.js';
import { PeopleList } from './people-list.js';
import { PersonView } from './person-view.js';
import { GroupsPanel } from './groups.js';
import { Leaderboard } from './leaderboard.js';
import { useRoles } from './roles.js';
import { usePeopleList } from './use-people-list.js';
import './people.css';

type Tab = 'people' | 'groups' | 'leaderboard';
/** Where People is: the list (?admin=people), Groups or Leaderboard (&tab=…), or one person (&person=…); each in the browser's history. */
const read = () => { const query = new URLSearchParams(location.search); const tab = query.get('tab'); return { person: query.get('person'), tab: (tab === 'leaderboard' || tab === 'groups' ? tab : 'people') as Tab }; };
const tabHref = (tab: Tab) => tab === 'people' ? '/?admin=people' : `/?admin=people&tab=${tab}`;
const personHref = (id: string) => `/?admin=people&person=${id}`;

/** Admin → People (boards Adm_people … Adm_newKey): everyone, Groups and the Leaderboard as tabs in the header, and each person's page. */
export function PeoplePanel() {
  const t = useTexts('admin-people'); const refreshCounts = useRefreshCounts();
  const [place, setPlace] = useState(read);
  useEffect(() => onNavigate(() => setPlace(read())), []);
  const { roles } = useRoles();
  const [role, setRole] = useState('all'); const list = usePeopleList(role);
  const [summary, setSummary] = useState<PeopleSummary>(); const [changes, setChanges] = useState(0);
  useEffect(() => { void roomApi<unknown>('/api/host/people/summary').then(data => setSummary(PeopleSummarySchema.parse(data))).catch(() => undefined); }, [changes]);
  const [adding, setAdding] = useState(false); const [shown, setShown] = useState<PersonKeyView>();
  const open = (id: string, event?: React.MouseEvent) => {
    if (event && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    event?.preventDefault(); navigate(personHref(id)); window.scrollTo(0, 0);
  };
  const changed = () => { list.reload(); setChanges(count => count + 1); refreshCounts(); };
  useAdminHead(place.tab === 'people' ? {} : { badge: null });

  if (place.person) return <PersonView key={place.person} id={place.person} roles={roles} listHref="/?admin=people" onOpen={id => open(id)}
    onRemoved={() => { changed(); navigate('/?admin=people'); }} />;
  return <>
    <AdminHeaderTabs><AdminSeg label={t('peopleTabs')} value={place.tab} onChange={tab => navigate(tabHref(tab))}
      options={[{ value: 'people', label: t('tabPeople') }, { value: 'groups', label: t('tabGroups') }, { value: 'leaderboard', label: t('tabLeaderboard') }]} /></AdminHeaderTabs>
    {place.tab === 'groups' ? <GroupsPanel />
      : place.tab === 'leaderboard' ? <Leaderboard personHref={personHref} onOpen={open} />
      : <>
        <AdminHeaderActions><Button icon="plus" label={t('addPerson')} onClick={() => setAdding(true)} /></AdminHeaderActions>
        <PeopleList list={list} summary={summary} roles={roles} role={role} onRole={setRole} personHref={personHref} onOpen={open} />
      </>}
    {adding && <AddPersonDialog roles={roles} onClose={() => setAdding(false)} onAdded={view => { setAdding(false); setShown(view); changed(); }} />}
    {shown && <KeyDialog view={shown} onDone={() => setShown(undefined)} />}
  </>;
}
