import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { formatRoomCode, type RoomSnapshot } from '@party/contracts';
import { Icon, type IconName } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import type { RoomSettingsPart } from './room-settings.js';
import { SETTINGS_TEXTS } from './room-settings.text.js';
import './room-settings-dialog.css';

const TABS: readonly [RoomSettingsPart, IconName, 'tabGame' | 'tabSound' | 'tabHost' | 'tabWaiting' | 'tabJoining' | 'tabRoom'][] = [
  ['game', 'play', 'tabGame'], ['sound', 'volume-2', 'tabSound'], ['host', 'clock', 'tabHost'], ['waiting', 'gamepad-2', 'tabWaiting'], ['joining', 'door-open', 'tabJoining'], ['room', 'monitor', 'tabRoom'],
];

/**
 * Room settings (boards HostRoomSettings, …Sound, …Host, …Joining, …Room; on a phone HostRoomPhoneSet_*): the six
 * tabs on the left with the room's code, the chosen tab's rows on the right under its name, and a foot that says
 * only this room changes. On a phone a sheet from the bottom with the tabs in a row. Escape, ✕ or outside closes it.
 */
export function RoomSettingsDialog({ state, tab, onTab, onClose, portal, children }: {
  state: RoomSnapshot; tab: RoomSettingsPart; onTab: (tab: RoomSettingsPart) => void; onClose: () => void; portal: HTMLElement | null; children: ReactNode;
}) {
  const t = useTexts(SETTINGS_TEXTS);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const previous = document.activeElement as HTMLElement | null; box.current?.focus(); return () => previous?.focus?.(); }, []);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => { const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey); }, []);
  const name = TABS.find(([key]) => key === tab)![2];
  const dialog = <div className="host-dialog-backdrop rs-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={box} tabIndex={-1} className="host-dialog rs-dialog" role="dialog" aria-modal="true" aria-labelledby="rs-title">
      <nav className="rs-nav" aria-label={t('title')}>
        <h2 id="rs-title">{t('title')}</h2>
        <span className="rs-live">{t('live', { code: formatRoomCode(state.roomCode) })}</span>
        <div className="rs-tabs" role="tablist" aria-orientation="vertical" aria-label={t('title')}>{TABS.map(([key, icon, label]) =>
          <button key={key} type="button" role="tab" id={`rs-tab-${key}`} aria-controls="rs-panel" aria-selected={tab === key} onClick={() => onTab(key)}><Icon name={icon} size={16} /><span>{t(label)}</span></button>)}</div>
      </nav>
      <section className="rs-main">
        <div className="rs-head"><h3>{t(name)}</h3><button type="button" className="rs-close" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={16} /></button></div>
        <div className="rs-body" id="rs-panel" role="tabpanel" aria-labelledby={`rs-tab-${tab}`}>{children}</div>
        <div className="rs-foot"><Icon name="check" size={13} /><span>{t('foot')}</span><span className="rs-esc"><kbd>Esc</kbd> {t('escCloses')}</span></div>
      </section>
    </div>
  </div>;
  return portal ? createPortal(dialog, portal) : dialog;
}
