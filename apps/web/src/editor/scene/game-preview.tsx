import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { GameCommandSchema, namesRevision, RoomSnapshotSchema } from '@party/contracts';
import { newId, roomApi } from '../../room/api.js';
import { seatName, useBenchStart } from '../../room/bench-start.js';
import { useRoom } from '../../room/use-room.js';
import { hostPrimaryStep } from '../../room/host/primary-step.js';
import { useBuiltLook } from '../../presentation/look.js';
import { usePhoneDevice } from '../../ui/phone-devices.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../controls/icons.js';
import { PREVIEW_SOUND_MESSAGE } from '../../presentation/preview-sound.js';
import { GamePreviewTools } from './game-preview-tools.js';
import './game-preview.css';

// The shared screen at the size its layout is drawn for (the room scales its board to 1440 × 810).
const SCREEN_W = 1440; const SCREEN_H = 810;

// The preview's sound: off until turned on (owner, 14 Dec 2026), remembered in this browser.
const SOUND_KEY = 'party_preview_sound';
const soundSaved = () => { try { return localStorage.getItem(SOUND_KEY) === 'on'; } catch { return false; } };

/**
 * Game preview (owner, 13 Dec 2026: “the examples in the editor need to be an actual representation of the screens”):
 * the canvas shows the real game instead of the editor's drawing of it. A practice room of the draft (the same room
 * Try this question opens on the test bench) runs in the background, with one bench phone already in; the canvas
 * shows its shared screen or that phone as frames, so every pixel is the game's own. Picking another scene jumps the
 * room there (stage.jump, practice rooms only). Changes made while it is on reach it with Refresh (a new room).
 *
 * The host's own button is under it (Start, Close answers, Reveal, Next: the room's hostPrimaryStep), with Play again.
 * `definition`: the draft (a new one after every change, which Refresh then offers). `start`: makes the room and resolves its id (use-draft.ts previewRoom).
 */
export function GamePreview({ nodeKey, stageKey, device, definition, start, openBench, follow }: {
  nodeKey: string; stageKey: string; device: 'sharedScreen' | 'phone'; definition: object;
  start: (nodeKey: string) => Promise<string>; openBench: () => void;
  /** The room moved on by itself (the host's Next): the editor selects that scene, so the preview stays “at this scene”. */
  follow: (nodeKey: string, stageKey: string) => void;
}) {
  const t = useTexts('scene-canvas-tools');
  const [room, setRoom] = useState<{ id: string; code: string; display: string; definition: object; sound: boolean }>();
  const [error, setError] = useState('');
  // Sound: the frames start as it is when they load (their address), then follow the button by message.
  const [sound, setSound] = useState(soundSaved);
  const soundRef = useRef(sound);
  const frames = useRef<(HTMLIFrameElement | null)[]>([]);
  const tellFrames = (on: boolean) => { for (const frame of frames.current) frame?.contentWindow?.postMessage({ type: PREVIEW_SOUND_MESSAGE, on }, location.origin); };
  const switchSound = () => { const on = !sound; setSound(on); soundRef.current = on; tellFrames(on); try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* only a convenience */ } };
  const [round, setRound] = useState(0);
  // The scene a room starts at (the one picked when it was made); later picks jump there instead of making a new room.
  const [target, setTarget] = useState(() => ({ at: nodeKey, stage: stageKey }));
  /** Opens the room in the frames: bench phones may join it, and the shared screen gets its own pass. */
  const enter = async (id: string, made: object) => {
    const snapshot = RoomSnapshotSchema.parse(await roomApi(`/api/rooms/${id}`));
    // Bench phones may join it (as on the test bench).
    if (!snapshot.settings.testBench) await roomApi(`/api/rooms/${id}/settings`, { testBench: true });
    // The shared screen's own pass (its own cookie, next to the host's), as the room's “Open shared screen” link gives.
    const { token } = await roomApi<{ token: string }>(`/api/rooms/${id}/display`, {});
    return { id, code: snapshot.roomCode, display: token, definition: made, sound: soundRef.current };
  };
  const [moved, setMoved] = useState<string>();
  useEffect(() => {
    let current = true; setRoom(undefined); setError(''); const made = definition;
    // A new room (Refresh), or the one that replaced it (`moved`): a game has one practice room, so Try this scene, the
    // test bench or Rehearse replace this one (owner, 14 Dec 2026: the preview fell back to the join page). The preview
    // follows into it rather than making yet another, which would replace theirs in turn.
    void (moved ? Promise.resolve(moved) : start(nodeKey)).then(id => enter(id, made)).then(next => { if (current) setRoom(next); })
      .catch(cause => { if (current) setError(cause instanceof Error && cause.message ? cause.message : t('gamePreviewFailed')); });
    return () => { current = false; };
  // A new room only when asked (Refresh) or replaced; a scene picked meanwhile is jumped to.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, moved]);
  const ready = useBenchStart(room?.id, room?.code, 1, room ? target : null);
  const host = useRoom(room && ready ? room.id : undefined);
  const view = host.snapshot?.view;
  const replacedBy = host.snapshot?.nextRoom;
  useEffect(() => { if (replacedBy && room && replacedBy !== room.id) { asked.current = ''; setMoved(replacedBy); } }, [replacedBy, room]);

  // Another scene picked: the room goes there, as the bench's question list does.
  const shown = view?.stage ? `${view.stage.nodeKey}/${view.stage.stageKey}` : '';
  const asked = useRef('');
  useEffect(() => {
    const want = `${nodeKey}/${stageKey}`;
    if (!room || !ready || !view || view.status === 'LOBBY' || shown === want || asked.current === want || host.pending || host.connection !== 'Connected') return;
    if (!host.snapshot?.benchQuestions?.some(question => question.nodeKey === nodeKey && question.stageKey === stageKey)) return;
    asked.current = want;
    host.send({ formatVersion: 1, type: 'stage.jump', commandId: newId(), sessionId: room.id, expectedRevision: view.revision, nodeKey, stageKey });
  });

  // Next (or the end of a timer) took the room to another scene: the editor goes along.
  useEffect(() => {
    if (!view?.stage || shown === `${nodeKey}/${stageKey}` || shown === asked.current) return;
    asked.current = shown; follow(view.stage.nodeKey, view.stage.stageKey);
  // Only when the room's scene changes, never when the editor's does (that one jumps the room).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  // The host's controls, worded and decided as on the host's own screen (in the app's standard wording).
  const look = useBuiltLook(undefined); const hostTexts = useTexts('host'); const poolText = useTexts('hosted-pool'); const playText = useTexts('play');
  const command = (type: string, extra: Record<string, unknown> = {}) => {
    if (!room || !view) return;
    host.send(GameCommandSchema.parse({ formatVersion: 1, commandId: newId(), sessionId: room.id, type, ...(namesRevision(type) ? { expectedRevision: view.revision } : {}), ...extra }));
  };
  const step = hostPrimaryStep(host.snapshot, { t: look.text, h: hostTexts, poolText, playText }, command);
  const busy = Boolean(host.pending) || host.saving || host.connection !== 'Connected';
  const playAgain = () => {
    if (!room || !view || busy) return;
    asked.current = `${nodeKey}/${stageKey}`;
    host.send({ formatVersion: 1, type: 'stage.jump', commandId: newId(), sessionId: room.id, expectedRevision: view.revision, nodeKey, stageKey });
  };

  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = box.current; if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    const observer = new ResizeObserver(measure); observer.observe(element); measure();
    return () => observer.disconnect();
  }, []);
  const [phone] = usePhoneDevice();
  const nativeW = device === 'phone' ? phone.width : SCREEN_W; const nativeH = device === 'phone' ? phone.height : SCREEN_H;
  const scale = size.width && size.height ? Math.min(size.width / nativeW, size.height / nativeH) : 0;
  const changed = room !== undefined && room.definition !== definition;

  return <div className="game-preview" data-device={device}>
    <div className="game-preview-bar" role="status">
      <span className="game-preview-live" aria-hidden="true" />
      <span className="game-preview-note">{changed ? t('gamePreviewChanged') : t('gamePreviewNote')}</span>
      <button type="button" className="game-preview-btn ui-press" disabled={!room && !error} data-accent={changed || undefined} onClick={() => { asked.current = ''; setMoved(undefined); setTarget({ at: nodeKey, stage: stageKey }); setRound(value => value + 1); }}>
        <Icon name="rotate-cw" size={13} />{t('gamePreviewRefresh')}</button>
      <button type="button" className="game-preview-btn game-preview-sound ui-press" aria-pressed={sound} aria-label={t('gamePreviewSound')}
        title={t(sound ? 'gamePreviewSoundOff' : 'gamePreviewSoundOn')} onClick={switchSound}><Icon name={sound ? 'volume-2' : 'volume-x'} size={14} /></button>
      <button type="button" className="game-preview-btn ui-press" onClick={openBench}><Icon name="external-link" size={13} />{t('gamePreviewBench')}</button>
    </div>
    <div ref={box} className="game-preview-stage">
      {error ? <p className="game-preview-wait" role="alert">{error}</p>
        : !room || !ready ? <p className="game-preview-wait" role="status"><span className="game-preview-live" aria-hidden="true" />{t('gamePreviewStarting')}</p>
        : scale > 0 && <div className="game-preview-frame" style={{ width: Math.floor(nativeW * scale), height: Math.floor(nativeH * scale) }}>
          {/* Both frames stay loaded, so switching between screen and phone is instant; the hidden one is out of view. */}
          <iframe key={`screen:${room.id}`} ref={frame => { frames.current[0] = frame; }} onLoad={() => tellFrames(soundRef.current)} title={t('gamePreviewScreen')} hidden={device !== 'sharedScreen'}
            style={{ width: SCREEN_W, height: SCREEN_H, transform: `scale(${Math.min(size.width / SCREEN_W, size.height / SCREEN_H)})` } as CSSProperties} src={`/?room=${room.id}&display=1&previewSound=${room.sound ? 'on' : 'off'}#access=${room.display}`} />
          <iframe key={`phone:${room.id}`} ref={frame => { frames.current[1] = frame; }} onLoad={() => tellFrames(soundRef.current)} name="party-seat-1" title={t('gamePreviewPhone')} hidden={device !== 'phone'}
            style={{ width: phone.width, height: phone.height, transform: `scale(${Math.min(size.width / phone.width, size.height / phone.height)})` } as CSSProperties}
            src={`/?code=${room.code}&name=${encodeURIComponent(seatName(1))}&previewSound=${room.sound ? 'on' : 'off'}`} />
        </div>}
    </div>
    {room && ready && !error && <div className="game-preview-host" role="group" aria-label={t('gamePreviewHost')}>
      <span className="game-preview-host-label">{t('gamePreviewHost')}</span>
      {host.message && <span className="game-preview-host-note" role="alert">{host.message}</span>}
      {!host.message && view?.status === 'FINISHED' && <span className="game-preview-host-note">{t('gamePreviewOver')}</span>}
      <button type="button" className="game-preview-btn ui-press" disabled={busy || !view || view.status === 'LOBBY'} onClick={playAgain}><Icon name="rotate-ccw" size={13} />{t('gamePreviewAgain')}</button>
      {host.snapshot && <GamePreviewTools snapshot={host.snapshot} step={step} busy={busy} nextLabel={look.text('host.next')} command={command} />}
      {step && <button type="button" className="game-preview-btn game-preview-step ui-press" data-kind={step.kind} disabled={busy || step.blocked} onClick={step.run}>
        <Icon name={step.kind === 'next' ? 'chevron-right' : step.kind === 'reveal' ? 'eye' : step.kind === 'close' ? 'lock' : 'play'} size={14} />{step.label}</button>}
    </div>}
  </div>;
}
