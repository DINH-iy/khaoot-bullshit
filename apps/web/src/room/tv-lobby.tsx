import type { CSSProperties, Ref } from 'react';
import { formatRoomCode, type MediaReady, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { JoinQr } from './join-qr.js';
import { LobbySeats } from './lobby-seats.js';
import { ReadyRing } from '../getting-ready/ring.js';
import type { ReadySignal } from '../getting-ready/signal.js';
import './tv-lobby.css';

// The shared screen's lobby (canvas page 15, boards Lobby, LobbyTv18, LobbyTv30, LobbyTv120). English only for now.

/**
 * How to join on the left (the game, *Join on your phone*, a card with the QR, the address and the code, the song at
 * the bottom); who is in on the right: round seats that fill up, smaller from 13 and 21 players, a wall of names past 30.
 */
export function TvLobby({ state, signal, media, listRef }: { state: RoomSnapshot; signal?: ReadySignal; media?: MediaReady | null; listRef?: Ref<HTMLUListElement> | undefined }) {
  const t = useTexts('tv-lobby');
  const count = state.players.length;
  const song = state.settings.music !== false ? state.view.music?.playlist[0]?.title : undefined;
  // The game's own files loading ahead (load-game-media.ts) use the same ring, once the map's are not showing.
  const mapShown = signal && (signal.kind === 'loading' || signal.kind === 'ready');
  const mediaShare = !mapShown && media && media.total > 0 && media.done + media.failed < media.total ? (media.done + media.failed) / media.total : null;
  return <section className={`tv-lobby${count > 20 ? ' is-narrow' : ''}`} aria-labelledby="lobby-heading">
    <div className="tv-join">
      {/* Getting ready (page 56): a small ring behind the name, no words; slow or not worked: nothing. */}
      {signal && (signal.kind === 'loading' || signal.kind === 'ready') ? <p className={`tv-game gr-name${signal.leaving ? ' is-leaving' : ''}`}>{state.view.title}
        {signal.kind === 'ready' ? <span className="gr-tick" aria-hidden="true"><Icon name="check" size={14} /></span> : <ReadyRing size={24} thickness={4} share={signal.share} />}</p>
        : mediaShare !== null ? <p className="tv-game gr-name">{state.view.title}<ReadyRing size={24} thickness={4} share={mediaShare} /></p>
        : <p className="tv-game">{state.view.title}</p>}
      <h2 id="lobby-heading" className="tv-join-title">{t('join')}</h2>
      <div className="tv-join-card">
        <span className="tv-qr"><JoinQr origin={location.origin} roomCode={state.roomCode} link={false} copy={false} /></span>
        <span className="tv-join-text"><span>{t('scan')}</span><strong className="tv-host" style={{ '--chars': location.host.length } as CSSProperties}>{location.host}</strong><span className="tv-enter">{t('enter')}</span>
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
