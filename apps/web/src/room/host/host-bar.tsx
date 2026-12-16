import { useState, type ReactNode } from 'react';
import { formatRoomCode, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { MoreMenu, type MenuItem } from './round-tools.js';

/**
 * The host's top bar (boards LobbyHost, HostRoom): the p. menu, the game and the connection, the room code, and Room
 * settings. `code` is what a tap on the room code does: copy the join link in the lobby, the invite during the game.
 * The heading names the room, for screen readers and for anyone looking for the code.
 */
export function HostBar({ state, menu, stateText, tone, code, onSettings, onScreen, connection, children }: {
  state: RoomSnapshot; connection?: ReactNode; menu: readonly MenuItem[]; stateText: string; tone: 'ok' | 'warn';
  code: { title: string; run: () => Promise<void> | void; copy?: boolean }; onSettings: () => void; onScreen?: (() => void) | undefined; children?: ReactNode;
}) {
  const t = useTexts('host-room');
  const room = formatRoomCode(state.roomCode);
  const [copied, setCopied] = useState(false);
  // On a phone the title says where the round is: “Music Mayhem · 4 of 8” (board HostRoomPhone).
  const part = state.view.status !== 'LOBBY' ? state.view.stage?.part : undefined;
  return <header className="hr-bar">
    <h1 className="visually-hidden">{t('room')} {room}</h1>
    <MoreMenu items={menu} label={t('gameMenu')}><span className="hr-brand" aria-hidden="true">p.</span><Icon name="chevron-down" size={14} /><span className="visually-hidden">{t('gameMenu')}</span></MoreMenu>
    <span className="hr-title"><span className="hr-title-name">{state.view.title}{part && <span className="hr-phone-only"> · {t('partShort', { part: part.index, count: part.count })}</span>}</span>
      <span className="hr-title-state">{connection ? <span className="hr-conn-menu">{connection}</span> : <span className={`hr-conn is-${tone}`} aria-hidden="true" />}{stateText}<span className="hr-phone-only"> · {room}</span></span></span>
    <span className="hr-grow" />
    <button type="button" className="hr-room-code" title={copied ? t('copied') : code.title} onClick={() => {
      void Promise.resolve(code.run()).then(() => { if (code.copy) { setCopied(true); setTimeout(() => setCopied(false), 1600); } }).catch(() => undefined);
    }}>{t('room')} <strong>{room}</strong>{code.copy && <Icon name={copied ? 'check' : 'copy'} size={14} />}</button>
    {code.copy && <span className="visually-hidden" role="status">{copied ? t('copied') : ''}</span>}
    {/* No shared screen connected (owner, 15 Dec 2026: a closed screen tab could not be found again): one tap to open it. */}
    {onScreen && !state.displayConnected && <button type="button" className="hr-ghost hr-screen-button" onClick={onScreen}><Icon name="tv" size={16} /><span>{t('openScreenBar')}</span></button>}
    {children}
    <button type="button" className="hr-ghost hr-settings-button" aria-label={t('roomSettings')} onClick={onSettings}><Icon name="settings" size={16} /><span aria-hidden="true">{t('roomSettings')}</span></button>
  </header>;
}
