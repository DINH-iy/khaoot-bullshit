import type { RoomSnapshot } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { useText } from '../presentation/look.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { PhoneMenuIcon } from '../room-extras/phone-menu-icon.js';
import { PLAYABLE_SIDE_GAMES, sideGameName, type SideGame } from '../side-games/side-games.js';
import { quickPicks, readSideHistory } from '../side-games/side-history.js';
import { useSideWallet } from '../side-games/use-side-wallet.js';
import { stackFaces } from '../ui/faces.js';
import { LobbyPhotos } from '../minigames/where-in-the-world/lobby-photos.js';
const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);

type Player = RoomSnapshot['players'][number];

/**
 * The player's phone in the lobby (canvas page 15, boards LobbyPhone and LobbyPhoneClean): you, big, with your look one
 * tap away; who else is here; and your side games while you wait (three quick picks from this phone's history, all
 * games, your chips). Colours, fonts and shapes come from the game's style.
 */
export function PlayerLobby({ state, me, onChangeLook, onOpenGames }: { state: RoomSnapshot; me: Player; onChangeLook: () => void; onOpenGames: (game: SideGame | null) => void }) {
  const t = useText();
  const { sideGames, chips } = state.settings;
  // Everyone in the room, you included: 5 faces + “+4” = 9 players, as on the board.
  const { shown, more } = stackFaces(state.players, 5);
  const count = state.players.length;
  // Inside the room's lobby section (which carries the lobby-phone class and the heading's label).
  return <>
    <div className="lobby-me">
      <span className="lobby-me-face">
        <Avatar look={me.look} size={104} />
        <button type="button" className="lobby-me-edit" aria-label={t('players.changeLook')} title={t('players.changeLook')} onClick={onChangeLook}><Icon name="pencil" size={16} /></button>
      </span>
      <h2 id="lobby-heading">{t('lobby.playerTitle', { name: me.displayName })}</h2>
      <p>{t('lobby.playerText')}</p>
      <p className="lobby-here">
        {shown.length > 0 && <span className="lobby-faces" aria-hidden="true">{shown.map(player => <Avatar key={player.id} look={player.look} size={22} />)}{more > 0 && <span className="lobby-faces-more">+{more}</span>}</span>}
        {count === 1 ? r('playersHereOne') : r('playersHere', { count })}
      </p>
    </div>
    {state.view.geoPhotos && <LobbyPhotos sessionId={state.view.sessionId} photos={state.view.geoPhotos} />}
    {sideGames && <YourGames state={state} chips={chips} onOpenGames={onOpenGames} />}
  </>;
}

function YourGames({ state, chips, onOpenGames }: { state: RoomSnapshot; chips: boolean; onOpenGames: (game: SideGame | null) => void }) {
  const wallet = useSideWallet(state.view.sessionId, state.selfPlayerId, chips, chips);
  const balance = wallet.wallet?.chips ? wallet.wallet.balance : undefined;
  const games = PLAYABLE_SIDE_GAMES.map(entry => entry.key);
  const picks = quickPicks(games, readSideHistory());
  const icons = state.view.presentation.phoneMenuIcons;
  const reason = (pick: typeof picks[number]) => pick.reason === 'last' ? r('playedLast') : pick.reason === 'most' ? r('mostPlayed', { count: pick.count })
    : pick.reason === 'count' ? r('playedTimes', { count: pick.count }) : r('notPlayed');
  const rest = games.length - picks.length;
  return <div className="lobby-games">
    <div className="lobby-games-head"><h3>{r('yourGames')}</h3>
      {balance !== undefined && <span className="lobby-chips"><Icon name="coins" size={14} />{r('chipsCount', { count: balance.toLocaleString() })}</span>}</div>
    <ul className="lobby-games-grid">
      {picks.map(pick => { const entry = PLAYABLE_SIDE_GAMES.find(game => game.key === pick.game)!;
        return <li key={pick.game}><button type="button" onClick={() => onOpenGames(pick.game)}>
          <span className="lobby-game-icon" aria-hidden="true"><PhoneMenuIcon action={entry.icon} icons={icons} /></span>
          <strong>{sideGameName(pick.game)}</strong><small>{reason(pick)}</small></button></li>; })}
      <li><button type="button" className="lobby-games-all" onClick={() => onOpenGames(null)}>
        <span className="lobby-game-icon" aria-hidden="true">{PLAYABLE_SIDE_GAMES.slice(0, 3).map(entry => <PhoneMenuIcon key={entry.key} action={entry.icon} icons={icons} />)}</span>
        <strong>{r('allGames', { count: games.length })}</strong><small>{rest > 0 ? r('allMore', { count: rest }) : r('allPacks')}</small></button></li>
    </ul>
  </div>;
}
