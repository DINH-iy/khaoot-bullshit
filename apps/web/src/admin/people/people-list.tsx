import { useEffect, useRef } from 'react';
import type { PeopleSummary, PersonRow, Role } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { AdminSeg, Face, SearchField, Tile } from '../admin-ui.js';
import { fullMoment, seenWords } from './seen.js';
import type { usePeopleList } from './use-people-list.js';

/** Board Adm_people: four numbers, search and role filters, then everyone, last seen first; more load at the end. */
export function PeopleList({ list, summary, roles, role, onRole, personHref, onOpen }: {
  list: ReturnType<typeof usePeopleList>; summary: PeopleSummary | undefined; roles: Role[] | undefined; role: string; onRole: (role: string) => void;
  personHref: (id: string) => string; onOpen: (id: string, event: React.MouseEvent) => void;
}) {
  const t = useTexts('admin-people'); const end = useRef<HTMLDivElement>(null);
  const { rows, total, search, setSearch, query, failed, more } = list;
  // The list's end comes into view: the next page joins it.
  useEffect(() => {
    const target = end.current; if (!target) return;
    const watch = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) more(); }, { rootMargin: '200px' });
    watch.observe(target); return () => watch.disconnect();
  }, [more, rows]);
  const filters = [{ value: 'all', label: t('filterAll') }, ...(roles ?? []).map(entry => ({ value: entry.id, label: entry.name })), { value: 'none', label: t('filterPlayers') }];
  const left = rows ? total - rows.length : 0;
  return <div className="aui-section-gap">
    {summary && <div className="people-tiles">
      <Tile label={t('tilePeople')} value={summary.people.toLocaleString()} />
      <Tile label={t('tileSeenWeek')} value={summary.seenThisWeek.toLocaleString()} />
      <Tile label={t('tilePhones')} value={summary.phones.toLocaleString()} />
      <Tile label={t('tileSimple')} value={(summary.simpleEditor ?? 0).toLocaleString()} />
    </div>}
    <div className="people-tools">
      <SearchField value={search} onChange={setSearch} placeholder={t('searchPeople')} width={280} />
      <AdminSeg mode="filter" label={t('filterLabel')} options={filters} value={role} onChange={onRole} />
      <span className="people-tools-gap" /><span className="aui-sub">{t('sortedBySeen')}</span>
    </div>
    {failed && <p role="alert" className="aui-error">{t('errorServer')}</p>}
    {!rows && !failed && <p role="status" className="aui-sub">{t('loading')}</p>}
    {rows && !rows.length && <p className="aui-sub">{query ? t('nobodyFound', { query }) : role !== 'all' ? t('nobodyWithRole') : t('nobodyYet')}</p>}
    {rows && rows.length > 0 && <div className="aui-card aui-table people-table" role="table" aria-label={t('tilePeople')}>
      <div className="aui-th" role="row"><span role="columnheader" className="pc-name">{t('colName')}</span><span role="columnheader" className="pc-role">{t('colRole')}</span>
        <span role="columnheader" className="pc-editor">{t('colEditor')}</span><span role="columnheader" className="pc-seen">{t('colSeen')}</span>
        <span role="columnheader" className="pc-phones num">{t('colPhones')}</span><span className="pc-go" aria-hidden="true" /></div>
      {rows.map(person => <PersonLine key={person.id} person={person} href={personHref(person.id)} onOpen={onOpen} />)}
      {left > 0 && <div ref={end} className="aui-row people-more"><span className="aui-sub">{t('moreToLoad', { count: left.toLocaleString() })}</span></div>}
    </div>}
  </div>;
}

function PersonLine({ person, href, onOpen }: { person: PersonRow; href: string; onOpen: (id: string, event: React.MouseEvent) => void }) {
  const t = useTexts('admin-people'); const seen = seenWords(person.lastSeenAt);
  return <div className="aui-row aui-link-row" role="row">
    <span role="cell" className="pc-name"><Face name={person.name} /><a className="aui-ell people-name aui-row-link" href={href} onClick={event => onOpen(person.id, event)}>{person.name}</a></span>
    <span role="cell" className="pc-role aui-ell">{person.roleName ?? t('playerOnly')}</span>
    <span role="cell" className="pc-editor">{!person.roleId ? <span className="aui-muted">—</span> : person.simpleEditor ? <span className="aui-badge accent">{t('simple')}</span> : <span className="aui-sub">{t('full')}</span>}</span>
    <span role="cell" className="pc-seen" title={person.lastSeenAt ? fullMoment(person.lastSeenAt) : undefined}>{seen.online && <span className="aui-dot" aria-hidden="true" />}<span className="aui-muted">{t(seen.key, seen.vars)}</span></span>
    <span role="cell" className="pc-phones num aui-muted">{person.devices}</span>
    <span className="pc-go aui-muted" aria-hidden="true"><Icon name="chevron-right" size={14} /></span>
  </div>;
}
