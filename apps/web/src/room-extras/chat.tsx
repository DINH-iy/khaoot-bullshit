import { useEffect, useRef, useState } from 'react';
import { useListMotion } from '../ui/motion-hooks.js';
import { ChatViewSchema, defaultLook, type ChatSend, type RoomSnapshot } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { useTexts } from '../i18n/texts.js';
import { Dropdown } from '../ui/dropdown.js';
import { Icon } from '../presentation/icons.js';
import { seatHeaders } from '../room/test-seat.js';
import { Avatar } from '../players/avatar.js';

/**
 * A chat photo as the phone sends it: drawn again on a canvas at most 1280 px wide or high, as a JPEG. That keeps it
 * small and leaves out what the camera stored in the file (such as where it was taken).
 */
async function chatJpeg(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale)); const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height); bitmap.close();
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', .85));
  if (!blob) throw new Error('UNSUPPORTED_MEDIA'); return { blob, width, height };
}

type Channel = ChatSend['channel'];
const CHANNELS = ['room', 'team', 'private'] as const;

/** onGifs: opens the GIF picker (board DockGifs) when the owner has added a KLIPY key. */
export function RoomChat({ state, onGifs }: { state: RoomSnapshot; onGifs?: () => void }) {
  const t = useTexts('room-chat');
  const path = `/api/rooms/${state.view.sessionId}/chat`;
  const host = state.role === 'host';
  const me = state.selfPlayerId;
  const people = state.players.filter(player => player.id !== me).map(player => ({ value: player.id, label: player.displayName }));
  const [view, setView] = useState<ReturnType<typeof ChatViewSchema.parse>>();
  const [channel, setChannel] = useState<Channel>('room');
  const [picked, selectPlayer] = useState('');
  const recipient = people.find(person => person.value === picked)?.value ?? people[0]?.value;
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [reported, setReported] = useState<string[]>([]);
  const [viewing, setViewing] = useState<ReturnType<typeof ChatViewSchema.parse>['messages'][number] | null>(null);
  const pictureUrl = (id: string) => `${path}/picture/${id}`;
  const polling = useRef<() => void>(() => {});
  useEffect(() => {
    let mounted = true;
    let busy = false;
    const sync = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const data = ChatViewSchema.parse(await roomApi(path));
        if (mounted) setView(data);
      } catch { /* A temporary disconnect is retried while the chat is open. */ }
      finally { busy = false; }
    };
    const request = () => { void sync(); };
    polling.current = request;
    request();
    const timer = setInterval(request, 3000);
    document.addEventListener('visibilitychange', request);
    return () => { mounted = false; clearInterval(timer); document.removeEventListener('visibilitychange', request); };
  }, [path]);
  const log = useRef<HTMLUListElement>(null);
  const active = channel === 'team' && !view?.canTeam ? 'room' : channel;
  const list = (view?.messages ?? []).filter(message => host || (message.channel === active && (active !== 'private'
    || (message.from === me ? message.recipientId : message.from) === recipient)));
  useListMotion(log, list.map(message => message.id).join());
  const blocked = Boolean(me && view?.muted.includes(me));
  const submit = async (url: string, data: unknown, onSuccess: () => void) => {
    setPending(true);
    setNotice('');
    try { await roomApi(url, data); onSuccess(); polling.current(); }
    catch { setNotice(t('failure')); }
    finally { setPending(false); }
  };
  const sendPhoto = async (file: File) => {
    setPending(true); setNotice('');
    try {
      const { blob, width, height } = await chatJpeg(file);
      const response = await fetch(`${path}/picture?width=${width}&height=${height}`, { method: 'POST', credentials: 'same-origin', headers: { 'x-party-request': '1', ...seatHeaders(), 'content-type': 'image/jpeg' }, body: blob });
      if (!(await response.json() as { ok: boolean }).ok) throw new Error('FAILED');
      polling.current();
    } catch { setNotice(t('pictureFailed')); }
    finally { setPending(false); }
  };
  const look = (id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);
  const toName = people.find(person => person.value === recipient)?.label ?? '';
  // Phones (board DockChat): bubbles with faces, yours on the right; a short note that it all goes with the room.
  return <div className={host ? 'room-chat' : 'room-chat chat-phone'}>
    {host ? <p className="hint">{t('retention')}</p> : <p className="chat-note" title={t('retention')}>{t(view?.gifs ? 'retentionShortGifs' : 'retentionShort')}</p>}
    {!host && <div className="chat-channels" role="group" aria-label={t('title')}>
      {CHANNELS.map(value => <button type="button" key={value} aria-pressed={active === value}
        disabled={value === 'team' ? !view?.canTeam : value === 'private' && !people.length}
        onClick={() => { setChannel(value); setDraft(''); }}>{t(value)}</button>)}
    </div>}
    {(active === 'private' || host) && recipient && <label>{t(host ? 'moderate' : 'to')}
      <Dropdown value={recipient} onChange={id => { selectPlayer(id); setDraft(''); }} options={people} />
    </label>}
    {host && recipient && <button disabled={pending || !view} type="button" onClick={() =>
      void submit(`${path}/moderation`, { action: 'mute', playerId: recipient, muted: !view?.muted.includes(recipient) }, () => {})}>
      {t(view?.muted.includes(recipient) ? 'unmute' : 'mute')}
    </button>}
    <div className="chat-log" role="log" aria-label={t('title')} tabIndex={0}>
      {list.length === 0 && <p className="hint">{t('empty')}</p>}
      <ul ref={log}>{list.map(message => <li key={message.id} data-flip-key={message.id} className={!host && message.from === me ? 'mine' : 'theirs'}>
        {!host && message.from !== me && <Avatar look={look(message.from)} size={26} className="chat-face" />}
        <div className="chat-bubble">
        {(host || message.from !== me) && <strong>{message.name}</strong>}{host && message.reported && <small>{t('reported')} · {t(message.channel)}</small>}
        {message.picture ? <button type="button" className="chat-picture" aria-label={t('picture', { name: message.name })} onClick={() => setViewing(message)}>
          <img src={pictureUrl(message.picture.id)} width={message.picture.width} height={message.picture.height} alt="" loading="lazy" /></button>
          : message.gif ? <span className="chat-gif"><img src={message.gif.url} width={message.gif.width} height={message.gif.height} alt={t('gifFrom', { name: message.name })} loading="lazy" referrerPolicy="no-referrer" />
            <span className="chat-gif-badge" aria-hidden="true">{t('gifBadge')}</span></span>
          : <p>{message.text}</p>}
        {host && state.view.status === 'FINISHED' && state.settings.reactions && message.channel === 'room' &&
          <button type="button" className="small-button" disabled={pending}
            onClick={() => void submit(`${path}/moderation`, { action: 'show', messageId: message.id }, () => {})}>{t('show')}</button>}
        </div>
        {/* Report: a small flag next to someone else's message (the name is read out and shown on hover). */}
        {!host && message.from !== me && <button type="button" disabled={pending || reported.includes(message.id)} className="chat-report"
          aria-label={t(reported.includes(message.id) ? 'reported' : 'report')} title={t(reported.includes(message.id) ? 'reported' : 'report')}
          onClick={() => void submit(`${path}/moderation`, { action: 'report', messageId: message.id }, () => setReported(previous => [...previous, message.id]))}>
          <Icon name={reported.includes(message.id) ? 'check' : 'flag'} size={14} /></button>}
      </li>)}</ul>
    </div>
    {!host && (blocked ? <p role="status">{t('muted')}</p> : <form onSubmit={event => {
      event.preventDefault();
      if (!draft.trim() || pending) return;
      const data = { channel: active, text: draft, ...(active === 'private' ? { recipientId: recipient } : {}) };
      void submit(path, data, () => setDraft(''));
    }}>
      {/* A photo goes to the whole room (canvas page 21); it is kept as long as the chat keeps messages. */}
      {active === 'room' && <label className="chat-photo-button" title={t('photo')}><Icon name="image" size={20} /><span className="visually-hidden">{t('photo')}</span>
        <input className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp,image/heic" disabled={pending}
          onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void sendPhoto(file); }} /></label>}
      {/* GIFs from KLIPY, to the whole room, once the owner has added a key (Admin → GIFs). */}
      {active === 'room' && view?.gifs && onGifs && <button type="button" className="chat-gif-button" aria-haspopup="dialog" aria-label={t('gif')} title={t('gif')} disabled={pending} onClick={onGifs}>
        <span aria-hidden="true">{t('gifBadge')}</span></button>}
      <input aria-label={t('message')} maxLength={240} value={draft} onChange={event => setDraft(event.target.value)}
        placeholder={active === 'team' ? t('placeholderTeam') : active === 'private' ? t('placeholderPrivate', { name: toName }) : t('placeholder')} />
      <button className="primary chat-send" aria-label={t('send')} title={t('send')} disabled={pending || !view || !draft.trim() || (active === 'private' && !recipient)}><Icon name="arrow-right" size={20} /></button>
    </form>)}
    {notice && <p role="status">{notice}</p>}
    {/* The picture viewer: big, with Download (it is gone when the room closes), Report, and Remove for the host. */}
    {viewing?.picture && <div className="chat-viewer" role="dialog" aria-modal="true" aria-label={t('picture', { name: viewing.name })}
      onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setViewing(null); } }}>
      <img src={pictureUrl(viewing.picture.id)} width={viewing.picture.width} height={viewing.picture.height} alt={t('picture', { name: viewing.name })} />
      <div className="chat-viewer-actions">
        <a className="button-like" href={pictureUrl(viewing.picture.id)} download={`photo-${viewing.name}.jpg`.replace(/[^\p{L}\p{N} ._-]/gu, '')}><Icon name="download" size={18} />{t('download')}</a>
        {!host && viewing.from !== me && <button type="button" disabled={pending || reported.includes(viewing.id)}
          onClick={() => void submit(`${path}/moderation`, { action: 'report', messageId: viewing.id }, () => setReported(previous => [...previous, viewing.id]))}>{t(reported.includes(viewing.id) ? 'reported' : 'report')}</button>}
        {host && <button type="button" className="danger" disabled={pending} onClick={() => void submit(`${path}/moderation`, { action: 'remove', messageId: viewing.id }, () => setViewing(null))}>
          <Icon name="trash-2" size={18} />{t('removePicture')}</button>}
        <button type="button" autoFocus onClick={() => setViewing(null)}>{t('closePicture')}</button>
      </div>
    </div>}
  </div>;
}
