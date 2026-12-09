import { useEffect, useRef, useState } from 'react';
import { PersonKeyViewSchema, type PersonRow } from '@party/contracts';
import { usePeoplePage } from '../../people/use-people-page.js';
import { PeoplePager } from '../../people/people-pager.js';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { rich } from '../../i18n/rich.js';
import { SETTINGS_TEXTS } from './settings.text.js';
import type { HostRole } from '../../owner/use-host-access.js';
import { GameSharingFields } from './game-sharing.js';
import { Icon } from '../controls/icons.js';

/** An invite: opens this game's editor and signs the device in as the person (their personal key, after #, never in server logs). */
const inviteLink = (gameId: string, key: string) => `${location.origin}/?edit=${gameId}#person=${key}`;

/**
 * Inviting people to edit this game together. Anyone signed in (the owner or an
 * editor) can share the plain link to the game. The owner also sees their people:
 * an invite link for each person with a role (it signs their device in
 * and opens this game), and the Editor role to give with one tap.
 */
export function InvitePanel({ gameId, role, onClose }: { gameId: string; role: HostRole | null; onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null); useEffect(() => { heading.current?.focus(); }, []); const t = useTexts(SETTINGS_TEXTS);
  const [error, setError] = useState(''); const [copied, setCopied] = useState(''); const [busy, setBusy] = useState(false);
  const owner = role === 'owner';
  // Only the owner sees their people, a page at a time.
  const paging = usePeoplePage({ enabled: owner }); const { data, query, search, setSearch } = paging; const people = data?.people;
  useEffect(() => { if (paging.failed) setError(t('peopleFailed')); }, [paging.failed, t]);
  const copy = (what: string, text: string) => { void navigator.clipboard.writeText(text).then(() => setCopied(what), () => setError(t('copyBlocked'))); };
  const [added, setAdded] = useState<string | null>(null);
  const invite = (person: PersonRow) => { setBusy(true); setError(''); void roomApi(`/api/host/people/${person.id}/key`).then(data => { copy(person.id, inviteLink(gameId, PersonKeyViewSchema.parse(data).key)); setAdded(person.id); })
    .catch(() => setError(t('noKey', { name: person.name }))).finally(() => setBusy(false)); };
  const allow = (person: PersonRow) => { setBusy(true); setError(''); void roomApi(`/api/host/people/${person.id}/editor`, { canEdit: true }).then(paging.reload).catch(() => setError(t('didNotWork'))).finally(() => setBusy(false)); };
  const plain = `${location.origin}/?edit=${gameId}`;
  // Board DlgShare: the search on top with the people found under it; who works on this game; the plain link at the foot.
  return <section className="game-settings-panel invite-panel" aria-labelledby="invite-heading" onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
    <div className="invite-head"><div><h2 id="invite-heading" ref={heading} tabIndex={-1}>{t('shareTitle')}</h2><p>{t('shareSub')}</p></div>
      <button type="button" className="invite-close" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></div>
    <div className="invite-body">
      {error && <p role="alert" className="hint warn">{error}</p>}
      {owner && <div className="invite-find">
        <label className="invite-search"><Icon name="search" size={15} /><span className="visually-hidden">{t('searchPeople')}</span>
          <input type="search" placeholder={t('searchPerson')} maxLength={40} value={search} onChange={event => setSearch(event.target.value)} /></label>
        {!data && !error && <p role="status" className="hint">{t('loadingPeople')}</p>}
        {data && !query && !data.total && <p className="hint">{rich(t('noPeople'), { admin: <a href="/?admin=people">{t('adminPeople')}</a> })}</p>}
        {data && query && <div className="invite-results">
          {!data.total && <p className="hint">{t('nobodyFound')}</p>}
          {people && people.length > 0 && <ul className="plain-list">{people.map(person => <li key={person.id} className="invite-row">
            <span className="invite-face" aria-hidden="true">{person.name.slice(0, 1).toUpperCase()}</span>
            <span><strong>{person.name}</strong><small>{person.canEdit ? person.roleName ?? t('canEdit') : t('playerOnly')}</small></span>
            {person.canEdit
              ? <button className="invite-copy" disabled={busy || !person.hasKey} title={person.hasKey ? undefined : t('newKeyFirst')} onClick={() => invite(person)}>{t(copied === person.id ? 'linkCopied' : 'copyInvite')}</button>
              : <button className="invite-allow" disabled={busy} onClick={() => allow(person)}>{t('giveRights')}</button>}
          </li>)}</ul>}
          <PeoplePager paging={paging} />
          <p className="invite-warn">{t('inviteWarn')}</p>
        </div>}
      </div>}
      {/* Who may edit this game: its author and the owner choose; an editor only sees the games they made or that are shared with them. */}
      <GameSharingFields gameId={gameId} added={added} />
      <p className="hint">{t('editTogetherHint')}</p>
    </div>
    <div className="invite-foot"><code>{plain}</code><button type="button" className="invite-link-copy" onClick={() => copy('plain', plain)}><Icon name={copied === 'plain' ? 'check' : 'copy'} size={14} />{t(copied === 'plain' ? 'linkCopiedShort' : 'copyLink')}</button></div>
  </section>;
}
