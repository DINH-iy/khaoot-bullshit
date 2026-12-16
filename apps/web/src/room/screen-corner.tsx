import { useEffect, useState } from 'react';
import { formatRoomCode } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { BigCode, JoinQr } from './join-qr.js';
import './screen-corner.css';

/**
 * The shared screen's own two buttons (owner, 15 Dec 2026): full screen, and the join QR over the game. They show while
 * the mouse moves (and while the QR is open) and fade after three seconds, so a TV left alone shows only the game.
 * Not inside a frame (the editor's Game preview, the test bench): those have their own controls.
 */
export function ScreenCorner({ roomCode }: { roomCode: string }) {
  const t = useTexts('room');
  const [awake, setAwake] = useState(false);
  const [qr, setQr] = useState(false);
  const [full, setFull] = useState(() => Boolean(document.fullscreenElement));
  const framed = window.self !== window.top;
  useEffect(() => {
    if (framed) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => { setAwake(true); clearTimeout(timer); timer = setTimeout(() => setAwake(false), 3000); };
    const changed = () => setFull(Boolean(document.fullscreenElement));
    const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') setQr(false); };
    window.addEventListener('pointermove', wake); window.addEventListener('pointerdown', wake); document.addEventListener('fullscreenchange', changed); window.addEventListener('keydown', keys);
    return () => { clearTimeout(timer); window.removeEventListener('pointermove', wake); window.removeEventListener('pointerdown', wake); document.removeEventListener('fullscreenchange', changed); window.removeEventListener('keydown', keys); };
  }, [framed]);
  if (framed) return null;
  const toggleFull = () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); else void document.documentElement.requestFullscreen?.().catch(() => undefined); };
  return <>
    <div className={`screen-corner${awake || qr ? ' is-awake' : ''}`}>
      <button type="button" aria-pressed={qr} onClick={() => setQr(!qr)} title={t(qr ? 'hideQr' : 'showQr')}><Icon name="scan" size={18} /><span>{t(qr ? 'hideQr' : 'showQr')}</span></button>
      {document.fullscreenEnabled && <button type="button" onClick={toggleFull} title={t(full ? 'leaveFullScreen' : 'fullScreen')}>
        <Icon name={full ? 'minimize-2' : 'maximize-2'} size={18} /><span>{t(full ? 'leaveFullScreen' : 'fullScreen')}</span></button>}
    </div>
    {qr && <div className="screen-qr" role="dialog" aria-label={t('joinThisRoom', { code: formatRoomCode(roomCode) })} onClick={() => setQr(false)}>
      <div className="screen-qr-card" onClick={event => event.stopPropagation()}>
        <JoinQr origin={location.origin} roomCode={roomCode} link={false} />
        <div className="screen-qr-words"><p>{location.host}</p><BigCode roomCode={roomCode} copy={false} /></div>
        <button type="button" className="screen-qr-close" aria-label={t('hideQr')} onClick={() => setQr(false)}><Icon name="x" size={18} /></button>
      </div>
    </div>}
  </>;
}
