import { SettingToggle } from '../room-extras/setting-toggle.js';
import { useEffect, useRef, useState } from 'react';
import { formatRoomCode, RoomCodeSchema, SeatListSchema, type RoomSnapshot } from '@party/contracts';
import type { CSSProperties } from 'react';
import { Icon } from '../presentation/icons.js';
import { faceColour, initial } from '../ui/faces.js';
import { StepPage } from './step-page.js';
import { KEY_SEAT_TEXTS } from '../people/key-seat.text.js';
const k = (key: keyof typeof KEY_SEAT_TEXTS.en, values?: Record<string, string | number>) => translate(KEY_SEAT_TEXTS, key, values);
type SeatList = ReturnType<typeof SeatListSchema.parse>;
import { useTexts } from '../i18n/texts.js';
import { HOST_TEXTS } from './host.text.js';
import { translate } from '../i18n/texts.js';
import { EXTRAS_TEXTS } from './extras.text.js';
const x = (key: keyof typeof EXTRAS_TEXTS.en, values?: Record<string, string | number>) => translate(EXTRAS_TEXTS, key, values);
import { newId, roomApi } from './api.js';

const problems: Record<string, string> = {
  ROOM_NOT_AVAILABLE: 'noRoom', INVALID_COMMAND: 'checkCode', SEAT_UNAVAILABLE: 'seatGone', SEAT_DENIED: 'seatDenied', RATE_LIMITED: 'tooMany',
};
const explain = (cause: unknown) => x((problems[cause instanceof Error ? cause.message : ''] ?? 'unreachable') as keyof typeof EXTRAS_TEXTS.en);
type Waiting = { requestId: string; playerId: string; name: string };
const storageKey = (code: string) => `party_reclaim_${code}`;

/** On a new phone: pick your old seat (only seats without a connected phone are offered). Canvas page 07, boards SeatReclaim, SeatWaiting, SeatNone. */
export function SeatReclaim({ roomCode, roomTitle, onJoined, onCancel, style, className }: {
  roomCode: string; roomTitle: string | undefined; onJoined: (sessionId: string) => void; onCancel: () => void; style: CSSProperties; className: string;
}) {
  const code = RoomCodeSchema.safeParse(roomCode);
  const [list, setList] = useState<SeatList>(); const [picked, setPicked] = useState<string>();
  const [error, setError] = useState(''); const [waiting, setWaiting] = useState<Waiting>(); const [busy, setBusy] = useState(false);
  const joined = useRef(onJoined); joined.current = onJoined;
  const load = () => {
    if (!code.success) { setError(x('codeFirst')); return; }
    setError(''); void roomApi(`/api/rooms/seats/${code.data}`).then(data => {
      const parsed = SeatListSchema.parse(data); setList(parsed);
      // Keep the choice while that seat is still free; with one free seat, it is the one.
      setPicked(previous => parsed.seats.some(seat => seat.id === previous) ? previous : parsed.seats.length === 1 ? parsed.seats[0]!.id : undefined);
    }).catch(cause => setError(explain(cause)));
  };
  useEffect(() => {
    // A refresh while waiting for the host keeps the same request.
    if (code.success) { try { const saved = JSON.parse(localStorage.getItem(storageKey(code.data)) ?? 'null') as Waiting | null; if (saved?.requestId) setWaiting(saved); } catch { /* optional */ } }
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ask = async (request: Waiting) => {
    const result = await roomApi<{ status: 'approved' | 'pending'; sessionId: string | null }>('/api/rooms/reclaim', { roomCode: code.data, playerId: request.playerId, requestId: request.requestId });
    if (result.status === 'approved' && result.sessionId) { try { localStorage.removeItem(storageKey(code.data!)); } catch { /* optional */ } joined.current(result.sessionId); return true; }
    return false;
  };
  useEffect(() => {
    if (!waiting) return; let stopped = false;
    const check = () => { void ask(waiting).then(done => { if (!done && !stopped) timer = setTimeout(check, 2500); }).catch(cause => {
      if (stopped) return; try { localStorage.removeItem(storageKey(code.data!)); } catch { /* optional */ } setWaiting(undefined); setError(explain(cause)); load();
    }); };
    let timer = setTimeout(check, 0);
    return () => { stopped = true; clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);
  const take = () => {
    const seat = list?.seats.find(entry => entry.id === picked); if (!seat || busy) return;
    const request = { requestId: newId(), playerId: seat.id, name: seat.displayName }; setBusy(true); setError('');
    try { localStorage.setItem(storageKey(code.data!), JSON.stringify(request)); } catch { /* the request still works while this page stays open */ }
    void ask(request).then(done => { if (!done) setWaiting(request); }).catch(cause => { try { localStorage.removeItem(storageKey(code.data!)); } catch { /* optional */ } setError(explain(cause)); load(); }).finally(() => setBusy(false));
  };
  const stopWaiting = () => { try { localStorage.removeItem(storageKey(code.data!)); } catch { /* optional */ } setWaiting(undefined); load(); };
  const problem = error && <p role="alert" className="join-problem plain">{error}</p>;
  const common = { style, className, bar: k('takeOverBar'), onBack: waiting ? stopWaiting : onCancel };
  if (waiting) return <StepPage {...common} title={k('almostBack')} intro={k('almostBackIntro')}
    actions={<button type="button" className="entry-outline" onClick={stopWaiting}>{k('cancel')}</button>}>
    <div className="asking-host" role="status">
      <span className="asking-host-face" aria-hidden="true" style={{ background: faceColour(waiting.name) }}>{initial(waiting.name)}<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.2-8.6" /></svg></span>
      <strong>{k('waitingSeat', { name: waiting.name })}</strong>
      <span className="asking-host-hint">{k('hostSees', { name: waiting.name })}</span>
    </div>
    {problem}
  </StepPage>;
  const seats = list?.seats ?? [];
  const empty = list && !seats.length;
  const detail = (seat: SeatList['seats'][number]) => [seat.team ?? (list?.seats.some(other => other.team) ? k('noTeam') : null), seat.points !== undefined ? k('points', { points: seat.points.toLocaleString() }) : null,
    seat.awayMinutes === undefined ? null : seat.awayMinutes === 0 ? k('leftNow') : k('leftMinutes', { minutes: seat.awayMinutes })].filter(Boolean).join(' · ');
  return <StepPage {...common} title={k('whichSeat')} intro={k('whichSeatIntro')}
    actions={<>
      {empty ? <button type="button" className="primary entry-primary" onClick={load}>{k('refreshSeats')}</button>
        : <button type="button" className="primary entry-primary" aria-disabled={!picked || undefined} aria-busy={busy || undefined} onClick={take}>
          {busy && <Icon name="loader-circle" size={18} className="join-spinner" />}<span>{k('takeSeat')}</span></button>}
      <button type="button" className="entry-ghost" onClick={onCancel}>{k('backToJoining')}</button>
    </>}>
    {code.success && !empty && <p className="seat-room"><span className="join-room-dot" aria-hidden="true" /><span className="seat-room-name">{roomTitle && <><strong>{roomTitle}</strong> · </>}{k('roomCode', { code: formatRoomCode(code.data) })}</span>
      {list?.started !== undefined && <span className="seat-room-state">{k(list.started ? 'inProgress' : 'inLobby')}</span>}</p>}
    {empty ? <div className="seat-none" role="status"><Icon name="armchair" size={44} /><strong>{k('noSeatTitle')}</strong><span>{k('noSeatText')}</span></div>
      : seats.length > 0 && <>
        <div className="seat-list" role="radiogroup" aria-label={k('freeSeats')}>{seats.map(seat => <label key={seat.id} className={`seat-option${seat.id === picked ? ' picked' : ''}`}>
          <input type="radio" name="seat" value={seat.id} checked={seat.id === picked} onChange={() => setPicked(seat.id)} />
          <span className="seat-face" aria-hidden="true" style={{ background: faceColour(seat.displayName) }}>{initial(seat.displayName)}<span className="seat-away" /></span>
          <span className="seat-text"><strong>{k('iAm', { name: seat.displayName })}</strong>{detail(seat) && <small>{detail(seat)}</small>}</span>
          <span className="seat-dot" aria-hidden="true" />
        </label>)}</div>
        <p className="entry-hint">{k('seatNote')}</p>
      </>}
    {problem}
  </StepPage>;
}

/** Host: the approval setting and any phones waiting to take over a seat. */
function useSeatAction(onError: (message: string) => void) {
  const [busy, setBusy] = useState(false); const h = useTexts(HOST_TEXTS);
  const act = (path: string, body: object) => { setBusy(true); void roomApi(path, body).catch(() => onError(h('seatFailed'))).finally(() => setBusy(false)); };
  return { busy, act, h };
}

/** The room setting (in the host's settings sheet): approve every seat takeover first. */
export function SeatApprovalSetting({ state, sessionId, onError }: { state: RoomSnapshot; sessionId: string; onError: (message: string) => void }) {
  const { busy, act, h } = useSeatAction(onError);
  return <SettingToggle label={h('seatApproval')} checked={state.settings.reclaimApproval} disabled={busy}
    onChange={value => act(`/api/rooms/${sessionId}/settings`, { reclaimApproval: value })} />;
}

/** Waiting seat requests, right in the host panel (nothing when there are none). */
export function SeatRequests({ state, sessionId, onError }: { state: RoomSnapshot; sessionId: string; onError: (message: string) => void }) {
  const { busy, act, h } = useSeatAction(onError);
  const name = (playerId: string) => state.players.find(player => player.id === playerId);
  if (!state.seatRequests.length) return null;
  return <div className="seat-requests">
    <div role="region" aria-label={h('seatRequests')}><h3>{h('seatRequests')}</h3><ul className="plain-list">{state.seatRequests.map(request => {
      const seat = name(request.playerId); const label = seat?.displayName ?? h('aPlayer');
      return <li key={request.requestId}>{h(seat?.connected ? 'seatWantedConnected' : 'seatWanted', { name: label })}
        <div className="actions"><button disabled={busy} onClick={() => act(`/api/rooms/${sessionId}/seat-requests`, { requestId: request.requestId, approve: true })}>{h('approveFor', { name: label })}</button>
          <button disabled={busy} onClick={() => act(`/api/rooms/${sessionId}/seat-requests`, { requestId: request.requestId, approve: false })}>{h('denyFor', { name: label })}</button></div></li>;
    })}</ul></div>
  </div>;
}
