import { useEffect, useId, useRef, useState } from 'react';
import { useSlidingChoice } from '../ui/motion-hooks.js';
import { ARCADE_PASSWORD_MAX, ARCADE_PASSWORD_MIN, defaultLook, ArcadeLeaderboardSchema, ArcadeListSchema, ARCADE_GEO_PLAYS, MINIGAME_KEYS, TEAM_ONLY_MINIGAMES, type ArcadeGeoPlay, UNDERCOVER_MIN_PLAYERS,
  type ArcadeLeaderboard, type ArcadeList, type MinigameKey, type PlayerLook } from '@party/contracts';
import { BrickRallySolo } from '../minigames/brick-rally/solo.js';
import { useTexts } from '../i18n/texts.js';
import { gameName } from '../presentation/game-names.js';
import { MAP_GAME, mapCover, mapName, mapStart } from './map-games.js';
import { GameCover } from '../presentation/game-cover.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import { Loader } from '../ui/loader.js';
import { navigate } from '../navigation.js';
import { newId, roomApi } from '../room/api.js';
import { savedLook } from '../players/look-builder.js';
import { Avatar } from '../players/avatar.js';
import { useMe } from '../people/use-me.js';
import { KeySignInPage } from '../people/key-pages.js';
import { Icon } from '../presentation/icons.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import { useSiteLookFrame } from '../presentation/site-look.js';
import { arcadeProblem, arcadeResult } from './arcade-text.js';

const NAME_KEY = 'party_arcade_name';
export const rememberedName = () => { try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; } };
export const rememberName = (name: string) => { try { localStorage.setItem(NAME_KEY, name); } catch { /* only a convenience */ } };
export const openLobby = (lobbyId: string) => { navigate(`/?arcade=${lobbyId}`); };
type Account = ReturnType<typeof useMe>;

/** The arcade's top bar: the brand, and who this phone plays as (or a way to use a personal key). */
export function ArcadeBar({ account, onKey }: { account: Account; onKey: () => void }) {
  const t = useTexts('arcade-home');
  return <header className="ah-bar">
    <p className="brand">party<span>.</span></p><p className="ah-bar-name">{t('arcade')}</p>
    {account.person ? <span className="ah-chip" aria-label={t('playingAsName', { name: account.person.name })}><Icon name="key-round" />{account.person.name}</span>
      : account.person === null && <button type="button" className="ah-chip" onClick={onKey}><Icon name="key-round" />{t('useKey')}</button>}
  </header>;
}

/**
 * The arcade's front page (board Arc_home): two actions, the open lobbies (live) and two links, Leaderboards and
 * Play alone. `view` leaderboards: the all-time boards (Arc_boards, Arc_best).
 */
export function ArcadeHome({ view = 'home' }: { view?: 'home' | 'leaderboards' }) {
  const t = useTexts('arcade-home');
  const frame = useSiteLookFrame();
  const account = useMe();
  const [keyPage, setKeyPage] = useState(false);
  const [sheet, setSheet] = useState<'open' | 'solo' | null>(null);
  if (keyPage) return <KeySignInPage style={frame.style} className={frame.className} onBack={() => setKeyPage(false)} onSignIn={key => account.signIn(key).then(() => setKeyPage(false))} />;
  return <main className={`room arcade ah ${frame.className}`} style={frame.style}>
    <ArcadeBar account={account} onKey={() => setKeyPage(true)} />
    {view === 'leaderboards' ? <Leaderboards signedIn={Boolean(account.person)} /> : <>
      <div className="ah-page">
        <div className="ah-head"><h1>{t('arcade')}</h1><p>{t('lead')}</p></div>
        <div className="ah-actions">
          <button type="button" className="ah-btn" aria-haspopup="dialog" onClick={() => setSheet('open')}>{t('openLobby')}</button>
          <button type="button" className="ah-btn quiet" onClick={() => navigate('/')}>{t('joinCode')}</button>
        </div>
        <Lobbies />
        <nav className="ah-links" aria-label={t('more')}>
          <button type="button" className="ah-link" onClick={() => navigate('/?arcade=leaderboards')}><Icon name="trophy" />{t('leaderboards')}</button>
          <button type="button" className="ah-link" aria-haspopup="dialog" onClick={() => setSheet('solo')}><Icon name="gamepad-2" />{t('playAlone')}</button>
        </nav>
      </div>
      {sheet === 'open' && <OpenLobby account={account} onClose={() => setSheet(null)} />}
      {sheet === 'solo' && <PlayAlone account={account} onClose={() => setSheet(null)} />}
    </>}
  </main>;
}

/** The open lobbies, checked every few seconds: the game being played as its cover; Join, Back in, or Locked. */
function Lobbies() {
  const t = useTexts('arcade-home');
  const [list, setList] = useState<ArcadeList | null>(null); const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    const load = () => { void roomApi('/api/arcade').then(data => { if (mounted) { setList(ArcadeListSchema.parse(data)); setError(''); } }).catch(cause => { if (mounted) setError(arcadeProblem(cause)); }); };
    load(); const timer = setInterval(load, 5000);
    return () => { mounted = false; clearInterval(timer); };
  }, []);
  return <section className="ah-lobbies" aria-labelledby="ah-lobbies-heading">
    <div className="ah-section-head"><h2 id="ah-lobbies-heading">{t('openLobbies')}</h2><span>{t('live')}</span></div>
    {error && <p role="alert" className="join-error">{error}</p>}
    {!list ? <Loader label={t('loadingLobbies')} /> : !list.lobbies.length ? <p className="ah-empty">{t('noLobbies')}</p>
      : <ul>{list.lobbies.map(lobby => {
        const meta = [t(lobby.players === 1 ? 'playerOne' : 'players', { count: lobby.players }), lobby.leaderName && t('ledBy', { name: lobby.leaderName }),
          lobby.playing && t('playing', { game: gameName(lobby.playing) }), !lobby.leaderName && lobby.protected && !lobby.member && t('password')].filter(Boolean).join(' · ');
        const shut = lobby.locked && !lobby.member;
        return <li key={lobby.id}>
          {lobby.playing && !shut ? <GameCover game={lobby.playing} className="ah-cover" /> : <span className="ah-cover none" aria-hidden="true"><Icon name={shut ? 'lock' : 'gamepad-2'} /></span>}
          <span className="ah-lobby-text"><strong>{lobby.title}</strong><small>{meta}</small></span>
          {shut ? <span className="ah-badge"><Icon name="lock" />{t('locked')}</span>
            : <button type="button" className={lobby.member ? 'ah-small back' : 'ah-small'} aria-label={`${lobby.member ? t('backIn') : t('join')}: ${lobby.title}`}
              onClick={() => openLobby(lobby.id)}>{lobby.member ? t('backIn') : t('join')}</button>}
        </li>;
      })}</ul>}
  </section>;
}

/** A password field with a button that shows what was typed. */
export function PasswordField({ label, value, onChange, placeholder, wrong, autoComplete, minLength }: { label: string; value: string; onChange: (value: string) => void;
  placeholder?: string; wrong?: string; autoComplete: string; minLength?: number }) {
  const t = useTexts('arcade-home'); const [shown, setShown] = useState(false); const id = useId();
  return <div className="ah-field"><label htmlFor={id}>{label}</label>
    <span className={wrong ? 'ah-input ah-password wrong' : 'ah-input ah-password'}>
      <input id={id} type={shown ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} maxLength={ARCADE_PASSWORD_MAX} placeholder={placeholder}
        value={value} aria-invalid={wrong ? true : undefined} onChange={event => onChange(event.target.value)} />
      <button type="button" className="ah-eye" aria-label={shown ? t('hidePassword') : t('showPassword')} aria-pressed={shown} onClick={() => setShown(!shown)}>
        <Icon name={shown ? 'eye-off' : 'eye'} /></button>
    </span>
    {wrong && <span role="alert" className="ah-wrong">{wrong}</span>}
  </div>;
}

/** Opens a lobby (boards Arc_open, Arc_guest): a person plays as themselves, a guest types a name. */
function OpenLobby({ account, onClose }: { account: Account; onClose: () => void }) {
  const t = useTexts('arcade-home');
  const [name, setName] = useState(rememberedName); const [title, setTitle] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const who = account.person?.name ?? name.trim();
  const create = async (event: React.FormEvent) => {
    event.preventDefault(); if (!account.person && !name.trim()) { setError(t('typeName')); return; }
    setBusy(true); setError('');
    try {
      if (!account.person) rememberName(name.trim());
      const look = savedLook(); const lobbyId = newId();
      await roomApi('/api/arcade', { lobbyId, displayName: who, ...(title.trim() ? { title: title.trim() } : {}), ...(password ? { password } : {}), ...(look ? { look } : {}) });
      openLobby(lobbyId);
    } catch (cause) { setError(arcadeProblem(cause)); setBusy(false); }
  };
  return <BottomSheet title={t('openLobby')} onClose={onClose}>
    <form className="ah-form" onSubmit={event => { void create(event); }}>
      {account.person ? <p className="ah-as"><Avatar look={account.person.look ?? defaultLook(account.person.id)} size={32} /><span>{t('playingAs')} <strong>{account.person.name}</strong></span>
        <span className="ah-badge"><Icon name="key-round" />{t('key')}</span></p>
        : <label className="ah-field">{t('yourName')}<input className="ah-input" autoComplete="nickname" maxLength={40} value={name} onChange={event => setName(event.target.value)} /></label>}
      <label className="ah-field">{t('lobbyName')}<input className="ah-input" maxLength={60} value={title} placeholder={who ? t('lobbyOf', { name: who }) : t('lobbyExample')} onChange={event => setTitle(event.target.value)} /></label>
      <PasswordField label={t('passwordLabel')} value={password} onChange={setPassword} placeholder={t('noPassword')} autoComplete="new-password" minLength={ARCADE_PASSWORD_MIN} />
      {error && <p role="alert" className="join-error">{error}</p>}
      <button className="ah-btn ah-submit" disabled={busy}>{busy ? t('opening') : t('openTheLobby')}</button>
    </form>
  </BottomSheet>;
}

/** Why a minigame cannot be played alone, or null. */
const aloneProblem = (game: MinigameKey) => TEAM_ONLY_MINIGAMES.includes(game) ? 'needsTeams' as const : game === 'undercover' ? 'needsPlayers' as const : null;

/**
 * Play alone (board Arc_solo): any minigame, just you. Picking one opens a lobby only you are in and starts it;
 * best results count for the leaderboards. Brick Rally opens its own solo game (custom maps, lives).
 */
function PlayAlone({ account, onClose }: { account: Account; onClose: () => void }) {
  const t = useTexts('arcade-home');
  const [brick, setBrick] = useState(false); const [busy, setBusy] = useState<MinigameKey | null>(null); const [error, setError] = useState('');
  const play = async (game: MinigameKey, values?: Record<string, never>) => {
    if (game === 'brick-rally') { setBrick(true); return; }
    const who = account.person?.name ?? (rememberedName().trim() || t('you'));
    setBusy(game); setError('');
    try {
      const look = savedLook(); const lobbyId = newId();
      await roomApi('/api/arcade', { lobbyId, displayName: who, solo: true, title: t('aloneTitle', { name: who }).slice(0, 60), ...(look ? { look } : {}) });
      await roomApi(`/api/arcade/lobbies/${lobbyId}/rounds`, { roundId: newId(), game, teams: null, ...(values && Object.keys(values).length ? { settings: { values } } : {}) });
      openLobby(lobbyId);
    } catch (cause) { setError(arcadeProblem(cause)); setBusy(null); }
  };
  if (brick) return <BrickRallySolo onClose={() => setBrick(false)} />;
  return <BottomSheet title={t('playAlone')} onClose={onClose} roomy>
    <div className="ah-solo">
      <p className="ah-solo-hint">{t('aloneHint')}</p>
      {error && <p role="alert" className="join-error">{error}</p>}
      {/* Maps (page 49, board 15): every map game alone, five places drawn by the server. */}
      <p className="ah-solo-label">{t('maps', { count: ARCADE_GEO_PLAYS.length })}<span className="al-new">{t('new')}</span></p>
      <div className="ah-solo-grid">{ARCADE_GEO_PLAYS.map((way: ArcadeGeoPlay) => <button key={way} type="button" className="ah-solo-game" disabled={busy !== null}
        aria-busy={busy === MAP_GAME || undefined} onClick={() => { void play(MAP_GAME, mapStart(way)); }}>
        <GameCover game={MAP_GAME} look={mapCover(way)} /><span className="ah-solo-name">{mapName(way)}</span></button>)}</div>
      <p className="ah-solo-label">{t('minigames', { count: MINIGAME_KEYS.length - 1 })}</p>
      <div className="ah-solo-grid">{MINIGAME_KEYS.filter(game => game !== MAP_GAME).map(game => {
        const problem = aloneProblem(game);
        return <button key={game} type="button" className="ah-solo-game" disabled={Boolean(problem) || busy !== null} aria-busy={busy === game || undefined} onClick={() => { void play(game); }}>
          <GameCover game={game} /><span className="ah-solo-name">{gameName(game)}</span>{problem && <small>{problem === 'needsTeams' ? t('needsTeams') : t('needsPlayers', { count: UNDERCOVER_MIN_PLAYERS })}</small>}
        </button>;
      })}</div>
    </div>
  </BottomSheet>;
}

/** All-time leaderboards (Arc_boards, Arc_best): people only, so a personal key is what puts your name on them. */
function Leaderboards({ signedIn }: { signedIn: boolean }) {
  const t = useTexts('arcade-home');
  const [board, setBoard] = useState<ArcadeLeaderboard | null>(null); const [error, setError] = useState('');
  const [tab, setTab] = useState<'wins' | 'best'>('wins'); const [game, setGame] = useState<MinigameKey | null>(null);
  const tabRow = useRef<HTMLDivElement>(null); useSlidingChoice(tabRow, tab);
  useEffect(() => {
    let mounted = true;
    const load = () => { void roomApi('/api/arcade/leaderboard').then(data => { if (mounted) setBoard(ArcadeLeaderboardSchema.parse(data)); }).catch(cause => { if (mounted) setError(arcadeProblem(cause)); }); };
    load(); const timer = setInterval(load, 30_000);
    return () => { mounted = false; clearInterval(timer); };
  }, []);
  const shown = board?.best.find(entry => entry.game === game) ?? board?.best[0];
  const rows: { name: string; look: PlayerLook; you?: true | undefined; sub: string; value: string }[] | undefined = tab === 'wins' ? board?.wins.map(row => ({ ...row, sub: t('roundsPoints', { rounds: row.rounds, points: Math.round(Number(row.pointsMilli) / 1000) }), value: t(row.wins === 1 ? 'winOne' : 'wins', { count: row.wins }) }))
    : shown?.rows.map(row => ({ ...row, sub: '', value: arcadeResult(shown.game, row.value, true) }));
  return <div className="ah-page ah-boards">
    <div className="ah-boards-head"><button type="button" className="ah-back" aria-label={t('back')} onClick={() => navigate('/?arcade')}><Icon name="chevron-left" /></button><h1>{t('leaderboards')}</h1></div>
    <p className="ah-note"><Icon name="key-round" />{signedIn ? t('onBoards') : t('notOnBoards')}</p>
    <div ref={tabRow} className="ah-seg" role="group" aria-label={t('leaderboards')}>
      <button type="button" aria-pressed={tab === 'wins'} onClick={() => setTab('wins')}>{t('mostWins')}</button>
      <button type="button" aria-pressed={tab === 'best'} onClick={() => setTab('best')}>{t('bestResults')}</button>
    </div>
    {tab === 'best' && board && board.best.length > 0 && <div className="ah-games" role="group" aria-label={t('minigame')}>{board.best.map(entry =>
      <button key={entry.game} type="button" aria-pressed={entry.game === shown?.game} onClick={() => setGame(entry.game)}><Icon name={GAME_COVERS[entry.game].icon} />{gameName(entry.game)}</button>)}</div>}
    {error && <p role="alert" className="join-error">{error}</p>}
    {!board ? <Loader label={t('loadingBoards')} /> : !rows?.length ? <p className="ah-empty">{t('noResults')}</p>
      : <ol className="ah-board">{rows.map((row, index) => <li key={`${row.name}-${index}`} className={row.you ? 'you' : undefined}>
        <span className={`ah-place p${index + 1}`}>{index + 1}</span><Avatar look={row.look} size={32} />
        <span className="ah-board-name"><strong>{row.you ? t('youName', { name: row.name }) : row.name}</strong>{row.sub && <small>{row.sub}</small>}</span>
        <span className="ah-board-value">{row.value}</span>
      </li>)}</ol>}
  </div>;
}
