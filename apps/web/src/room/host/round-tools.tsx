import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { HOST_ROOM_TEXTS } from './host-room.text.js';

/** A small panel that opens above its button and closes on Escape or a click outside (boards HostRoomTime, HostRoomClosed). */
export function useAnchored() {
  const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key, true); };
  }, [open]);
  return { open, setOpen, box };
}

/** “0:14”, “1:05”: the clock in the time box. */
export const clockText = (ms: number) => { const seconds = Math.ceil(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };
/** The quick time button's words: “30 s”, “1 min”, “1:30”. */
export const quickTime = (seconds: number) => seconds < 60 ? `${seconds} s` : seconds % 60 === 0 ? `${seconds / 60} min` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export type TimerChange = { kind: 'add'; ms: number } | { kind: 'set'; ms: number } | { kind: 'clear' };

/**
 * The time box (board HostRoom): the clock, the quick time button and *Set…*, which opens *Time left* with four quick
 * choices, the seconds to set and *Remove the time limit*. `remaining` null: the round has no clock (only *Set…*).
 */
export function TimeBox({ remaining, quickSeconds, canChange, disabled, onTimer, openSignal }: {
  remaining: number | null; quickSeconds: number; canChange: boolean; disabled: boolean; onTimer: (change: TimerChange) => void; openSignal?: number;
}) {
  const t = useTexts(HOST_ROOM_TEXTS); const { open, setOpen, box } = useAnchored();
  const [seconds, setSeconds] = useState('45'); const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (openSignal && canChange) setOpen(true); }, [openSignal]);
  useEffect(() => { if (open) input.current?.select(); }, [open]);
  const valid = /^\d{1,4}$/.test(seconds) && Number(seconds) >= 1 && Number(seconds) <= 3600;
  const ending = remaining !== null && remaining > 0 && remaining <= 5000;
  const run = (change: TimerChange) => { onTimer(change); setOpen(false); };
  return <div ref={box} className="hr-anchor">
    <span className="hr-time">
      <span className={`hr-time-clock${ending ? ' is-ending' : ''}${remaining === null ? ' is-none' : ''}`} role="timer" aria-label={t('timeLeft')}>{remaining === null ? '–:––' : clockText(remaining)}</span>
      {remaining !== null && <button type="button" className="hr-ghost" disabled={disabled || !canChange} title={t('addTimeTitle', { time: quickTime(quickSeconds) })}
        onClick={() => onTimer({ kind: 'add', ms: quickSeconds * 1000 })}>{t('addTime', { time: quickTime(quickSeconds) })}</button>}
      <button type="button" className="hr-ghost" disabled={disabled || !canChange} aria-haspopup="dialog" aria-expanded={open} title={t('setTimeTitle')} onClick={() => setOpen(!open)}>{t('setTime')}</button>
    </span>
    {open && <div className="hr-pop hr-time-pop" role="dialog" aria-label={t('timeLeft')}>
      <span className="hr-pop-title">{t('timeLeft')}</span>
      <div className="hr-time-chips">
        {remaining !== null && <><button type="button" disabled={disabled} onClick={() => run({ kind: 'add', ms: 10_000 })}>+10 s</button>
          <button type="button" disabled={disabled} onClick={() => run({ kind: 'add', ms: 30_000 })}>+30 s</button>
          <button type="button" disabled={disabled} onClick={() => run({ kind: 'add', ms: 60_000 })}>+1 min</button></>}
        <button type="button" disabled={disabled} onClick={() => run({ kind: 'set', ms: 30_000 })}>0:30</button>
      </div>
      <form className="hr-time-set" onSubmit={event => { event.preventDefault(); if (valid) run({ kind: 'set', ms: Number(seconds) * 1000 }); }}>
        <label className="hr-time-field"><input ref={input} type="text" inputMode="numeric" aria-label={t('seconds')} value={seconds} onChange={event => setSeconds(event.target.value.replace(/\D/g, '').slice(0, 4))} /><span aria-hidden="true">s</span></label>
        <button type="submit" className="hr-ink" disabled={disabled || !valid}>{t('set')}</button>
      </form>
      {remaining !== null && <button type="button" className="hr-ghost hr-pop-quiet" disabled={disabled} onClick={() => run({ kind: 'clear' })}>{t('removeLimit')}</button>}
    </div>}
  </div>;
}

export interface MenuItem { key: string; label: string; icon: IconName; run: () => void; kbd?: string; separated?: boolean; disabled?: boolean; danger?: boolean }

/** *More* (board HostRoomClosed): the round's less frequent tools as a menu above the button. */
export function MoreMenu({ items, label, children, head }: { items: readonly MenuItem[]; label?: string; children?: ReactNode; head?: ReactNode }) {
  const t = useTexts(HOST_ROOM_TEXTS); const { open, setOpen, box } = useAnchored();
  if (!items.length) return null;
  // On a phone the menu is a sheet from the bottom over a scrim (board HostRoomPhoneTools); a tap on the scrim closes it.
  return <>{open && <span className="hr-sheet-scrim" aria-hidden="true" />}<div ref={box} className="hr-anchor">
    <button type="button" className="hr-button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{children ?? label ?? t('more')}</button>
    {open && <div className="hr-pop hr-menu" role="menu" aria-label={t('moreTools')} onClick={event => { if ((event.target as HTMLElement).closest('.hr-menu-head button')) setOpen(false); }}>
      {head && <div className="hr-menu-head" role="none">{head}</div>}
      {items.map(item => <div key={item.key} role="none">{item.separated && <span className="hr-menu-sep" aria-hidden="true" />}
        <button type="button" role="menuitem" className={item.danger ? 'is-danger' : undefined} disabled={item.disabled} onClick={() => { setOpen(false); item.run(); }}>
          <Icon name={item.icon} size={15} /><span>{item.label}</span>{item.kbd && <kbd>{item.kbd}</kbd>}</button></div>)}
    </div>}
  </div></>;
}
