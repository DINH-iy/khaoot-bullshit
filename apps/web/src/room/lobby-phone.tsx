import type { CSSProperties, ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { useText } from '../presentation/look.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { PhoneMenuIcon } from '../room-extras/phone-menu-icon.js';
import { PLAYABLE_SIDE_GAMES, sideGameShortName, type SideGame } from '../side-games/side-games.js';
import { phoneSheets } from '../room-extras/phone-line.js';
import { quickPicks, readSideHistory } from '../side-games/side-history.js';
import { stackFaces } from '../ui/faces.js';
import { ReadyRing } from '../getting-ready/ring.js';
import { NO_SIGNAL, type ReadySignal } from '../getting-ready/signal.js';
import { LobbyPhotos } from '../minigames/where-in-the-world/lobby-photos.js';
const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);

type Player = RoomSnapshot['players'][number];

/** The side games' own colours for their tiles (page 53, 40), the same in every style; the style's icons in them. */
const GAME_TINT: Record<SideGame, string> = { slots: '#FB7185', blackjack: '#94A3B8', 'red-or-black-roulette': '#EAB308', 'heads-or-tails': '#FACC15', packs: '#A78BFA', board: '#38BDF8' };

/**
 * The player's phone in the lobby (page 53, 40): you, big, with your look one tap away; your name; waiting for the host;
 * who else is here; your side games as four icons (the last three you played, and all). The line at the top (the game's
 * name, the room code and your connection) is the room's (phone-connection.tsx). Colours, fonts and shapes from the style.
 * A maker's own lobby texts (Look › Texts) stay: their title in place of your name, their line in place of “Waiting for the host”.
 */
export function PlayerLobby({ state, me, signal = NO_SIGNAL, onChangeLook, onOpenGames }: { state: RoomSnapshot; me: Player; signal?: ReadySignal; onChangeLook: () => void; onOpenGames: (game: SideGame | null) => void }) {
  const t = useText();
  const { sideGames } = state.settings;
  const { shown } = stackFaces(state.players, 5);
  const count = state.players.length;
  const own = (key: 'lobby.playerTitle' | 'lobby.playerText') => state.view.presentation.texts?.[key];
  const title = own('lobby.playerTitle') ? t('lobby.playerTitle', { name: me.displayName }) : me.displayName;
  const waiting = own('lobby.playerText') ? t('lobby.playerText') : r('waitingHost');
  // Getting ready (page 56): the ring around your face, and this line says what happens; then the waiting line is back.
  const ring = signal.kind === 'loading' || signal.kind === 'slow' || signal.kind === 'ready'; const ready = signal.kind === 'ready';
  const line = signal.kind === 'none' ? waiting : signal.lost ? translate('getting-ready', 'reconnecting')
    : translate('getting-ready', ({ loading: 'gettingMap', slow: 'slow', ready: 'ready', simple: 'simple' } as const)[signal.kind]);
  return <>
    <div className="lobby-me">
      <span className="lobby-me-face">
        {ring && <span className={`gr-face${signal.lost ? ' is-lost' : ''}${signal.leaving ? ' is-leaving' : ''}`} aria-hidden="true"><ReadyRing size={194} thickness={6} share={signal.share} done={ready} /></span>}
        <Avatar look={me.look} size={176} />
        <button type="button" className="lobby-me-edit" aria-label={t('players.changeLook')} title={t('players.changeLook')} onClick={onChangeLook}><Icon name="pencil" size={21} /></button>
        {ready && <span className={`gr-face${signal.leaving ? ' is-leaving' : ''}`} aria-hidden="true"><span className="gr-tick"><Icon name="check" size={27} /></span></span>}
      </span>
      <h2 id="lobby-heading">{title}</h2>
      <span className="lobby-dots" aria-hidden="true"><span /><span /><span /></span>
      <p className="lobby-wait" role="status">{line}</p>
      <button type="button" className="lobby-here" onClick={() => phoneSheets.open('players')}>
        {shown.length > 0 && <span className="lobby-faces" aria-hidden="true">{shown.map(player => <Avatar key={player.id} look={player.look} size={34} />)}</span>}
        <span aria-hidden="true">{r('hereCount', { count })}</span><span className="visually-hidden">{count === 1 ? r('playersHereOne') : r('playersHere', { count })}</span>
      </button>
    </div>
    {state.view.geoPhotos && <LobbyPhotos sessionId={state.view.sessionId} photos={state.view.geoPhotos} />}
    {sideGames && <YourGames state={state} onOpenGames={onOpenGames} />}
  </>;
}

function YourGames({ state, onOpenGames }: { state: RoomSnapshot; onOpenGames: (game: SideGame | null) => void }) {
  const games = PLAYABLE_SIDE_GAMES.map(entry => entry.key);
  const picks = quickPicks(games, readSideHistory());
  const icons = state.view.presentation.phoneMenuIcons;
  const tile = (key: string, label: string, tint: string, icon: ReactNode, onClick: () => void, name?: string) => <li key={key}><button type="button" onClick={onClick} aria-label={name}>
    <span className="lobby-game-icon" aria-hidden="true" style={{ '--tint': tint } as CSSProperties}>{icon}</span><span className="lobby-game-name">{label}</span></button></li>;
  return <nav className="lobby-games" aria-label={r('yourGames')}><ul>
    {picks.map(pick => { const entry = PLAYABLE_SIDE_GAMES.find(game => game.key === pick.game)!;
      return tile(pick.game, sideGameShortName(pick.game), GAME_TINT[pick.game], <PhoneMenuIcon action={entry.icon} icons={icons} />, () => onOpenGames(pick.game)); })}
    {tile('all', r('allShort'), '#A78BFA', <Icon name="layout-grid" size={32} />, () => onOpenGames(null), r('allGames', { count: games.length }))}
  </ul></nav>;
}
