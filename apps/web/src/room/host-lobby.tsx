import type { ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { defineTexts, useTexts } from '../i18n/texts.js';
import { BigCode, CopyIcon, JoinQr, publicJoinUrl } from './join-qr.js';
import './host-lobby.css';

// The host's lobby (canvas page 15, boards LobbyHost, LobbyHostRequest, LobbyHost30): the players on the left; on
// the right the big Start, what is ready, and how to invite. English only for now (OPEN_POINTS.md §15).
const EN = {
  checks: 'Before you start', screenOn: 'Shared screen connected', screenOnSub: 'The TV shows the game', screenOff: 'No shared screen yet', screenOffSub: 'This screen plays the sound until one is open', openScreen: 'Open',
  musicOn: 'Music plays', musicOff: 'Music is off', musicSub: 'Change it in the music controls below', away: '{name} is reconnecting', awayMany: '{count} players are reconnecting', awaySub: 'You can start; they rejoin mid-game',
  sideOn: 'Side games on, for fun', sideChips: 'Side games on, with chips', sideOff: 'Side games off', noChips: 'No chips', withChips: 'Bets and a leaderboard (play money)', sideOffSub: 'Phones wait without games', change: 'Change',
  nobody: 'Nobody has joined yet', nobodySub: 'Share the code or the QR', invite: 'Invite players', code: '{host} · code', copyLink: 'Copy join link', bench: 'Test with virtual phones',
  setGame: 'During the game', setSound: 'Sounds & music', setHost: 'Host tools', setWaiting: 'While waiting', setJoining: 'Joining & invite', setRoom: 'This room', setFoot: 'Only this room changes. The game’s own starting values are in the editor’s Game settings.',
  inLobby: 'In the lobby', copyJoin: 'Copy the join link', players: 'Players · {count}', addPeople: 'Add people who played before', addPeopleShort: 'Add people', hidePeople: 'Hide people who played before',
  startFirst: '{players} · first: {name}', space: 'Space', waitingTitle: 'Phones while waiting', sideGames: 'Side games', sideGamesSub: 'Slots, blackjack, packs, challenges', withChipsTitle: 'With chips',
  stPhone: 'Phone', stAway: 'Reconnecting…', stNew: 'Just joined', manage: 'Manage {name}', musicLine: '{track} · {volume}%', musicLineOff: 'Turn it on in Room settings', screenName: 'The TV shows the game',
  codeShare: 'Room code · tap to share', playersCount: '{count} players', playersOne: '1 player', requestsOne: '1 request', requestsN: '{count} requests', close: 'Close', settingFailed: 'The setting could not be changed. Try again.',
  startSubOne: '1 player', startSub: '{count} players', hint: 'New players pop in here as they join. A dot turns amber while someone’s phone reconnects.',
} as const;
export const HOST_LOBBY_TEXTS = defineTexts('host-lobby', EN, { nl: EN, de: EN, ro: EN });

function Check({ ok, title, sub, action }: { ok: boolean; title: string; sub: string; action?: ReactNode }) {
  return <li className={ok ? 'ok' : 'warn'}><span className="host-check-mark" aria-hidden="true"><Icon name={ok ? 'check' : 'circle-alert'} size={14} /></span>
    <span className="host-check-text"><strong>{title}</strong><small>{sub}</small></span>{action}</li>;
}

/** What is ready before the game starts: the shared screen, the music, anyone reconnecting, the side games. */
export function HostLobbyChecks({ state, onSettings, onScreen }: { state: RoomSnapshot; onSettings: () => void; onScreen: () => void }) {
  const t = useTexts(HOST_LOBBY_TEXTS);
  const away = state.players.filter(player => !player.connected);
  return <ul className="host-checks" aria-label={t('checks')}>
    {state.players.length === 0 && <Check ok={false} title={t('nobody')} sub={t('nobodySub')} />}
    <Check ok={state.displayConnected === true} title={t(state.displayConnected ? 'screenOn' : 'screenOff')} sub={t(state.displayConnected ? 'screenOnSub' : 'screenOffSub')}
      action={state.displayConnected ? undefined : <button type="button" className="host-check-action" onClick={onScreen}>{t('openScreen')}</button>} />
    {state.view.music && <Check ok={state.settings.music !== false} title={t(state.settings.music !== false ? 'musicOn' : 'musicOff')} sub={t('musicSub')} />}
    {away.length > 0 && <Check ok={false} title={away.length === 1 ? t('away', { name: away[0]!.displayName }) : t('awayMany', { count: away.length })} sub={t('awaySub')} />}
    <Check ok title={t(!state.settings.sideGames ? 'sideOff' : state.settings.chips ? 'sideChips' : 'sideOn')} sub={t(!state.settings.sideGames ? 'sideOffSub' : state.settings.chips ? 'withChips' : 'noChips')}
      action={<button type="button" className="host-check-action" onClick={onSettings}>{t('change')}</button>} />
  </ul>;
}

/** Invite players: a small QR, where to go and the code, and the join link to copy. */
export function HostInviteCard({ state, benchHref }: { state: RoomSnapshot; benchHref: string | undefined }) {
  const t = useTexts(HOST_LOBBY_TEXTS); const url = publicJoinUrl(location.origin, state.roomCode);
  return <section className="host-invite" aria-labelledby="host-invite-heading"><h3 id="host-invite-heading">{t('invite')}</h3>
    <div className="host-invite-row"><JoinQr origin={location.origin} roomCode={state.roomCode} link={false} copy={false} />
      <div className="host-invite-text"><p>{t('code', { host: location.host })}</p><BigCode roomCode={state.roomCode} copy />
        <span className="host-invite-copy"><CopyIcon text={url} label={t('copyLink')} icon="link" /><span aria-hidden="true">{t('copyLink')}</span></span></div></div>
    {benchHref && <a className="host-bench" href={benchHref} target="_blank" rel="noreferrer">{t('bench')}<Icon name="external-link" size={13} /></a>}
  </section>;
}
