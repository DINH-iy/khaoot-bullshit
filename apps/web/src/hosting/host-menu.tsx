import { useEffect, useState } from 'react';
import { PageSkeleton } from '../ui/skeleton.js';
import { DidNotLoadPage } from '../ui/did-not-load.js';
import { HostMenuSchema, type HostMenu } from '@party/contracts';
import { newId, roomApi } from '../room/api.js';
import { MyGames } from './my-games.js';
import { GameGrid, OpenRooms } from './host-games.js';
import { OwnerNav } from '../owner/owner-nav.js';
import { isLocalOwnerPage } from '../owner/owner-session.js';
import { isUnavailablePageError, replaceWithHome } from '../navigation.js';
import { pendingClaim } from '../people/use-me.js';
import { translate, useTexts } from '../i18n/texts.js';
import { OWNER_TEXTS } from '../owner/owner.text.js';
import { HOSTING_TEXTS } from './hosting.text.js';
import './host-menu.css';

const initial = new URL(location.href);
const ownerToken = new URLSearchParams(initial.hash.slice(1)).get('owner');
// Never leave the private owner key in the address bar or history.
if (ownerToken) history.replaceState(null, '', `${initial.pathname}${initial.search}`);

// Messages are looked up when they are shown, so they are in the language chosen at that moment.
const explain = (cause: unknown) => {
  const code = cause instanceof Error ? cause.message : '';
  return code === 'UNAUTHORIZED' ? translate(OWNER_TEXTS, 'signedOut') : translate(HOSTING_TEXTS, code === 'AUTH_UNAVAILABLE' ? 'notSetUp' : code === 'RATE_LIMITED' ? 'tooMany' : 'unreachable');
};


export function HostMenu() {
  const [menu, setMenu] = useState<HostMenu>(); const [error, setError] = useState(''); const [busy, setBusy] = useState(true);
  const t = useTexts(HOSTING_TEXTS);
  // One request identity per page load: a repeated click or retry returns the same room.
  const [request] = useState(() => ({ sessionId: newId(), commandId: newId() }));
  const [tryoutRequest] = useState(() => ({ sessionId: newId(), commandId: newId() }));
  useEffect(() => {
    let mounted = true;
    void (async () => {
      if (ownerToken) await roomApi('/api/host/claim', { token: ownerToken });
      else if (isLocalOwnerPage() && initial.searchParams.get('localOwner') === '1') {
        await roomApi('/api/host/claim-local', {});
        const url = new URL(location.href);
        url.searchParams.delete('localOwner');
        history.replaceState(null, '', url);
      } else await pendingClaim();
      if (!mounted) return;
      const loaded = HostMenuSchema.parse(await roomApi('/api/host'));
      if (mounted) setMenu(loaded);
    })().catch(cause => {
      if (!mounted) return;
      if (isUnavailablePageError(cause)) {
        replaceWithHome();
      } else setError(explain(cause));
    }).finally(() => { if (mounted) setBusy(false); });
    // A page restored from the back/forward cache would reuse the previous room request.
    const restored = (event: PageTransitionEvent) => { if (event.persisted) location.reload(); };
    window.addEventListener('pageshow', restored);
    return () => { mounted = false; window.removeEventListener('pageshow', restored); };
  }, []);
  // Games in the owner bar is this page with #my-games (Your games); Host is the page without it.
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const changed = () => { setHash(location.hash); window.scrollTo(0, 0); }; window.addEventListener('hashchange', changed); return () => window.removeEventListener('hashchange', changed); }, []);
  const managing = hash === '#my-games';
  const reload = () => { void roomApi('/api/host').then(data => setMenu(HostMenuSchema.parse(data))).catch(cause => {
    if (isUnavailablePageError(cause)) {
      replaceWithHome();
    } else setError(explain(cause));
  }); };
  const open = (work: Promise<{ sessionId: string }>, screen: 'room' | 'bench' = 'room') => {
    setBusy(true); setError('');
    work.then(result => location.assign(`/?${screen}=${result.sessionId}`)).catch(cause => { setError(explain(cause)); setBusy(false); });
  };
  // Closing a room asks first (the game ends for everyone in it); afterwards the list is loaded again.
  const closeRoom = (sessionId: string) => {
    setBusy(true); setError('');
    roomApi(`/api/host/rooms/${sessionId}/close`, {}).then(() => { reload(); }).catch(cause => setError(explain(cause))).finally(() => setBusy(false));
  };
  // Editors (people with editor rights) work on the games only: no hosting, no open rooms, no admin.
  // Not loaded (board StFailedDesktop): the app's “did not load” page, with what went wrong as its detail line.
  if (!menu) return error ? <DidNotLoadPage error={error} leave={t('joinAsPlayer')} /> : <PageSkeleton label={t('loadingGames')} />;
  const owner = menu.role === 'owner';
  // What a role allows (the server checks it again): hosting real rooms, and the minigame tryout.
  const may = (permission: string) => owner || Boolean(menu.permissions?.includes(permission)); const host = may('rooms.host');
  const games = managing || !(host || owner);
  const editBuiltIn = !owner ? undefined : (key: string) => { setBusy(true); void roomApi<{ gameId: string }>(`/api/host/builtins/${key}/edit`, {}).then(result => location.assign(`/?edit=${result.gameId}`)).catch(cause => { setError(explain(cause)); setBusy(false); }); };
  const restoreBuiltIn = !owner ? undefined : (key: string) => { void roomApi(`/api/host/builtins/${key}/restore`, {}).then(reload).catch(cause => setError(explain(cause))); };
  const openBuiltIn = host ? (key: string) => open(roomApi('/api/host/rooms', { gameKey: key, ...request })) : null;
  const openMine = host ? (gameId: string) => open(roomApi('/api/host/rooms', { gameId, sessionId: newId(), commandId: newId() })) : null;
  return <><OwnerNav current={games ? 'games' : 'host'} role={menu.role} permissions={menu.permissions} name={menu.name} title={games ? t('yourGames') : t(host ? 'heroHost' : 'heroEditor')}
    items={may('rooms.rehearse') ? [{ label: t('minigameTryout'), icon: 'gamepad-2', disabled: busy, run: () => open(roomApi('/api/host/minigame-tryout', tryoutRequest), 'bench') }] : []} />
  <main className={`host-page${games ? ' games' : ''}`}>
    {/* Canvas pages 12–14: Host (open rooms, then Choose a game as cards with a panel) and Your games (#my-games: new, import,
        publish, share, remove), the only page for editors who do not host. The places are in the owner bar. */}
    {games ? <>
      {error && <p role="alert" className="error">{error}</p>}
      <MyGames menu={menu} reload={reload} openRoom={openMine} onOpenBuiltIn={openBuiltIn} onEditBuiltIn={editBuiltIn} onRestoreBuiltIn={restoreBuiltIn} />
    </> : <>
      <header className="host-head"><div><h1>{t(host ? 'heroHost' : 'heroEditor')}</h1><p>{t(host ? 'hostSubtitle' : 'editorSubtitle')}</p></div></header>
      {error && <p role="alert" className="error">{error}</p>}
      <OpenRooms rooms={menu.rooms} busy={busy} onReturn={room => open(roomApi(`/api/host/rooms/${room.sessionId}/enter`, {}))} onClose={room => closeRoom(room.sessionId)} />
      <GameGrid builtIn={menu.games} mine={menu.myGames} busy={busy} owner={owner} onOpenBuiltIn={openBuiltIn} onOpenMine={openMine} onEditBuiltIn={editBuiltIn} onRestoreBuiltIn={restoreBuiltIn} />
    </>}
  </main></>;
}
