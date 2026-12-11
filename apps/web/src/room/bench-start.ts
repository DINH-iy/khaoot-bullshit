import { useEffect, useRef, useState } from 'react';
import { newId, roomApi } from './api.js';
import { useRoom } from './use-room.js';

/** The name a bench phone joins under (its frame passes the same one). */
export const seatName = (seat: number) => `Player ${seat}`;

/**
 * “Try this question” on the test bench, without a lobby: the bench joins its phones itself (each seat as its own
 * player, the joinId a phone keeps for that room and seat, so the phone later finds itself already in), then starts the
 * room at the chosen question (`stage.jump`) or at its first one, and only then shows the host screen and the phones.
 * The phones are players before the question opens, so they may answer it; nothing on screen jumps.
 *
 * `start`: null when the bench was not opened to start by itself. Returns whether the frames may be shown.
 */
export function useBenchStart(sessionId: string | undefined, code: string | undefined, phones: number, start: { at: string | null; stage: string | null } | null): boolean {
  const room = useRoom(start ? sessionId : undefined);
  const [joined, setJoined] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const sent = useRef(false);
  const status = room.snapshot?.view.status;

  // Every seat joins (in order, so Player 1 is the first one in the room).
  useEffect(() => {
    if (!start || !code || !sessionId) return;
    let current = true;
    void (async () => {
      for (let seat = 1; seat <= phones && current; seat++) {
        const key = `party_join_${code.toUpperCase()}_seat${seat}`;
        let joinId = ''; try { joinId = localStorage.getItem(key) ?? ''; } catch { /* this visit only */ }
        if (!joinId) { joinId = newId(); try { localStorage.setItem(key, joinId); } catch { /* the phone joins by itself then */ } }
        await roomApi('/api/rooms/join', { roomCode: code, joinId, displayName: seatName(seat) }, 'POST', 8000, seat).catch(() => undefined);
      }
      if (current) setJoined(true);
    })();
    return () => { current = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, code]);

  // Then the room starts, once (a reload of the bench later does not start it again).
  const snapshot = room.snapshot;
  useEffect(() => {
    if (!start || !joined || sent.current || !snapshot || snapshot.role !== 'host' || snapshot.view.status !== 'LOBBY' || room.connection !== 'Connected' || room.pending) return;
    const key = `party_autostart_${snapshot.view.sessionId}`;
    try { if (sessionStorage.getItem(key)) { setGaveUp(true); return; } sessionStorage.setItem(key, '1'); } catch { /* this visit only */ }
    sent.current = true;
    const question = start.at ? snapshot.benchQuestions?.find(entry => entry.nodeKey === start.at && (!start.stage || entry.stageKey === start.stage))
      ?? snapshot.benchQuestions?.find(entry => entry.nodeKey === start.at) : undefined;
    const base = { formatVersion: 1 as const, commandId: newId(), sessionId: snapshot.view.sessionId, expectedRevision: snapshot.view.revision };
    room.send(question ? { ...base, type: 'stage.jump' as const, nodeKey: question.nodeKey, stageKey: question.stageKey } : { ...base, type: 'session.start' as const });
  });

  // Should starting fail (the server refuses, or never answers), the bench shows its frames anyway, in the lobby.
  useEffect(() => {
    if (!start) return;
    const timer = setTimeout(() => setGaveUp(true), 12000);
    return () => clearTimeout(timer);
  }, [start]);
  useEffect(() => { if (room.message && sent.current) setGaveUp(true); }, [room.message]);

  return !start || gaveUp || (status !== undefined && status !== 'LOBBY');
}
