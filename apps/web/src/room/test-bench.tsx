import { DidNotLoadPage } from '../ui/did-not-load.js';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GameIdSchema, RoomSnapshotSchema, formatRoomCode } from '@party/contracts';
import { roomApi } from './api.js';
import { isUnavailablePageError, previewEditorId, replaceWithHome } from '../navigation.js';
import { hostMenuHref, useHostAccess } from '../owner/use-host-access.js';
import { Icon } from '../presentation/icons.js';
import { TryoutControls } from './tryout/controls.js';
import { PhoneDevicePicker, usePhoneDevice } from '../ui/phone-devices.js';
import { useTexts } from '../i18n/texts.js';
import { HOST_TEXTS } from './host.text.js';
import './test-bench.css';

const COUNT_KEY = 'party_bench_phones'; const REAL_KEY = 'party_bench_real';
const MAX_PHONES = 4;
const storedCount = () => { try { const value = Number(localStorage.getItem(COUNT_KEY)); return Number.isInteger(value) && value >= 1 ? Math.min(value, MAX_PHONES) : 2; } catch { return 2; } };

/**
 * Test bench (/?bench=<room>): play a whole game alone on one computer. The host screen on the left, phones on
 * the right, each its own player (Player 1, Player 2…) that joins by itself. Every phone is a frame named after
 * its seat (test-seat.ts), so the server keeps their sign-ins apart. Opening it allows bench phones in the room;
 * with "Real phones can join too" the host screen shows the QR code and room code, so real phones join as well.
 */
export function TestBench({ sessionId }: { sessionId: string }) {
  const [activeId, setActiveId] = useState(() => GameIdSchema.safeParse(new URLSearchParams(location.search).get('tryout')).data ?? sessionId);
  const [loaded, setLoaded] = useState<{ id: string; code: string; tryout: boolean }>();
  const [error, setError] = useState('');
  const benchRoom = loaded?.id === activeId ? loaded : undefined;
  const hostAccess = useHostAccess({ enabled: benchRoom?.tryout === true, refreshOnFocus: true });
  const hostHref = hostMenuHref(hostAccess?.role);
  const t = useTexts(HOST_TEXTS);
  const editorId = previewEditorId(location.search);
  // Opened by “Try this question”: the host screen starts the game once every bench phone is in (once per room).
  const [autoStart] = useState(() => new URLSearchParams(location.search).get('start') === '1');
  const changeRoom = (id: string) => {
    const url = new URL(location.href);
    if (id === sessionId) url.searchParams.delete('tryout');
    else url.searchParams.set('tryout', id);
    history.replaceState(history.state, '', url);
    setActiveId(id);
  };
  const [count, setCount] = useState(storedCount);
  // Real phones next to the virtual ones: the host screen shows the QR code and room code again.
  const [real, setReal] = useState(() => { try { return localStorage.getItem(REAL_KEY) === '1'; } catch { return false; } });
  const changeReal = (next: boolean) => { setReal(next); try { localStorage.setItem(REAL_KEY, next ? '1' : '0'); } catch { /* this visit only */ } };
  // A frame reloads when its key changes (one counter per phone).
  const [reloads, setReloads] = useState<number[]>(() => Array.from({ length: MAX_PHONES }, () => 0));
  useEffect(() => {
    let current = true;
    setError('');
    // Opening a regular bench lets its phones join. A tryout is created with bench access.
    void roomApi(`/api/rooms/${activeId}`).then(async data => {
      if (!current) return;
      const snapshot = RoomSnapshotSchema.parse(data);
      if (snapshot.role !== 'host' || snapshot.roomClosed || (activeId !== sessionId && !snapshot.tryout)) throw new Error('FORBIDDEN');
      if (!snapshot.settings.testBench) await roomApi(`/api/rooms/${activeId}/settings`, { testBench: true });
      if (current) setLoaded({ id: activeId, code: snapshot.roomCode, tryout: snapshot.tryout === true });
    }).catch(cause => {
      if (!current) return;
      if (isUnavailablePageError(cause)) {
        if (activeId === sessionId) replaceWithHome();
        else changeRoom(sessionId);
      } else setError('The test bench could not be loaded.');
    });
    return () => { current = false; };
  }, [activeId, sessionId]);
  const changeCount = (next: number) => { const value = Math.max(1, Math.min(MAX_PHONES, next)); setCount(value); try { localStorage.setItem(COUNT_KEY, String(value)); } catch { /* this visit only */ } };
  const reload = (index: number) => setReloads(current => current.map((value, at) => at === index ? value + 1 : value));
  if (!benchRoom) return error ? <DidNotLoadPage error={error} /> : null;
  return <main className="bench">
    <header className="bench-bar">
      <p className="bench-title"><strong>Test bench</strong>{benchRoom && <> · room <code>{formatRoomCode(benchRoom.code)}</code></>}</p>
      <p className="bench-hint">The host screen on the left; each phone is its own player and joins by itself. Add or remove phones with − and +.</p>
      {activeId !== sessionId ? <button type="button" className="bench-mode" onClick={() => changeRoom(sessionId)}>Back to test bench</button>
        : editorId ? <a className="bench-mode bench-back" href={`/?edit=${editorId}`} onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          try {
            const opener = window.opener as Window | null;
            if (!opener || opener.closed || new URL(opener.location.href).searchParams.get('edit') !== editorId) return;
            opener.focus();
            event.preventDefault();
            window.close();
          } catch { /* The same-origin editor link also works when its original tab is gone. */ }
        }}><Icon name="arrow-right" turn={180} />{t('backToEditor')}</a>
        : benchRoom.tryout ? hostHref && <a className="bench-mode bench-back" href={hostHref}>{hostAccess?.role === 'owner' ? 'Back to host menu' : 'Back to your games'}</a>
        : <a className="bench-mode bench-back" href={`/?room=${sessionId}`}><Icon name="arrow-right" turn={180} />{t('backToRoom')}</a>}
      {/* Every phone takes the chosen model's screen size (the same choice as the editor's phone previews). */}
      <PhoneDevicePicker className="bench-device" label="Phone model" />
      <label className="bench-real"><input type="checkbox" checked={real} onChange={event => changeReal(event.target.checked)} />Real phones can join too</label>
      <div className="bench-count" role="group" aria-label="Phones">
        <button type="button" className="bench-icon" aria-label="One phone less" disabled={count <= 1} onClick={() => changeCount(count - 1)}><Icon name="minus" /></button>
        <span aria-live="polite">{count} {count === 1 ? 'phone' : 'phones'}</span>
        <button type="button" className="bench-icon" aria-label="One phone more" disabled={count >= MAX_PHONES} onClick={() => changeCount(count + 1)}><Icon name="plus" /></button>
      </div>
    </header>
    {benchRoom?.tryout && <TryoutControls key={`controls:${benchRoom.id}`} sessionId={benchRoom.id} phones={count} />}
    {benchRoom && <div className="bench-stage" key={`frames:${benchRoom.id}`}>
      <iframe key={real ? 'real' : 'bench'} className="bench-host" title="Host screen" src={`/?room=${benchRoom.id}&bench=${real ? 'real' : '1'}${autoStart && activeId === sessionId ? `&autostart=${count}` : ''}`} />
      <div className="bench-phones" data-count={count}>
        {Array.from({ length: count }, (_, index) => <BenchPhone key={index} seat={index + 1} code={benchRoom.code}
          reloadKey={reloads[index] ?? 0} onReload={() => reload(index)} />)}
      </div>
    </div>}
  </main>;
}

function BenchPhone({ seat, code, reloadKey, onReload }: { seat: number; code: string; reloadKey: number; onReload: () => void }) {
  const screen = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [landscape, setLandscape] = useState(false); const [device] = usePhoneDevice();
  const width = landscape ? device.height : device.width;
  const height = landscape ? device.width : device.height;
  useLayoutEffect(() => {
    const wrapper = screen.current;
    if (!wrapper) return;
    const measure = () => setScale(wrapper.clientWidth / width);
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper); measure();
    return () => observer.disconnect();
  }, [width]);
  const name = `Player ${seat}`;
  return <figure className={`bench-phone${landscape ? ' bench-phone-landscape' : ''}`} style={{ '--phone-ratio': width / height, '--bench-native-width': `${width}px` } as React.CSSProperties} title={device.name}>
    <figcaption><span>{name}</span><div className="bench-phone-actions">
      <button type="button" className="bench-icon bench-orientation" aria-label={`Landscape for ${name}`} aria-pressed={landscape} onClick={() => setLandscape(value => !value)}>Landscape</button>
      <button type="button" className="bench-icon" aria-label={`Reload ${name}`} title="Reload this phone" onClick={onReload}><Icon name="refresh-cw" /></button>
    </div></figcaption>
    <div ref={screen} className="bench-screen" style={{ aspectRatio: `${width} / ${height}` }}>
      <iframe key={reloadKey} name={`party-seat-${seat}`} title={`Phone of ${name}`} style={{ transform: `scale(${scale})`, '--bench-w': `${width}px`, '--bench-h': `${height}px` } as React.CSSProperties} src={`/?code=${code}&name=${encodeURIComponent(name)}`} />
    </div>
  </figure>;
}
