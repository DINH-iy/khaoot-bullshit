import { useState } from 'react';
import { Icon } from '../presentation/icons.js';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import './phone-connection.css';

/** How a phone's connection is doing (page 53, 41–43): good, slow (still connected), or gone and trying again. */
export type Quality = 'good' | 'slow' | 'lost';
export type ConnectionInfo = { quality: Quality; ms: number | null; dropped: number; savedAt: number | null; busy: boolean; kept: boolean; onReconnect: () => void;
  /** This phone plays on the simpler map (page 56); `retry`: getting the real one can be tried again. */ simpleMap?: { retry: (() => void) | null } | undefined };

const NAME: Record<Quality, TextKeyOf<'room'>> = { good: 'connGood', slow: 'connSlow', lost: 'connLost' };

/** Three bars: green all three, orange one (slow), the crossed-out wifi when gone. */
export function ConnectionBars({ quality, size = 24 }: { quality: Quality; size?: number }) {
  if (quality === 'lost') return <Icon name="wifi-off" size={size} className="pc-conn-lost" />;
  const lit = quality === 'good' ? 3 : 1;
  return <svg className={`pc-conn-bars is-${quality}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    {[[3, 15, 6], [9.5, 10, 11], [16, 5, 16]].map(([x, y, h], index) => <rect key={index} x={x} y={y} width={4.6} height={h} rx={1.8} className={index < lit ? 'is-lit' : undefined} />)}
  </svg>;
}

/** The lobby's button for it, at the end of the line (page 53, 40); a tap opens the sheet. */
export function ConnectionButton({ info }: { info: ConnectionInfo }) {
  const [open, setOpen] = useState(false);
  const r = useTexts('room');
  return <div className="pc-conn" role="region" aria-label={r('connection')}>
    <button type="button" className="pc-conn-button" aria-label={r('connLabel', { state: r(NAME[info.quality]) })} aria-haspopup="dialog" onClick={() => setOpen(true)}><ConnectionBars quality={info.quality} /></button>
    {open && <ConnectionSheet info={info} onClose={() => setOpen(false)} />}
  </div>;
}

/**
 * In a round the connection shows only when it is gone (page 53, 14): a small pill under the line, *Reconnecting* with a
 * spinner, that opens the same sheet. Screen readers hear what was kept.
 */
export function ConnectionPill({ info }: { info: ConnectionInfo }) {
  const [open, setOpen] = useState(false);
  const r = useTexts('room'); const g = useTexts('room-gone');
  if (info.quality !== 'lost' && !open) return null;
  return <>
    {info.quality === 'lost' && <button type="button" className="pc-conn-pill" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Icon name="wifi-off" size={22} className="pc-conn-lost" /><span aria-hidden="true">{r('connPill')}</span><span className="pc-conn-spin" aria-hidden="true" />
      <span className="visually-hidden" role="status">{g('offline')} {g(info.kept ? 'offlineKept' : 'offlineSafe')}</span>
    </button>}
    {open && <ConnectionSheet info={info} onClose={() => setOpen(false)} />}
  </>;
}

/** The sheet: a big mark, the state in a word, three tiles (speed, times dropped, last saved) and one button. */
export function ConnectionSheet({ info, onClose }: { info: ConnectionInfo; onClose: () => void }) {
  const r = useTexts('room');
  const name = r(NAME[info.quality]);
  const minutes = info.savedAt === null ? null : Math.floor((Date.now() - info.savedAt) / 60_000);
  const saved = minutes === null ? '–' : minutes < 1 ? r('connJustNow') : r('connMinutes', { count: minutes });
  return <BottomSheet title={r('connLabel', { state: name })} onClose={onClose} headless className="pc-conn-sheet">
    <div className="pc-conn-head">
      <span className={`pc-conn-mark is-${info.quality}`} aria-hidden="true">{info.quality === 'lost' ? <Icon name="wifi-off" size={62} /> : <ConnectionBars quality={info.quality} size={62} />}</span>
      <p className="pc-conn-name" role="status">{info.busy ? r('verifying') : name}</p>
    </div>
    <ul className="pc-conn-tiles">
      <li><Icon name="timer" size={22} /><b>{info.quality === 'lost' || info.ms === null ? '–' : `${info.ms} ms`}</b><span>{r('connSpeed')}</span></li>
      <li><Icon name="refresh-cw" size={22} /><b>{info.dropped}</b><span>{r('connDropped')}</span></li>
      <li><Icon name="check-check" size={22} /><b>{saved}</b><span>{r('connSaved')}</span></li>
    </ul>
    {info.simpleMap && <div className="gr-sheet-row"><Icon name="map" size={22} /><span><b>{translate('getting-ready', 'simplerMap')}</b><small>{translate('getting-ready', 'everyRound')}</small></span>
      {info.simpleMap.retry && <button type="button" onClick={info.simpleMap.retry}><Icon name="refresh-cw" size={16} />{translate('getting-ready', 'tryAgain')}</button>}</div>}
    <button type="button" className={`pc-conn-again${info.quality === 'good' ? '' : ' is-primary'}`} disabled={info.busy} onClick={info.onReconnect}>
      <Icon name="refresh-cw" size={20} />{r(info.quality === 'lost' ? 'connTryNow' : 'connReconnect')}</button>
  </BottomSheet>;
}

/** The state from what the room knows: not connected is gone; three slow answers in a row is slow. */
export function connectionQuality(connected: boolean, slow: boolean): Quality {
  return !connected ? 'lost' : slow ? 'slow' : 'good';
}
export const connectionText = (quality: Quality) => translate('room', NAME[quality]);
