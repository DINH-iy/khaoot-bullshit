import { useEffect, useId, useSyncExternalStore } from 'react';
import { ChatViewSchema, type ChatMessage } from '@party/contracts';
import { roomApi } from '../room/api.js';

export type ChatView = ReturnType<typeof ChatViewSchema.parse>;

/**
 * One chat feed per room for this phone: the menu's Chat card (unread count, last message, canvas page 51) and the chat
 * itself read the same messages. It asks the server every few seconds while the chat is open and less often while only the
 * menu needs to know about new messages. The server sends only what this player may read (no team or private messages of
 * others); messages of muted players are left out here as well.
 */
type Feed = { view: ChatView | undefined; listeners: Set<() => void>; wants: Map<string, number>; timer: ReturnType<typeof setTimeout> | null; busy: boolean; again: boolean };
const feeds = new Map<string, Feed>();
const feedOf = (path: string) => { let feed = feeds.get(path); if (!feed) { feed = { view: undefined, listeners: new Set(), wants: new Map(), timer: null, busy: false, again: false }; feeds.set(path, feed); } return feed; };

async function sync(path: string) {
  const feed = feedOf(path);
  if (typeof document !== 'undefined' && document.hidden) return;
  // Asked while an answer is on its way (a message just sent): ask once more when it is in, so the new message shows at once.
  if (feed.busy) { feed.again = true; return; }
  feed.busy = true;
  try { feed.view = ChatViewSchema.parse(await roomApi(path)); feed.listeners.forEach(listener => listener()); }
  catch { /* A temporary disconnect is retried on the next tick. */ }
  finally { feed.busy = false; }
  if (feed.again) { feed.again = false; await sync(path); }
}
function schedule(path: string) {
  const feed = feedOf(path);
  if (feed.timer) clearTimeout(feed.timer); feed.timer = null;
  if (!feed.wants.size) return;
  const every = Math.min(...feed.wants.values());
  feed.timer = setTimeout(() => { void sync(path).finally(() => schedule(path)); }, every);
}

/** Asks the chat again now (after sending, or when the phone comes back to the page). */
export function refreshChat(path: string) { void sync(path); }

/** The room's chat for this phone; `every` ms between asks while it is wanted (null: not wanted, nothing asked). */
export function useChatFeed(path: string | null, every: number | null): ChatView | undefined {
  const id = useId();
  useEffect(() => {
    if (!path || every === null) return;
    const feed = feedOf(path); const first = !feed.wants.size || Math.min(...feed.wants.values()) > every;
    feed.wants.set(id, every); if (first || !feed.view) void sync(path); schedule(path);
    const back = () => { if (!document.hidden) void sync(path); };
    document.addEventListener('visibilitychange', back);
    return () => { document.removeEventListener('visibilitychange', back); feed.wants.delete(id); schedule(path); };
  }, [path, every, id]);
  return useSyncExternalStore(listener => {
    if (!path) return () => {};
    const feed = feedOf(path); feed.listeners.add(listener); return () => { feed.listeners.delete(listener); };
  }, () => (path ? feeds.get(path)?.view : undefined), () => undefined);
}

/**
 * What this player has read, kept on the phone per room (owner, 23 Dec 2026: no database change; another phone sees older
 * messages as unread once): the time of the last message seen in the room, the team and each private conversation.
 */
type Marks = { room?: string; team?: string; private?: Record<string, string> };
const NO_MARKS: Marks = {};
const marksKey = (sessionId: string, playerId: string) => `party_chat_read:${sessionId}:${playerId}`;
const readListeners = new Set<() => void>();
const cache = new Map<string, Marks>();
function readMarks(key: string): Marks {
  const known = cache.get(key); if (known) return known;
  let marks: Marks = {};
  try { const parsed = JSON.parse(localStorage.getItem(key) ?? '{}') as unknown; if (parsed && typeof parsed === 'object') marks = parsed as Marks; } catch { /* a fresh start */ }
  cache.set(key, marks); return marks;
}
/** The chat on screen was read up to its newest message (`partner`: the other player of a private conversation). */
export function markChatRead(sessionId: string, playerId: string, channel: ChatMessage['channel'], at: string, partner?: string) {
  const key = marksKey(sessionId, playerId); const marks = readMarks(key);
  const before = channel === 'private' ? marks.private?.[partner ?? ''] : marks[channel];
  if (before && before >= at) return;
  const next: Marks = channel === 'private' ? { ...marks, private: { ...marks.private, [partner ?? '']: at } } : { ...marks, [channel]: at };
  cache.set(key, next);
  try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* only a convenience */ }
  readListeners.forEach(listener => listener());
}

/** The other player of a message in a private conversation. */
export const partnerOf = (message: ChatMessage, me: string | null) => (message.from === me ? message.recipientId : message.from) ?? '';

export type Unread = { total: number; room: number; team: number; private: number; people: Map<string, number>; last: ChatMessage | null };
/** Messages from others not read yet, per channel and per private conversation, and the newest message for the menu's card. */
export function useChatUnread(view: ChatView | undefined, sessionId: string, me: string | null): Unread {
  const key = me ? marksKey(sessionId, me) : '';
  const marks = useSyncExternalStore(listener => { readListeners.add(listener); return () => { readListeners.delete(listener); }; }, () => (key ? readMarks(key) : NO_MARKS), () => NO_MARKS);
  const unread: Unread = { total: 0, room: 0, team: 0, private: 0, people: new Map(), last: null };
  if (!view || !me) return unread;
  const muted = new Set(view.muted);
  for (const message of view.messages) {
    if (muted.has(message.from)) continue;
    unread.last = message;
    if (message.from === me) continue;
    const seen = message.channel === 'private' ? marks.private?.[message.from] : marks[message.channel];
    if (seen && message.at <= seen) continue;
    unread.total++; unread[message.channel]++;
    if (message.channel === 'private') unread.people.set(message.from, (unread.people.get(message.from) ?? 0) + 1);
  }
  return unread;
}
