import type { Ref } from 'react';
import { formatRoomCode, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { defineTexts, useTexts } from '../i18n/texts.js';
import { JoinQr } from './join-qr.js';
import { LobbySeats } from './lobby-seats.js';
import './tv-lobby.css';

// The shared screen's lobby (canvas page 15, boards Lobby, LobbyTv18, LobbyTv30, LobbyTv120). English only for now.
const EN = {
  join: 'Join on your phone', scan: 'Scan, or go to', enter: 'and enter', players: '{count} players', playersOne: '1 player',
  waiting: 'Waiting for the host to start', joined: 'Players who joined',
} as const;
export const TV_LOBBY_TEXTS = defineTexts('tv-lobby', EN, { nl: EN, de: EN, ro: EN });

/**
 * How to join on the left (the game, *Join on your phone*, a card with the QR, the address and the code, the song at
 * the bottom); who is in on the right: round seats that fill up, smaller from 13 and 21 players, a wall of names past 30.
 */
export function TvLobby({ state, listRef }: { state: RoomSnapshot; listRef?: Ref<HTMLUListElement> | undefined }) {
  const t = useTexts(TV_LOBBY_TEXTS);
  const count = state.players.length;
  const song = state.settings.music !== false ? state.view.music?.playlist[0]?.title : undefined;
  return <section className={`tv-lobby${count > 20 ? ' is-narrow' : ''}`} aria-labelledby="lobby-heading">
    <div className="tv-join">
      <p className="tv-game">{state.view.title}</p>
      <h2 id="lobby-heading" className="tv-join-title">{t('join')}</h2>
      <div className="tv-join-card">
        <span className="tv-qr"><JoinQr origin={location.origin} roomCode={state.roomCode} link={false} copy={false} /></span>
        <span className="tv-join-text"><span>{t('scan')}</span><strong className="tv-host">{location.host}</strong><span className="tv-enter">{t('enter')}</span>
          <strong className="tv-code">{formatRoomCode(state.roomCode)}</strong></span>
      </div>
      <span className="tv-grow" />
      {song && <p className="tv-song"><Icon name="music" size={20} />{song}</p>}
    </div>
    <div className="tv-seats">
      <p className="tv-seats-head"><strong>{t(count === 1 ? 'playersOne' : 'players', { count })}</strong><span>{t('waiting')}</span></p>
      <LobbySeats players={state.players} {...(listRef ? { listRef } : {})} label={t('joined')} />
    </div>
  </section>;
}
