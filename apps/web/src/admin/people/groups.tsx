import { useEffect, useState } from 'react';
import { PersonGroupListSchema, PersonGroupSchema, type PersonGroup } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { Button } from '../../ui/button.js';
import { usePeoplePage } from '../../people/use-people-page.js';
import { PeoplePager } from '../../people/people-pager.js';
import { AdminHeaderActions } from '../admin-shell.js';
import { Face, SearchField, Tick } from '../admin-ui.js';
import { ConfirmDialog, NameDialog } from './person-dialogs.js';
import { explainPeople } from './people-errors.js';

// Groups of people (board Adm_groups; server: people/groups.ts): a shortcut for adding many people to a room at once
// (a room's Players menu offers each group). A person can be in any number of groups.
type Ask = { kind: 'make' } | { kind: 'rename'; group: PersonGroup } | { kind: 'delete'; group: PersonGroup };

export function GroupsPanel() {
  const t = useTexts('admin-people');
  const [groups, setGroups] = useState<PersonGroup[]>(); const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null); const [ask, setAsk] = useState<Ask | null>(null);
  const load = () => roomApi<unknown>('/api/host/groups').then(data => { const list = PersonGroupListSchema.parse(data).groups; setGroups(list); setError(''); return list; });
  useEffect(() => { void load().catch(cause => setError(explainPeople(t, cause))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = groups?.find(group => group.id === open) ?? groups?.[0];
  const saved = (group: PersonGroup) => setGroups(current => current?.map(entry => entry.id === group.id ? group : entry));

  return <div className="aui-section-gap">
    <AdminHeaderActions><Button icon="plus" label={t('makeGroup')} onClick={() => setAsk({ kind: 'make' })} /></AdminHeaderActions>
    <span className="aui-sub">{t('groupsIntro')}</span>
    {error && <p role="alert" className="aui-error">{error}</p>}
    {!groups && !error && <p role="status" className="aui-sub">{t('loading')}</p>}
    {groups && !groups.length && <p className="aui-sub">{t('noGroups')}</p>}
    {groups && shown && <div className="groups-grid">
      <nav className="aui-card aui-table" aria-label={t('groups')}>{groups.map(group =>
        <button key={group.id} type="button" className={`aui-row group-line${group.id === shown.id ? ' on' : ''}`} aria-current={group.id === shown.id ? 'true' : undefined} onClick={() => setOpen(group.id)}>
          <span className="group-line-text"><span className="group-line-name aui-ell">{group.name}</span>
            <span className="aui-sub">{t(group.personIds.length === 1 ? 'peopleOne' : 'peopleMany', { count: group.personIds.length })}</span></span>
          <Icon name="chevron-right" size={14} className="aui-muted" />
        </button>)}</nav>
      <GroupMembers key={shown.id} group={shown} onSaved={saved} onError={setError}
        onRename={() => setAsk({ kind: 'rename', group: shown })} onDelete={() => setAsk({ kind: 'delete', group: shown })} />
    </div>}
    {ask?.kind === 'make' && <NameDialog title={t('makeGroupTitle')} label={t('name')} action={t('makeGroup')} onClose={() => setAsk(null)}
      onSave={name => roomApi<{ id: string }>('/api/host/groups', { name }).then(async made => { await load(); setOpen(made.id); })} />}
    {ask?.kind === 'rename' && <NameDialog title={t('renameTitle', { name: ask.group.name })} label={t('name')} start={ask.group.name} action={t('save')} onClose={() => setAsk(null)}
      onSave={name => roomApi(`/api/host/groups/${ask.group.id}`, { name }, 'PUT').then(load)} />}
    {ask?.kind === 'delete' && <ConfirmDialog title={t('deleteGroupAsk', { name: ask.group.name })} sub={t('deleteGroupAskSub')} action={t('delete')} onClose={() => setAsk(null)}
      onConfirm={() => roomApi(`/api/host/groups/${ask.group.id}/remove`, {}).then(async () => { setOpen(null); await load(); })} />}
  </div>;
}

/**
 * Tick who is in the group, a page of people at a time; each tick saves straight away. The quiet buttons by the
 * search take everyone matching it (also on other pages) in or out.
 */
function GroupMembers({ group, onSaved, onError, onRename, onDelete }: {
  group: PersonGroup; onSaved: (group: PersonGroup) => void; onError: (text: string) => void; onRename: () => void; onDelete: () => void;
}) {
  const t = useTexts('admin-people'); const paging = usePeoplePage(); const { data, search, setSearch, query } = paging;
  const [busy, setBusy] = useState(false);
  const change = (path: string, body: object, method?: 'PUT') => {
    setBusy(true); onError('');
    void roomApi(path, body, method).then(result => onSaved(PersonGroupSchema.parse(result))).catch(cause => onError(explainPeople(t, cause))).finally(() => setBusy(false));
  };
  const chosen = new Set(group.personIds);
  return <section className="aui-card group-detail" aria-labelledby="group-name">
    <div className="group-detail-head"><h2 id="group-name" className="group-detail-name aui-ell">{group.name}</h2>
      <span className="aui-sub">{t('savesItself')}</span>
      <Button kind="ghost" label={t('renameShort')} onClick={onRename} /><Button kind="ghost" className="person-delete" label={t('delete')} onClick={onDelete} /></div>
    <div className="group-search">
      <SearchField value={search} onChange={setSearch} placeholder={t('searchToAdd')} />
      {data && data.total > 0 && <>
        <Button kind="ghost" size="sm" disabled={busy} label={query ? t('addAllFound', { count: data.total.toLocaleString() }) : t('addEveryone')}
          onClick={() => change(`/api/host/groups/${group.id}/matches`, { search: query, add: true })} />
        <Button kind="ghost" size="sm" className="person-delete" disabled={busy || !group.personIds.length} label={query ? t('removeFound') : t('removeEveryone')}
          onClick={() => change(`/api/host/groups/${group.id}/matches`, { search: query, add: false })} /></>}
    </div>
    {paging.failed && <p role="alert" className="aui-error group-pad">{t('errorServer')}</p>}
    {!data && !paging.failed && <p role="status" className="aui-sub group-pad">{t('loading')}</p>}
    {data && !data.total && <p className="aui-sub group-pad">{query ? t('nobodyFound', { query }) : t('noPeopleForGroup')}</p>}
    {data && data.total > 0 && <div className="group-ticks" role="group" aria-label={t('whoIsIn', { name: group.name })}>{data.people.map(person => {
      const on = chosen.has(person.id);
      return <button key={person.id} type="button" role="checkbox" aria-checked={on} className="group-tick ui-press" disabled={busy}
        onClick={() => change(`/api/host/groups/${group.id}`, { personIds: on ? group.personIds.filter(id => id !== person.id) : [...group.personIds, person.id] }, 'PUT')}>
        <Tick on={on} /><Face name={person.name} size={22} /><span className="aui-ell">{person.name}</span></button>;
    })}</div>}
    {data && data.total > data.pageSize && <div className="group-pad"><PeoplePager paging={paging} /></div>}
  </section>;
}
