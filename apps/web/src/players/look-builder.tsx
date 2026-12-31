import { useEffect, useRef, useState } from 'react';
import { seatHeaders } from '../room/test-seat.js';
import { defaultLook, emptyDrawing, LOOK_COLORS, LOOK_PARTS, PlayerLookSchema, type LookPart, type PlayerLook, type RoomReply } from '@party/contracts';
import { DrawingPad } from '../drawing/drawing-pad.js';
import { uploadDrawing } from '../drawing/drawing-view.js';
import { useTexts } from '../i18n/texts.js';
import { describeLook, partName } from './character-parts.js';
import { Avatar } from './avatar.js';
import { Icon } from '../presentation/icons.js';

const SAVED = 'party_look';
/** The look this phone used last, so a new game starts with it. */
export function savedLook(): PlayerLook | undefined {
  try { const parsed = PlayerLookSchema.safeParse(JSON.parse(localStorage.getItem(SAVED) ?? 'null')); return parsed.success ? parsed.data : undefined; } catch { return undefined; }
}
/** Remembers the character only: a picture belongs to this room. */
export function rememberLook(look: PlayerLook) { const { picture: _picture, ...parts } = look; try { localStorage.setItem(SAVED, JSON.stringify(parts)); } catch { /* only a convenience */ } }

type Tab = 'color' | LookPart | 'photo' | 'draw';
const PARTS = ['body', 'color', 'eyes', 'mouth', 'hat', 'extra', 'beard', 'piercing', 'marks'] as const;
const MODES = ['body', 'photo', 'draw'] as const;
const withoutPicture = (look: PlayerLook): PlayerLook => { const { picture: _picture, ...parts } = look; return parts; };
/** "Surprise me": a random character, now and then with facial hair, a piercing or a tattoo. */
function surprise(): PlayerLook {
  const pick = <K extends 'beard' | 'piercing' | 'marks'>(key: K) => { const list = (LOOK_PARTS[key] as readonly string[]).filter(entry => entry !== 'none'); return (Math.random() < 0.3 ? list[Math.floor(Math.random() * list.length)] : undefined) as PlayerLook[K]; };
  const look: PlayerLook = defaultLook(`${Date.now()}-${Math.random()}`);
  const beard = pick('beard'); const piercing = pick('piercing'); const marks = pick('marks');
  return { ...look, ...(beard ? { beard } : {}), ...(piercing ? { piercing } : {}), ...(marks ? { marks } : {}) };
}

/**
 * A square photo for the player's picture: cropped from the middle and drawn
 * again on a small canvas, which also leaves out what the camera stored in the
 * file (such as the location). The server keeps only the image itself.
 */
async function squarePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(bitmap.width, bitmap.height); const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256); bitmap.close();
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('UNSUPPORTED_MEDIA'); return blob;
}
export async function sendPhoto(sessionId: string, file: File, playerId?: string): Promise<string> {
  const response = await fetch(`/api/rooms/${sessionId}/picture${playerId ? `?playerId=${playerId}` : ''}`, { method: 'POST', credentials: 'same-origin', headers: { 'x-party-request': '1', ...seatHeaders(), 'content-type': 'image/png' }, body: await squarePhoto(file) });
  const reply = await response.json() as RoomReply<{ assetId: string }>; if (!reply.ok) throw new Error(reply.error.code); return reply.data.assetId;
}

/**
 * Put a character together from built-in parts (each choice shows how it would look), or use a photo or a drawing.
 * With `confirm` (a room setting) nothing is used until "Save my look". Without it every choice is used at once
 * (`onApply`), and a drawing in progress is used when the player is done or `finishSignal` changes (the game starts).
 * With `playerId` the host changes that player's look: pictures are sent for them and the heading names them.
 */
export function LookBuilder({ initial, name, busy, sessionId, onSave, onCancel, confirm = true, onApply, finishSignal = 0, playerId }: { initial: PlayerLook; name: string; busy: boolean; sessionId: string; onSave: (look: PlayerLook) => void; onCancel: () => void; confirm?: boolean; onApply?: (look: PlayerLook) => void; finishSignal?: number; playerId?: string }) {
  const t = useTexts('look-builder');
  const [look, setLookState] = useState(initial); const [tab, setTab] = useState<Tab>('body');
  const mode = tab === 'photo' || tab === 'draw' ? tab : 'body';
  const lastPart = useRef<typeof PARTS[number]>('body');
  const [draftPhoto, setDraftPhoto] = useState<PlayerLook['picture']>();
  const [drawing, setDrawingState] = useState(emptyDrawing()); const [working, setWorking] = useState(false); const [error, setError] = useState('');
  // Used at once (debounced, so tapping through options sends one change), unless the room wants a confirmation.
  const applyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const setLook = (next: PlayerLook) => { setLookState(next); if (confirm || !onApply) return; clearTimeout(applyTimer.current); applyTimer.current = setTimeout(() => onApply(next), 500); };
  useEffect(() => () => clearTimeout(applyTimer.current), []);
  // A drawing that has changed since it was last sent.
  const [drawn, setDrawn] = useState(false); const setDrawing = (next: typeof drawing) => { setDrawingState(next); setDrawn(true); };
  const heading = useRef<HTMLHeadingElement>(null); useEffect(() => { heading.current?.focus(); }, []);
  const character = withoutPicture(look);
  const shown = tab === 'photo' && draftPhoto ? { ...look, picture: draftPhoto } : look;
  const options: { key: string; label: string; look: PlayerLook }[] = tab === 'photo' || tab === 'draw' ? [] : tab === 'color'
    ? LOOK_COLORS.map((_, index) => ({ key: String(index), label: t('colorNumber', { number: index + 1 }), look: { ...character, color: index } }))
    : LOOK_PARTS[tab].map(value => ({ key: value, label: partName(tab, value), look: { ...character, [tab]: value } as PlayerLook }));
  const chosen = tab === 'color' ? String(look.color) : tab === 'photo' || tab === 'draw' ? '' : look[tab] ?? 'none';
  const attempt = async (work: () => Promise<string>, kind: 'photo' | 'drawing') => {
    setWorking(true); setError('');
    try {
      const assetId = await work();
      const next: PlayerLook = { ...look, picture: { assetId, kind } };
      if (kind === 'photo' && confirm) setDraftPhoto(next.picture);
      else setLook(next);
      if (kind === 'drawing') setDrawn(false);
      return next;
    }
    catch (cause) { setError(cause instanceof Error && cause.message === 'UNSUPPORTED_MEDIA' ? t('unsupported') : cause instanceof Error && cause.message === 'RATE_LIMITED' ? t('limited') : t('failed')); }
    finally { setWorking(false); }
    return null;
  };
  // Finish the active tab. A draft on another tab does not take over the selected look.
  const finish = async () => {
    clearTimeout(applyTimer.current);
    if (working) return;
    if (tab === 'draw' && drawn && drawing.strokes.length) {
      const sent = await attempt(async () => (await uploadDrawing(sessionId, 'avatar', drawing, playerId)).assetId, 'drawing');
      if (sent) onSave(sent);
      return;
    }
    onSave(tab === 'photo' && draftPhoto ? { ...look, picture: draftPhoto } : look);
  };
  // The game starts while the look is open: use what there is and close.
  const firstSignal = useRef(finishSignal);
  useEffect(() => {
    if (finishSignal === firstSignal.current || confirm || working) return;
    firstSignal.current = finishSignal;
    void finish();
  }, [finishSignal, confirm, working]);
  const pickFile = (file: File | undefined) => { if (file) void attempt(() => sendPhoto(sessionId, file, playerId), 'photo'); };
  const finishLabel = tab === 'draw' && drawn && drawing.strokes.length ? t('useDrawing') : t(confirm ? 'save' : 'done');
  // Canvas page 08 (boards LookChar, LookColour, LookHat, LookPhoto, LookPhotoSending, LookDraw): a full page with
  // Cancel · Your look · Save on top, the three kinds as a segmented control, and Save my look pinned at the bottom.
  // × closes without saving: where every choice was used at once, the look goes back to how it was (board 52/31).
  const close = () => { clearTimeout(applyTimer.current); if (!confirm && onApply && JSON.stringify(look) !== JSON.stringify(initial)) onApply(initial); onCancel(); };
  // Lost by closing: a photo or drawing not used yet and, where nothing is used until Save, any choice.
  const unsaved = Boolean(draftPhoto) || (drawn && drawing.strokes.length > 0) || (confirm && JSON.stringify(look) !== JSON.stringify(initial));
  // Page 52 (boards 52/31–35): × · Your look · the dice (Surprise me) on top, the three kinds as a segmented control, Done pinned
  // at the bottom. The host changing a player's look keeps Cancel · Save on top (the host's screens stay as they are).
  return <section className="look-builder" data-unsaved={unsaved || undefined} aria-labelledby="look-builder-heading">
    {playerId ? <header className="look-bar">
      <button type="button" className="look-bar-cancel" data-popup-close disabled={working} onClick={onCancel}>{t('cancel')}</button>
      <h2 id="look-builder-heading" tabIndex={-1} ref={heading}>{t('lookOf', { name })}</h2>
      <button type="button" className="look-bar-save" disabled={busy || working} onClick={() => void finish()}>{t('saveShort')}</button>
    </header> : <header className="look-bar is-phone">
      <button type="button" className="look-round" data-popup-close={(confirm || unsaved) || undefined} disabled={working} aria-label={t('closeNoSave')} onClick={close}><Icon name="x" size={20} /></button>
      <h2 id="look-builder-heading" tabIndex={-1} ref={heading}>{t('yourLook')}</h2>
      <button type="button" className="look-round" disabled={working} aria-label={t('surprise')} title={t('surprise')}
        onClick={() => { setDraftPhoto(undefined); setLook(surprise()); setTab(lastPart.current); }}><Icon name="dices" size={20} /></button>
    </header>}
    <div className="look-tabs look-modes" role="tablist" aria-label={t('style')}>{MODES.map(entry =>
      <button key={entry} type="button" role="tab" disabled={working} aria-selected={mode === entry}
        onClick={() => setTab(entry === 'body' ? lastPart.current : entry)}>{t(entry)}</button>)}</div>
    <div className={`look-content look-${mode}`}>
      {mode === 'body' && <>
        <div className="look-hero">
          <Avatar look={shown} size={150} label={`${name}: ${describeLook(shown)}`} />
          {shown.picture ? <button type="button" className="look-surprise" onClick={() => { setDraftPhoto(undefined); setLook(character); }}>{t('character')}</button>
            : playerId && <button type="button" className="look-surprise" onClick={() => setLook(surprise())}><Icon name="dices" size={14} />{t('surprise')}</button>}
        </div>
        <div className="look-tabs look-parts" role="tablist" aria-label={t('part')}>{PARTS.map(entry =>
          <button key={entry} type="button" role="tab" aria-selected={tab === entry} onClick={() => { lastPart.current = entry; setTab(entry); }}>{t(entry === 'body' ? 'shape' : entry)}</button>)}</div>
        {options.length > 0 && <div className={`look-options${tab === 'color' ? ' colors' : ''}`} role="radiogroup" aria-label={t(tab === 'body' ? 'shape' : tab as Exclude<Tab, 'body'>)}>
          {options.map(option => <button key={option.key} type="button" role="radio" aria-checked={chosen === option.key} aria-label={option.label} onClick={() => setLook(option.look)}>
            {tab === 'color' ? <span className="swatch" style={{ background: LOOK_COLORS[Number(option.key)] }} /> : <Avatar look={option.look} size={54} />}
            {tab !== 'color' && <span className="option-name">{option.label}</span>}</button>)}
        </div>}
      </>}
      {mode === 'photo' && <div className="look-picture">
        <div className={`look-hero look-photo-circle${working ? ' sending' : ''}${shown.picture?.kind === 'photo' ? '' : ' is-empty'}`}>
          {shown.picture?.kind === 'photo' ? <Avatar look={shown} size={200} label={`${name}: ${describeLook(shown)}`} /> : <Icon name="camera" size={56} />}
          {working && <span className="look-photo-busy" aria-hidden="true"><Icon name="loader-circle" size={44} className="join-spinner" /></span>}</div>
        <p className="look-note">{working ? t('sending') : t('photoCut')}</p>
        <div className="look-photo-buttons">
          {/* A selfie is the player's own; the host chooses a photo for them. */}
          {!playerId && <label className="look-file"><Icon name="camera" size={18} />{t('takeSelfie')}<input className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" capture="user" disabled={working}
            onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; pickFile(file); }} /></label>}
          <label className="look-file"><Icon name="image" size={18} />{t('choosePhoto')}<input className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" disabled={working}
            onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; pickFile(file); }} /></label>
        </div>
      </div>}
      {mode === 'draw' && <div className="look-picture look-draw-pad">
        <DrawingPad value={drawing} onChange={setDrawing} maxStrokes={200} label={t('drawPicture')} disabled={working} slider />
      </div>}
    </div>
    <footer className="look-footer">
      {/* The button itself says “Sending your picture…”; screen readers hear it once. */}
      {working && <p role="status" className="visually-hidden">{t('sending')}</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <button type="button" className="primary look-save" data-popup-save data-popup-close disabled={busy} aria-busy={working || undefined} onClick={() => void finish()}>
        {working && <Icon name="loader-circle" size={18} className="join-spinner" />}<span>{working ? t('sending') : finishLabel}</span>
      </button>
    </footer>
  </section>;
}
