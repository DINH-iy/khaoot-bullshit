import { useEffect, useState, type ReactNode } from 'react';
import { accuracy, HEAD_TO_HEAD_GAMES, isHeadToHeadKey, PersonKeyViewSchema, PersonRowSchema, PersonStandingSchema, winRate,
  type PersonKeyView, type PersonRow, type PersonStanding, type RankingKey, type Role } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { replaceWithHome } from '../../navigation.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { Dropdown } from '../../ui/dropdown.js';
import { Loader } from '../../ui/loader.js';
import { Face } from '../admin-ui.js';
import { useAdminHead, useRefreshCounts } from '../admin-shell.js';
import { ConfirmDialog, KeyDialog, NameDialog, personalLink, roleOptions } from './person-dialogs.js';
import { explainPeople } from './people-errors.js';
import { fullMoment, seenWords } from './seen.js';

type Ask = { kind: 'rename' } | { kind: 'role'; roleId: string | null } | { kind: 'newKey' } | { kind: 'signOut' } | { kind: 'remove' };

/**
 * One person (boards Adm_person, Adm_personSimple): their face, role and when last seen; the Account card (role, Simple
 * editor, key, sign-in link, phones, rename, delete) and their Stats, twelve at a glance and the rest under More numbers.
 */
export function PersonView({ id, roles, listHref, onOpen, onRemoved }: {
  id: string; roles: Role[] | undefined; listHref: string; onOpen: (id: string) => void; onRemoved: () => void;
}) {
  const t = useTexts('admin-people'); const refreshCounts = useRefreshCounts();
  const [person, setPerson] = useState<PersonRow | null>(); const [standing, setStanding] = useState<PersonStanding>();
  const [failed, setFailed] = useState(false); const [version, setVersion] = useState(0);
  const [ask, setAsk] = useState<Ask | null>(null); const [key, setKey] = useState<PersonKeyView>(); const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    void roomApi<unknown>(`/api/host/people/${id}`).then(result => { if (live) setPerson(PersonRowSchema.parse(result)); })
      .catch(cause => { if (!live) return; if (cause instanceof Error && cause.message === 'NOT_FOUND') setPerson(null); else setFailed(true); });
    void roomApi<unknown>(`/api/host/people/${id}/stats`).then(result => { if (live) setStanding(PersonStandingSchema.parse(result)); }).catch(() => undefined);
    return () => { live = false; };
  }, [id, version]);
  // Nobody by that id (removed, or an old link): back to the start page.
  useEffect(() => { if (person === null) replaceWithHome(); }, [person]);
  useAdminHead({ title: person?.name ?? '', back: { label: t('allPeople'), href: listHref }, badge: null });

  if (failed) return <p role="alert" className="aui-error">{t('errorServer')}</p>;
  if (!person) return person === undefined ? <Loader label={t('loading')} /> : null;
  const changed = () => { setVersion(current => current + 1); refreshCounts(); };
  const run = (work: Promise<unknown>) => { setBusy(true); setError(''); void work.then(changed).catch(cause => setError(explainPeople(t, cause))).finally(() => setBusy(false)); };
  const seen = seenWords(person.lastSeenAt);
  const roleName = person.roleName ?? t('playerOnly');
  const visibleKey = person.key ? (showKey ? person.key : `••••-••••-${person.key.slice(-4)}`) : null;
  const copyLink = () => { if (person.key) void navigator.clipboard.writeText(personalLink(person.key)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => setCopied(false)); };
  const pickRole = (value: string) => { const roleId = value || null; if (roleId !== (person.roleId ?? null)) setAsk({ kind: 'role', roleId }); };
  const newRole = ask?.kind === 'role' ? roles?.find(role => role.id === ask.roleId) : undefined;

  return <div className="person-page">
    <header className="person-head">
      <Face name={person.name} size={52} />
      <span className="person-head-text"><span className="person-head-name">{person.name}</span>
        <span className="aui-sub">{[roleName, t('lastSeenLine', { seen: t(seen.key, seen.vars) }), t(person.devices === 1 ? 'phonesOne' : 'phonesMany', { count: person.devices })].join(' · ')}</span></span>
    </header>
    {error && <p role="alert" className="aui-error">{error}</p>}
    <div className="person-grid">
      <section className="aui-card person-account" aria-labelledby="person-account">
        <span id="person-account" className="aui-lbl person-card-label">{t('account')}</span>
        <div className="aui-row person-line"><span className="person-line-label">{t('role')}</span>
          <Dropdown className="person-role" label={t('roleOf', { name: person.name })} value={person.roleId ?? ''} options={roleOptions(roles, t('playerOnly'))} disabled={busy || !roles} onChange={pickRole} /></div>
        {person.roleId && <div className={`aui-row person-line tall${person.simpleEditor ? ' on' : ''}`}>
          <span className="person-line-label"><strong>{t('simpleEditor')}</strong><span className="aui-sub">{t('simpleHint')}</span></span>
          <button type="button" role="switch" className="ui-switch ui-press" aria-checked={person.simpleEditor === true} aria-label={t('simpleFor', { name: person.name })} disabled={busy}
            onClick={() => run(roomApi(`/api/host/people/${person.id}/simple-editor`, { simpleEditor: !person.simpleEditor }))} /></div>}
        <div className="aui-row person-line"><span className="person-line-label">{t('personalKey')}</span>
          {visibleKey ? <><span className="person-key">{visibleKey}</span><Button kind="ghost" label={showKey ? t('hideKey') : t('showKey')} onClick={() => setShowKey(!showKey)} /></>
            : <span className="aui-sub">{t('keyHidden')}</span>}</div>
        <div className="aui-row person-line"><span className="person-line-label">{t('signInLink')}</span>
          <Button kind="secondary" icon={copied ? 'check' : 'copy'} label={copied ? t('linkCopied') : t('copyLink')} disabled={!person.key} onClick={copyLink} />
          <Button kind="ghost" label={t('newKey')} disabled={busy} onClick={() => setAsk({ kind: 'newKey' })} /></div>
        <div className="aui-row person-line"><span className="person-line-label">{t('phones')}</span>
          <span className="aui-muted">{t('signedIn', { count: person.devices })}</span>
          <Button kind="ghost" label={t('signOutPhones')} disabled={busy || !person.devices} onClick={() => setAsk({ kind: 'signOut' })} /></div>
        <div className="person-foot">
          <Button kind="secondary" label={t('rename')} disabled={busy} onClick={() => setAsk({ kind: 'rename' })} />
          <span className="people-tools-gap" />
          <Button kind="ghost" className="person-delete" label={t('deletePerson', { name: person.name })} disabled={busy} onClick={() => setAsk({ kind: 'remove' })} />
        </div>
      </section>
      <PersonStats person={person} standing={standing} onOpen={onOpen} />
    </div>

    {ask?.kind === 'rename' && <NameDialog title={t('renameTitle', { name: person.name })} label={t('name')} start={person.name} action={t('save')} onClose={() => setAsk(null)}
      onSave={name => roomApi(`/api/host/people/${person.id}`, { name }, 'PUT').then(changed)} />}
    {ask?.kind === 'role' && <ConfirmDialog danger={false} title={newRole ? t('roleAsk', { name: person.name, role: newRole.name }) : t('playerAsk', { name: person.name })}
      sub={newRole ? t('roleAskSub') : t('playerAskSub')} action={t('change')} onClose={() => setAsk(null)}
      onConfirm={() => roomApi(`/api/host/people/${person.id}/role`, { roleId: ask.roleId }).then(changed)} />}
    {ask?.kind === 'newKey' && <ConfirmDialog title={t('newKeyAsk', { name: person.name })} sub={t('newKeyAskSub')} action={t('makeNewKey')} onClose={() => setAsk(null)}
      onConfirm={() => roomApi(`/api/host/people/${person.id}/key`, {}).then(view => { setKey(PersonKeyViewSchema.parse(view)); changed(); })} />}
    {ask?.kind === 'signOut' && <ConfirmDialog title={t('signOutAsk', { name: person.name })} sub={t('signOutAskSub')} action={t('signOut')} onClose={() => setAsk(null)}
      onConfirm={() => roomApi(`/api/host/people/${person.id}/sign-out`, {}).then(changed)} />}
    {ask?.kind === 'remove' && <ConfirmDialog title={t('deleteAsk', { name: person.name })} sub={t('deleteAskSub')} action={t('delete')} onClose={() => setAsk(null)}
      onConfirm={() => roomApi(`/api/host/people/${person.id}/remove`, {}).then(() => { refreshCounts(); onRemoved(); })} />}
    {key && <KeyDialog view={key} onDone={() => setKey(undefined)} />}
  </div>;
}

/** The Stats card: twelve numbers (board), and with More numbers the rest, each with its place among everyone. */
function PersonStats({ person, standing, onOpen }: { person: PersonRow; standing: PersonStanding | undefined; onOpen: (id: string) => void }) {
  const t = useTexts('admin-people'); const [more, setMore] = useState(false);
  const stats = standing?.stats;
  const place = (key: RankingKey) => { const at = standing?.places[key]; return more && at ? t('placeOf', { place: at.toLocaleString(), of: standing!.of.toLocaleString() }) : undefined; };
  const percent = (value: number | null) => value === null ? '–' : `${value}%`;
  const tiles: [string, ReactNode, (string | undefined)?][] = stats ? [
    [t('statGames'), stats.games, place('games')], [t('statWins'), stats.wins, place('wins')], [t('statRight'), percent(accuracy(stats)), place('accuracy')],
    [t('statAnswers'), (stats.right + stats.wrong).toLocaleString()],
    [t('statMinigames'), stats.minigames, place('minigames')], [t('statDuelsWon'), stats.duelsWon, place('duelsWon')],
    [t('statArcadeRounds'), stats.arcadeRounds], [t('statArcadeWins'), stats.arcadeWins, place('arcadeWins')],
    [t('statChips'), person.chips.toLocaleString()], [t('statBiggestWin'), stats.biggestWin.toLocaleString(), place('biggestWin')],
    [t('statFavourite'), stats.favouriteGame?.title ?? '–'],
    [t('statRival'), stats.rival ? stats.rival.personId ? <button type="button" className="person-rival" onClick={() => onOpen(stats.rival!.personId!)}>{stats.rival.name}</button> : stats.rival.name : '–'],
    ...(more ? [
      [t('statWinRate'), percent(winRate(stats)), place('winRate')], [t('statTop3'), stats.podiums, place('podiums')], [t('statPoints'), stats.points.toLocaleString(), place('points')],
      [t('statRightCount'), stats.right, place('right')], [t('statWrong'), stats.wrong, place('wrong')],
      [t('statDuelsLost'), stats.duelsLost, place('duelsLost')], [t('statDraws'), stats.duelsDrawn],
      ...stats.duelGames.map(game => [isHeadToHeadKey(game.game) ? HEAD_TO_HEAD_GAMES[game.game].name : game.game,
        t(game.drawn ? 'duelLineDraws' : 'duelLine', { won: game.won, lost: game.lost, drawn: game.drawn })] as [string, ReactNode]),
      [t('statSideRounds'), stats.sideRounds],
      [t('statLastGame'), stats.lastGame ? <span title={fullMoment(stats.lastGame.at)}>{stats.lastGame.title}</span> : '–'],
      ...(stats.rival ? [[t('statRivalTimes'), t('rivalLine', { times: stats.rival.times, won: stats.rival.won, lost: stats.rival.lost })] as [string, ReactNode]] : []),
    ] as [string, ReactNode, (string | undefined)?][] : []),
  ] : [];
  return <section className="aui-card person-stats" aria-labelledby="person-stats">
    <div className="person-stats-head"><span id="person-stats" className="aui-lbl">{t('stats')}</span><span className="aui-sub">{t('statsNote')}</span></div>
    {!stats ? <p className="aui-sub">{t('loadingStats')}</p> : <div className="person-tiles">
      {tiles.map(([label, value, rank]) => <div key={label} className="person-tile"><span className="aui-sub aui-ell">{label}</span>
        <span className="person-tile-value aui-ell">{value}</span>{rank && <span className="aui-sub">{rank}</span>}</div>)}
    </div>}
    {stats && <Button kind="ghost" size="sm" className="person-more" icon={more ? 'chevron-up' : 'chevron-down'} label={more ? t('fewerNumbers') : t('moreNumbers')} onClick={() => setMore(!more)} />}
  </section>;
}
