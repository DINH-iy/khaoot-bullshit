import { useState } from 'react';
import type { ArcadeLobbyView } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { roomApi } from '../room/api.js';
import { savedLook } from '../players/look-builder.js';
import { useMe } from '../people/use-me.js';
import { KeySignInPage } from '../people/key-pages.js';
import { gameName } from '../presentation/game-names.js';
import { Icon } from '../presentation/icons.js';
import { AvatarStack } from '../ui/avatar-stack.js';
import { Loader } from '../ui/loader.js';
import { useSiteLookFrame } from '../presentation/site-look.js';
import { ArcadeBar, PasswordField, rememberName, rememberedName } from './arcade-home.js';
import { arcadeProblem } from './arcade-text.js';

/**
 * A lobby this browser is not in yet (boards Arc_join, Arc_joinWrong): the lobby, who is in it and what they play,
 * then the name and, for a lobby with a password, the password. A lobby with a password does not say who is in it
 * until you are (owner, 21 Dec).
 */
export function ArcadeJoinPage({ lobby, error: pageError, onJoined }: { lobby: ArcadeLobbyView | null; error: string; onJoined: () => void }) {
  const t = useTexts('arcade-home');
  const frame = useSiteLookFrame();
  const account = useMe();
  const [keyPage, setKeyPage] = useState(false);
  const [name, setName] = useState(rememberedName); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [wrong, setWrong] = useState(false);
  if (keyPage) return <KeySignInPage style={frame.style} className={frame.className} onBack={() => setKeyPage(false)} onSignIn={key => account.signIn(key).then(() => setKeyPage(false))} />;
  const join = async (event: React.FormEvent) => {
    event.preventDefault(); if (!lobby) return;
    if (!account.person && !name.trim()) { setError(t('typeName')); return; }
    setBusy(true); setError(''); setWrong(false);
    try {
      if (!account.person) rememberName(name.trim()); const look = savedLook();
      await roomApi(`/api/arcade/lobbies/${lobby.id}/join`, { displayName: account.person?.name ?? name.trim(), ...(password ? { password } : {}), ...(look ? { look } : {}) }); onJoined();
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'LOBBY_PASSWORD_REQUIRED') setWrong(true); else setError(arcadeProblem(cause));
    } finally { setBusy(false); }
  };
  const leader = lobby?.members.find(member => member.leader);
  const meta = lobby && (lobby.protected ? t('needsPassword') : [t(lobby.members.length === 1 ? 'playerOne' : 'players', { count: lobby.members.length }),
    leader && t('ledBy', { name: leader.displayName }), lobby.round && t('playing', { game: gameName(lobby.round.game) })].filter(Boolean).join(' · '));
  return <main className={`room arcade ah ${frame.className}`} style={frame.style}>
    <ArcadeBar account={account} onKey={() => setKeyPage(true)} />
    <div className="ah-page ah-join">
      {pageError && <p role="alert" className="join-error">{pageError}</p>}
      {!lobby ? <Loader label={t('openingLobby')} /> : <>
        <div className="ah-join-head">
          <span className="ah-join-icon" aria-hidden="true"><Icon name="joystick" /></span>
          <h1>{lobby.title}</h1>
          <p>{meta}</p>
          {lobby.members.length > 0 && <AvatarStack people={lobby.members.map(member => ({ name: member.displayName, look: member.look }))} size={32} />}
        </div>
        <form className="ah-join-card ah-form" onSubmit={event => { void join(event); }}>
          {lobby.locked && <p className="ah-note">{t('lockedJoin')}</p>}
          {account.person ? <p className="ah-as"><span>{t('playingAs')} <strong>{account.person.name}</strong></span></p>
            : <label className="ah-field">{t('yourName')}<input className="ah-input" autoComplete="nickname" maxLength={40} value={name} onChange={event => setName(event.target.value)} /></label>}
          {lobby.protected && <PasswordField label={t('lobbyPassword')} value={password} onChange={value => { setPassword(value); setWrong(false); }} autoComplete="current-password"
            {...(wrong ? { wrong: t('wrongPassword') } : {})} />}
          {error && <p role="alert" className="join-error">{error}</p>}
          <button className="ah-btn ah-join-button" disabled={busy}>{busy ? t('joining') : t('joinTheLobby')}</button>
        </form>
        {lobby.protected && <p className="ah-join-foot">{t('passwordFoot')}</p>}
      </>}
    </div>
  </main>;
}
