import { useEffect, useRef, useState } from 'react';
import { useListMotion } from '../ui/motion-hooks.js';
import { defaultLook, type ChatMessage, type ChatSend, type RoomSnapshot } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { useChatPicture } from './chat-picture.js';
import { markChatRead, partnerOf, refreshChat, useChatFeed, useChatUnread } from './chat-feed.js';
import { SheetTabs } from './sheet-parts.js';
import { teamOf } from './phone-menu.js';
import { translate } from '../i18n/texts.js';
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

/**
 * The room's chat. On a phone (boards 51/10–12, 51/23): Everyone · your team · Private as tabs with a dot where something is
 * new, faces to pick who you write to, bubbles with faces (yours on the right), a tap on someone's message for *Reply
 * privately* and *Report*, and one line to write with GIF and photo for everyone. The host sees every channel with mute.
 * `startChannel`/`startPartner`: where it opens (the team from “is choosing”, a person from Players).
 */
export function RoomChat({ state, onGifs, startChannel, startPartner }: { state: RoomSnapshot; onGifs?: () => void; startChannel?: 'team' | 'private' | undefined; startPartner?: string | undefined }) {
  const t = useTexts('room-chat');
  const path = `/api/rooms/${state.view.sessionId}/chat`;
  const host = state.role === 'host';
  const me = state.selfPlayerId;
  const people = state.players.filter(player => player.id !== me).map(player => ({ value: player.id, label: player.displayName }));
  const view = useChatFeed(path, 3000);
  const unread = useChatUnread(host ? undefined : view, state.view.sessionId, me);
  const [channel, setChannel] = useState<Channel>(startChannel ?? 'room');
  const [picked, selectPlayer] = useState(startPartner ?? '');
  const recipient = people.find(person => person.value === picked)?.value ?? people[0]?.value;
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [reported, setReported] = useState<string[]>([]);
  const [viewing, setViewing] = useState<ChatMessage | null>(null);
  // The message whose Reply privately · Report shows (a tap on someone else's message).
  const [holding, setHolding] = useState<string | null>(null);
  const pictureUrl = (id: string) => `${path}/picture/${id}`;
  // The open photo's copy in memory, so Download saves it (the plain address would be refused, see chat-picture.ts).
  const viewingBlob = useChatPicture(viewing?.picture ? pictureUrl(viewing.picture.id) : null);
  const log = useRef<HTMLUListElement>(null);
  const active = channel === 'team' && !view?.canTeam ? 'room' : channel;
  const muted = new Set(view?.muted ?? []);
  const list = (view?.messages ?? []).filter(message => host || ((!muted.has(message.from) || message.from === me) && message.channel === active && (active !== 'private'
    || partnerOf(message, me) === recipient)));
  useListMotion(log, list.map(message => message.id).join());
  // What is on screen is read: the room, the team, or this private conversation, up to its newest message.
  const newest = list.at(-1)?.at;
  useEffect(() => { if (!host && me && newest) markChatRead(state.view.sessionId, me, active, newest, active === 'private' ? recipient : undefined); }, [host, me, newest, active, recipient, state.view.sessionId]);
  // The newest message comes into view (the log grows upwards from the line you write on).
  const scroller = useRef<HTMLDivElement>(null);
  // The newest message in view: the host's log scrolls itself; on a phone the sheet around it scrolls.
  useEffect(() => { const log = scroller.current; if (!log) return; for (const box of [log, log.closest('.sheet-body')]) if (box) box.scrollTop = box.scrollHeight; }, [list.length, active, recipient]);
  const blocked = Boolean(me && view?.muted.includes(me));
  const submit = async (url: string, data: unknown, onSuccess: () => void) => {
    setPending(true);
    setNotice('');
    try { await roomApi(url, data); onSuccess(); refreshChat(path); }
    catch { setNotice(t('failure')); }
    finally { setPending(false); }
  };
  const report = (id: string) => void submit(`${path}/moderation`, { action: 'report', messageId: id }, () => { setReported(previous => [...previous, id]); setHolding(null); });
  const sendPhoto = async (file: File) => {
    setPending(true); setNotice('');
    try {
      const { blob, width, height } = await chatJpeg(file);
      const response = await fetch(`${path}/picture?width=${width}&height=${height}`, { method: 'POST', credentials: 'same-origin', headers: { 'x-party-request': '1', ...seatHeaders(), 'content-type': 'image/jpeg' }, body: blob });
      if (!(await response.json() as { ok: boolean }).ok) throw new Error('FAILED');
      refreshChat(path);
    } catch { setNotice(t('pictureFailed')); }
    finally { setPending(false); }
  };
  const look = (id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);
  const toName = people.find(person => person.value === recipient)?.label ?? '';
  const team = teamOf(state, me);
  const content = (message: ChatMessage) => message.picture ? <button type="button" className="chat-picture" aria-label={t('picture', { name: message.name })} onClick={() => setViewing(message)}>
      <ChatPhoto url={pictureUrl(message.picture.id)} width={message.picture.width} height={message.picture.height} alt="" /></button>
    : message.gif ? <span className="chat-gif"><img src={message.gif.url} width={message.gif.width} height={message.gif.height} alt={t('gifFrom', { name: message.name })} loading="lazy" referrerPolicy="no-referrer" />
      <span className="chat-gif-badge" aria-hidden="true">{t('gifBadge')}</span></span>
    : <p>{message.text}</p>;
  const viewer = viewing?.picture && <div className="chat-viewer" data-popup-backdrop role="dialog" aria-modal="true" aria-label={t('picture', { name: viewing.name })}
    onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); setViewing(null); } }}>
    <ChatPhoto url={pictureUrl(viewing.picture.id)} width={viewing.picture.width} height={viewing.picture.height} alt={t('picture', { name: viewing.name })} />
    <div className="chat-viewer-actions">
      <a className="button-like" href={viewingBlob ?? pictureUrl(viewing.picture.id)} download={`photo-${viewing.name}.jpg`.replace(/[^\p{L}\p{N} ._-]/gu, '')}><Icon name="download" size={18} />{t('download')}</a>
      {!host && viewing.from !== me && <button type="button" disabled={pending || reported.includes(viewing.id)} onClick={() => report(viewing.id)}>{t(reported.includes(viewing.id) ? 'reported' : 'report')}</button>}
      {host && <button type="button" className="danger" disabled={pending} onClick={() => void submit(`${path}/moderation`, { action: 'remove', messageId: viewing.id }, () => setViewing(null))}>
        <Icon name="trash-2" size={18} />{t('removePicture')}</button>}
      <button type="button" data-popup-close autoFocus onClick={() => setViewing(null)}>{t('closePicture')}</button>
    </div>
  </div>;

  if (host) return <div className="room-chat">
    <p className="hint">{t('retention')}</p>
    {recipient && <label>{t('moderate')}<Dropdown value={recipient} onChange={id => { selectPlayer(id); setDraft(''); }} options={people} /></label>}
    {recipient && <button disabled={pending || !view} type="button" onClick={() =>
      void submit(`${path}/moderation`, { action: 'mute', playerId: recipient, muted: !view?.muted.includes(recipient) }, () => {})}>
      {t(view?.muted.includes(recipient) ? 'unmute' : 'mute')}</button>}
    <div className="chat-log" role="log" aria-label={t('title')} tabIndex={0}>
      {list.length === 0 && <p className="hint">{t('empty')}</p>}
      <ul ref={log}>{list.map(message => <li key={message.id} data-flip-key={message.id} className="theirs"><div className="chat-bubble">
        <strong>{message.name}</strong>{message.reported && <small>{t('reported')} · {t(message.channel)}</small>}{content(message)}
        {state.view.status === 'FINISHED' && state.settings.reactions && message.channel === 'room' &&
          <button type="button" className="small-button" disabled={pending} onClick={() => void submit(`${path}/moderation`, { action: 'show', messageId: message.id }, () => {})}>{t('show')}</button>}
      </div></li>)}</ul>
    </div>
    {notice && <p role="status">{notice}</p>}
    {viewer}
  </div>;

  const tabs = [{ value: 'room' as const, label: t('everyone'), dot: unread.room > 0 && active !== 'room' },
    ...(view?.canTeam ? [{ value: 'team' as const, label: team?.name ?? t('team'), dot: unread.team > 0 && active !== 'team' }] : []),
    ...(people.length ? [{ value: 'private' as const, label: t('private'), dot: unread.private > 0 && active !== 'private' }] : [])];
  const placeholder = active === 'team' ? t('messageTo', { name: team?.name ?? t('team') }) : active === 'private' ? t('messageTo', { name: toName }) : t('messageEveryone');
  return <div className="room-chat chat-phone">
    {tabs.length > 1 && <SheetTabs label={t('title')} value={active} options={tabs} onChange={value => { setChannel(value); setDraft(''); setHolding(null); }} />}
    {active === 'private' && <div className="chat-people" role="group" aria-label={t('to')}>{people.map(person => {
      const count = unread.people.get(person.value) ?? 0;
      return <button key={person.value} type="button" aria-pressed={person.value === recipient} onClick={() => { selectPlayer(person.value); setDraft(''); setHolding(null); }}
        aria-label={count ? `${person.label}, ${translate('phone-menu', 'newCount', { count })}` : person.label}>
        <span className="chat-person-face"><Avatar look={look(person.value)} size={48} />{count > 0 && <span className="chat-person-dot" />}</span><span className="chat-person-name">{person.label}</span></button>; })}</div>}
    <div ref={scroller} className="chat-log" role="log" aria-label={t('title')} tabIndex={0}>
      {list.length === 0 && <p className="chat-empty">{t('empty')} <span>{t(view?.gifs ? 'retentionShortGifs' : 'retentionShort')}</span></p>}
      <ul ref={log}>{list.map(message => { const mine = message.from === me; const open = holding === message.id;
        return <li key={message.id} data-flip-key={message.id} className={mine ? 'mine' : 'theirs'}>
          {!mine && <Avatar look={look(message.from)} size={30} className="chat-face" />}
          <div className="chat-message">{!mine && <span className="chat-name">{message.name}</span>}
            {mine ? <div className="chat-bubble">{content(message)}</div>
              : <div className="chat-bubble" role="button" tabIndex={0} aria-expanded={open} aria-label={`${message.name}: ${message.picture ? t('picture', { name: message.name }) : message.gif ? t('gifFrom', { name: message.name }) : message.text}`}
                onClick={event => { if ((event.target as Element).closest('.chat-picture')) return; setHolding(open ? null : message.id); }}
                onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setHolding(open ? null : message.id); } }}>{content(message)}</div>}
            {open && <div className="chat-hold" role="group" aria-label={message.name}>
              {active !== 'private' && people.some(person => person.value === message.from) && <button type="button" onClick={() => { setChannel('private'); selectPlayer(message.from); setDraft(''); setHolding(null); }}>
                <Icon name="message-square" size={18} />{t('replyPrivately')}</button>}
              <button type="button" className="chat-hold-report" disabled={pending || reported.includes(message.id)} onClick={() => report(message.id)}>
                <Icon name={reported.includes(message.id) ? 'check' : 'flag'} size={18} />{t(reported.includes(message.id) ? 'reported' : 'report')}</button>
            </div>}
          </div>
        </li>; })}</ul>
    </div>
    {blocked ? <p role="status">{t('muted')}</p> : <form onSubmit={event => {
      event.preventDefault();
      if (!draft.trim() || pending) return;
      const data = { channel: active, text: draft, ...(active === 'private' ? { recipientId: recipient } : {}) };
      void submit(path, data, () => setDraft(''));
    }}>
      <label className="chat-line"><span className="visually-hidden">{placeholder}</span>
        <input maxLength={240} value={draft} onChange={event => setDraft(event.target.value)} placeholder={placeholder} />
        {/* GIFs from KLIPY, to the whole room, once the owner has added a key (Admin → GIFs). */}
        {active === 'room' && view?.gifs && onGifs && <button type="button" className="chat-gif-button" aria-haspopup="dialog" aria-label={t('gif')} title={t('gif')} disabled={pending} onClick={onGifs}>
          <span aria-hidden="true">{t('gifBadge')}</span></button>}
        {/* A photo goes to the whole room (canvas page 21); it is kept as long as the chat keeps messages. */}
        {active === 'room' && <span className="chat-photo-button" title={t('photo')}><Icon name="image" size={21} />
          <input className="chat-photo-input" type="file" aria-label={t('photo')} accept="image/png,image/jpeg,image/webp,image/heic" disabled={pending}
            onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void sendPhoto(file); }} /></span>}
      </label>
      <button className="chat-send" aria-label={t('send')} title={t('send')} disabled={pending || !view || !draft.trim() || (active === 'private' && !recipient)}><Icon name="arrow-up" size={22} /></button>
    </form>}
    {notice && <p role="status">{notice}</p>}
    {viewer}
  </div>;
}

/** A chat photo: its space kept (width and height) while it loads, then the photo from memory (chat-picture.ts). */
function ChatPhoto({ url, width, height, alt }: { url: string; width: number; height: number; alt: string }) {
  const blob = useChatPicture(url);
  return blob ? <img src={blob} width={width} height={height} alt={alt} /> : <span className="chat-picture-wait" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-busy="true" style={{ aspectRatio: `${width} / ${height}` }} />;
}
