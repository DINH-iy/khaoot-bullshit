import { DidNotLoadPage } from '../ui/did-not-load.js';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { GameIdSchema, RoomSnapshotSchema, formatRoomCode } from '@party/contracts';
import { roomApi } from './api.js';
import { isUnavailablePageError, previewEditorId, replaceWithHome } from '../navigation.js';
import { hostMenuHref, useHostAccess } from '../owner/use-host-access.js';
import { Icon } from '../presentation/icons.js';
import { TryoutControls } from './tryout/controls.js';
import { PhoneDevicePicker, usePhoneDevice, type PhoneDevice } from '../ui/phone-devices.js';
import { useTexts } from '../i18n/texts.js';
import { BenchQuestions } from './bench-questions.js';
import { seatName, useBenchStart } from './bench-start.js';
import './test-bench.css';

const COUNT_KEY = 'party_bench_phones'; const REAL_KEY = 'party_bench_real';
// No cap worth meeting (board 29: past 4 the phones column scrolls); 99 is what a seat name can hold (test-seat.ts, server rooms/test-seats.ts).
export const MAX_BENCH_PHONES = 99;
const storedCount = () => { try { const value = Number(localStorage.getItem(COUNT_KEY)); return Number.isInteger(value) && value >= 1 ? Math.min(value, MAX_BENCH_PHONES) : 2; } catch { return 2; } };
// The host screen is the host room at its own size (board HostRoom, 1440 × 900), scaled to fit.
const HOST_W = 1440; const HOST_H = 900;
// A tryout's shared screen is the TV at 16:9 (boards Tryout_tap, Tryout_pool), drawn at the editor preview's size.
const SCREEN_W = 1440; const SCREEN_H = 810;
const FRAME_KEY = 'party_tryout_frame';

/**
 * Test bench (/?bench=<room>, boards Bench_4 and Bench_2dark): play a whole game alone on one computer. The host
 * screen on the left, phones on the right, each its own player (Player 1, Player 2…) that joins by itself. Every phone
 * is a frame named after its seat (test-seat.ts), so the server keeps their sign-ins apart. Opening it allows bench
 * phones in the room; with "Real phones too" the host screen shows the QR code and room code, so real phones join as
 * well. In a practice room the bar also goes to any question (bench-questions.tsx).
 */
export function TestBench({ sessionId }: { sessionId: string }) {
  const [activeId, setActiveId] = useState(() => GameIdSchema.safeParse(new URLSearchParams(location.search).get('tryout')).data ?? sessionId);
  const [loaded, setLoaded] = useState<{ id: string; code: string; tryout: boolean; title: string }>();
  const [error, setError] = useState('');
  const benchRoom = loaded?.id === activeId ? loaded : undefined;
  const hostAccess = useHostAccess({ enabled: benchRoom?.tryout === true, refreshOnFocus: true });
  const hostHref = hostMenuHref(hostAccess?.role);
  const t = useTexts('host');
  const editorId = previewEditorId(location.search);
  // Opened by “Try this question”: the bench joins its phones and starts the room (at that question, `at` and
  // `atStage`, when the room holds the whole game) before it shows them, so there is no lobby (bench-start.ts).
  const [autoStart] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get('start') === '1' ? { at: params.get('at'), stage: params.get('atStage') } : null;
  });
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
  // A frame reloads when its key changes (one counter per seat, for any number of phones).
  const [reloads, setReloads] = useState<Record<number, number>>({});
  useEffect(() => {
    let current = true;
    setError('');
    // Opening a regular bench lets its phones join. A tryout is created with bench access.
    void roomApi(`/api/rooms/${activeId}`).then(async data => {
      if (!current) return;
      const snapshot = RoomSnapshotSchema.parse(data);
      if (snapshot.role !== 'host' || snapshot.roomClosed || (activeId !== sessionId && !snapshot.tryout)) throw new Error('FORBIDDEN');
      if (!snapshot.settings.testBench) await roomApi(`/api/rooms/${activeId}/settings`, { testBench: true });
      if (current) setLoaded({ id: activeId, code: snapshot.roomCode, tryout: snapshot.tryout === true, title: snapshot.view.title });
    }).catch(cause => {
      if (!current) return;
      if (isUnavailablePageError(cause)) {
        if (activeId === sessionId) replaceWithHome();
        else changeRoom(sessionId);
      } else setError('The test bench could not be loaded.');
    });
    return () => { current = false; };
  }, [activeId, sessionId]);
  const changeCount = (next: number) => { const value = Math.max(1, Math.min(MAX_BENCH_PHONES, next)); setCount(value); try { localStorage.setItem(COUNT_KEY, String(value)); } catch { /* this visit only */ } };
  const reload = (seat: number) => setReloads(current => ({ ...current, [seat]: (current[seat] ?? 0) + 1 }));
  const [device] = usePhoneDevice();
  const stage = useRef<HTMLDivElement>(null);
  // A tryout shows the shared screen by default (owner, 21 Dec 2026), with a switch to the host screen.
  const tr = useTexts('tryout');
  const [frame, setFrame] = useState<'screen' | 'host'>(() => { try { return localStorage.getItem(FRAME_KEY) === 'host' ? 'host' : 'screen'; } catch { return 'screen'; } });
  const changeFrame = (next: 'screen' | 'host') => { setFrame(next); try { localStorage.setItem(FRAME_KEY, next); } catch { /* this visit only */ } };
  const tv = benchRoom?.tryout === true && frame === 'screen';
  const display = useDisplayLink(tv ? benchRoom?.id : undefined);
  const fit = useBenchFit(stage, count, device, benchRoom ? `${benchRoom.id}:${benchRoom.tryout === true}` : null, tv ? SCREEN_W / SCREEN_H : HOST_W / HOST_H);
  const started = useBenchStart(benchRoom && activeId === sessionId ? benchRoom.id : undefined, benchRoom?.code, count, activeId === sessionId ? autoStart : null);
  if (!benchRoom) return error ? <DidNotLoadPage error={error} /> : null;
  const back = activeId !== sessionId ? <button type="button" className="bench-btn ui-press" onClick={() => changeRoom(sessionId)}><Icon name="chevron-left" size={14} />Back to test bench</button>
    : editorId ? <a className="bench-btn ui-press" href={`/?edit=${editorId}`} onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      try {
        const opener = window.opener as Window | null;
        if (!opener || opener.closed || new URL(opener.location.href).searchParams.get('edit') !== editorId) return;
        opener.focus();
        event.preventDefault();
        window.close();
      } catch { /* The same-origin editor link also works when its original tab is gone. */ }
    }}><Icon name="chevron-left" size={14} />{t('backToEditor')}</a>
    : benchRoom.tryout ? hostHref && <a className="bench-btn ui-press" href={hostHref}><Icon name="chevron-left" size={14} />{hostAccess?.role === 'owner' ? 'Back to host menu' : 'Back to your games'}</a>
    : <a className="bench-btn ui-press" href={`/?room=${sessionId}`}><Icon name="chevron-left" size={14} />{t('backToRoom')}</a>;
  return <main className="bench">
    <header className="bench-bar">
      {back}
      <span className="bench-rule" aria-hidden="true" />
      <h1 className="bench-title">{benchRoom.tryout ? tr('title') : `Test bench · ${benchRoom.title}`}</h1>
      <code className="bench-code" aria-label={`Room code ${formatRoomCode(benchRoom.code)}`}>{formatRoomCode(benchRoom.code)}</code>
      {!benchRoom.tryout && <BenchQuestions key={`questions:${benchRoom.id}`} sessionId={benchRoom.id} />}
      <span className="bench-grow" />
      {/* Every phone takes the chosen model's screen size (the same choice as the editor's phone previews). */}
      <label className="bench-device"><span className="bench-label">Phone model</span><PhoneDevicePicker label="Phone model" sizes /></label>
      <button type="button" role="switch" aria-checked={real} className="bench-real ui-press" onClick={() => changeReal(!real)}><span className="bench-switch" aria-hidden="true"><span /></span>Real phones too</button>
      <div className="bench-count" role="group" aria-label="Phones">
        <button type="button" className="bench-ico ui-press" aria-label="One phone less" disabled={count <= 1} onClick={() => changeCount(count - 1)}><Icon name="minus" size={14} /></button>
        <span aria-live="polite">{count} {count === 1 ? 'phone' : 'phones'}</span>
        <button type="button" className="bench-ico ui-press" aria-label="One phone more" disabled={count >= MAX_BENCH_PHONES} onClick={() => changeCount(count + 1)}><Icon name="plus" size={14} /></button>
      </div>
    </header>
    {benchRoom.tryout && <TryoutControls key={`controls:${benchRoom.id}`} sessionId={benchRoom.id} phones={count} />}
    <div ref={stage} className="bench-stage" key={`frames:${benchRoom.id}`} data-stacked={fit.stacked || undefined}
      style={{ '--bench-host-w': `${fit.hostW}px`, '--bench-phone-w': `${fit.phoneW}px`, '--bench-cols': fit.cols } as CSSProperties}>
      {!started ? <p className="bench-starting" role="status"><span className="bench-starting-dot" aria-hidden="true" />Getting the question ready…</p> : <>
      <div className="bench-host-side" role="group" aria-label={tv ? tr('screen') : 'Host screen'}>
        <p className="bench-cap"><span>{tv ? tr('screen') : 'Host screen'}</span><span className="bench-cap-sub">{tv ? tr('screenSub') : 'you, hosting'}</span>
          {benchRoom.tryout && <span className="bench-seg bench-frame-switch" role="radiogroup" aria-label={tr('frameSwitch')}>
            {(['screen', 'host'] as const).map(option => <button key={option} type="button" role="radio" aria-checked={frame === option} className="ui-press"
              onClick={() => changeFrame(option)}>{tr(option === 'screen' ? 'screenShort' : 'hostShort')}</button>)}</span>}</p>
        {tv ? <div className="bench-frame bench-host-frame" style={{ height: Math.round(fit.hostW * SCREEN_H / SCREEN_W) }}>
          {display && <iframe key={display} className="bench-host bench-tv" title="Shared screen" style={{ transform: `scale(${fit.hostW / SCREEN_W})` }} src={display} />}
        </div> : <div className="bench-frame bench-host-frame" style={{ height: Math.round(fit.hostW * HOST_H / HOST_W) }}>
          <iframe key={real ? 'real' : 'bench'} className="bench-host" title="Host screen" style={{ transform: `scale(${fit.hostW / HOST_W})` }}
            src={`/?room=${benchRoom.id}&bench=${real ? 'real' : '1'}`} />
        </div>}
        <p className="bench-hint">{benchRoom.tryout ? tr('hint') : 'Each phone is its own player and joins by itself. Turn on Real phones too to join with your own phone as well.'}</p>
      </div>
      <div className="bench-phones" data-count={count} data-scroll={count > 4 || undefined}>
        {Array.from({ length: count }, (_, index) => <BenchPhone key={index} seat={index + 1} code={benchRoom.code} width={fit.phoneW}
          reloadKey={reloads[index + 1] ?? 0} onReload={() => reload(index + 1)} />)}
      </div></>}
    </div>
  </main>;
}

/**
 * The sizes of the stage's parts (as on the boards): phones in two columns (one for a single phone), sized so two
 * rows fit the height; past 4 the column scrolls. The host screen takes the rest of the width, at 16:10. On a narrow
 * window the host screen goes on top and the phones below it.
 */
/** The shared screen's address for a room this browser hosts (one display link, made once per room). */
function useDisplayLink(sessionId: string | undefined) {
  const [link, setLink] = useState<{ id: string; url: string }>();
  useEffect(() => {
    if (!sessionId || link?.id === sessionId) return;
    let current = true;
    void roomApi<{ token: string }>(`/api/rooms/${sessionId}/display`, {}).then(({ token }) => { if (current) setLink({ id: sessionId, url: `/?room=${sessionId}&display=1#access=${token}` }); }).catch(() => {});
    return () => { current = false; };
  }, [sessionId, link?.id]);
  return sessionId && link?.id === sessionId ? link.url : undefined;
}

function useBenchFit(stage: React.RefObject<HTMLDivElement | null>, count: number, device: PhoneDevice, stageKey: string | null, frameRatio = HOST_W / HOST_H) {
  const [box, setBox] = useState({ width: 1400, height: 812 });
  useLayoutEffect(() => {
    const element = stage.current; if (!element) return;
    const measure = () => { const style = getComputedStyle(element);
      setBox({ width: element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), height: element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) }); };
    const observer = new ResizeObserver(measure); observer.observe(element); measure();
    return () => observer.disconnect();
    // The stage is a new element for each room (and is not there before the room loads): measure that one.
  }, [stage, stageKey]);
  const cols = count === 1 ? 1 : 2; const rows = Math.min(2, Math.ceil(count / cols));
  const ratio = device.width / device.height;
  if (box.width < 900) {
    const phoneW = Math.floor(Math.min(device.width, (box.width - (cols - 1) * 16) / cols));
    return { stacked: true, cols, phoneW, hostW: Math.floor(box.width) };
  }
  const caption = 32; const rowGap = 14; const colGap = 16; const gap = 20;
  const phoneH = Math.max(160, Math.min(560, device.height, Math.floor((box.height - rows * caption - (rows - 1) * rowGap) / rows)));
  const phoneW = Math.round(phoneH * ratio);
  const phones = cols * phoneW + (cols - 1) * colGap + (count > 4 ? 6 + 16 : 0);
  const hostW = Math.max(320, Math.floor(Math.min(box.width - gap - 4 - phones, (box.height - 80) * frameRatio)));
  return { stacked: false, cols, phoneW, hostW };
}

function BenchPhone({ seat, code, width, reloadKey, onReload }: { seat: number; code: string; width: number; reloadKey: number; onReload: () => void }) {
  const [landscape, setLandscape] = useState(false); const [device] = usePhoneDevice();
  const nativeW = landscape ? device.height : device.width;
  const nativeH = landscape ? device.width : device.height;
  // Portrait: the column's width. Landscape: as tall as a portrait phone is wide would be too small, so it spans both columns.
  const shownW = landscape ? Math.round(width * 2 + 16) : width;
  const scale = shownW / nativeW;
  const name = seatName(seat);
  return <figure className={`bench-phone${landscape ? ' bench-phone-landscape' : ''}`} title={device.name}>
    <figcaption className="bench-cap"><span className="bench-grow">{name}</span>
      <button type="button" className="bench-ico bench-ico-sm ui-press" aria-label={`Landscape for ${name}`} title="Landscape" aria-pressed={landscape} onClick={() => setLandscape(value => !value)}><Icon name="rectangle-horizontal" size={14} /></button>
      <button type="button" className="bench-ico bench-ico-sm ui-press" aria-label={`Reload ${name}`} title="Reload this phone" onClick={onReload}><Icon name="rotate-cw" size={14} /></button>
    </figcaption>
    <div className="bench-frame bench-screen" style={{ width: shownW, height: Math.round(nativeH * scale) }}>
      <iframe key={reloadKey} name={`party-seat-${seat}`} title={`Phone of ${name}`} style={{ '--bench-w': `${nativeW}px`, '--bench-h': `${nativeH}px`, transform: `scale(${scale})` } as CSSProperties} src={`/?code=${code}&name=${encodeURIComponent(name)}`} />
    </div>
  </figure>;
}
