import { isKlipyUrl, KlipyKeysForPhoneSchema } from '@party/contracts';
import { roomApi } from '../room/api.js';

/**
 * KLIPY GIFs and stickers for the chat (decision 3, 11 Dec 2026). KLIPY's terms want every request and every media
 * load to come from the player's own device, so this phone calls KLIPY itself with the owner's keys (Admin → GIFs).
 * When a key fails (its rate limit, or no longer valid) the phone moves on to the next one and remembers that.
 * Results keep KLIPY's order; nothing is stored. The fields below follow KLIPY's response (file → size → format);
 * anything that does not fit, or whose media is not on KLIPY, is left out.
 */
export type KlipyTab = 'gifs' | 'stickers' | 'trending';
export interface KlipyItem { id: string; slug: string; title: string; preview: Media; send: Media }
interface Media { url: string; width: number; height: number }

const API = 'https://api.klipy.com/api/v1';
let keys: { room: string; list: string[] } | null = null;
let working = 0;

async function roomKeys(sessionId: string) {
  if (keys?.room !== sessionId) keys = { room: sessionId, list: KlipyKeysForPhoneSchema.parse(await roomApi(`/api/rooms/${sessionId}/chat/gif-keys`)).keys };
  return keys.list;
}

/** A random id of this phone for KLIPY's customer_id (KLIPY asks for one); nothing about the player. */
function customerId() {
  try {
    const stored = localStorage.getItem('party-klipy-customer'); if (stored) return stored;
    const made = crypto.randomUUID(); localStorage.setItem('party-klipy-customer', made); return made;
  } catch { return 'party-phone'; }
}

function media(value: unknown): Media | null {
  if (!value || typeof value !== 'object') return null;
  const { url, width, height } = value as Record<string, unknown>;
  return typeof url === 'string' && isKlipyUrl(url) && typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0
    ? { url, width: Math.round(width), height: Math.round(height) } : null;
}
function pick(file: Record<string, unknown>, sizes: string[], formats: string[]) {
  for (const size of sizes) {
    const entry = file[size]; if (!entry || typeof entry !== 'object') continue;
    for (const format of formats) { const found = media((entry as Record<string, unknown>)[format]); if (found) return found; }
  }
  return null;
}
export function parseKlipy(body: unknown): { items: KlipyItem[]; more: boolean } {
  const outer = body as { result?: unknown; data?: { data?: unknown; has_next?: unknown } } | null;
  const list = Array.isArray(outer?.data?.data) ? outer.data.data : [];
  const items: KlipyItem[] = [];
  for (const raw of list as Record<string, unknown>[]) {
    const file = raw?.['file']; if (!file || typeof file !== 'object') continue;
    const preview = pick(file as Record<string, unknown>, ['sm', 'xs', 'md'], ['webp', 'gif']);
    const send = pick(file as Record<string, unknown>, ['md', 'sm', 'hd', 'xs'], ['gif', 'webp']);
    if (!preview || !send) continue;
    items.push({ id: String(raw['id'] ?? raw['slug']), slug: String(raw['slug'] ?? raw['id'] ?? ''), title: typeof raw['title'] === 'string' ? raw['title'] : '', preview, send });
  }
  return { items, more: outer?.data?.has_next === true };
}

/** One page of GIFs, stickers or trending GIFs, trying the owner's keys in turn. */
export async function klipyPage(sessionId: string, tab: KlipyTab, query: string, page: number, signal?: AbortSignal) {
  const list = await roomKeys(sessionId); if (!list.length) throw new Error('NO_KEY');
  const kind = tab === 'stickers' ? 'stickers' : 'gifs';
  const path = tab !== 'trending' && query.trim() ? 'search' : 'trending';
  const params = new URLSearchParams({ page: String(page), per_page: '24', customer_id: customerId(), content_filter: 'medium', locale: navigator.language.slice(-2).toLowerCase() });
  if (path === 'search') params.set('q', query.trim());
  for (let tried = 0; tried < list.length; tried += 1) {
    const index = (working + tried) % list.length;
    try {
      const response = await fetch(`${API}/${encodeURIComponent(list[index]!)}/${kind}/${path}?${params}`, { signal: signal ?? null, credentials: 'omit', referrerPolicy: 'no-referrer' });
      const body = await response.json() as { result?: unknown };
      if (response.ok && body.result !== false) { working = index; return parseKlipy(body); }
    } catch (error) { if (signal?.aborted) throw error; }
  }
  throw new Error('KLIPY_UNAVAILABLE');
}

/** Tells KLIPY a GIF was shared (it asks for this); a failure does not matter. */
export function klipyShared(tab: KlipyTab, item: KlipyItem, query: string) {
  const key = keys?.list[working]; if (!key || !item.slug) return;
  const kind = tab === 'stickers' ? 'stickers' : 'gifs';
  void fetch(`${API}/${encodeURIComponent(key)}/${kind}/share/${encodeURIComponent(item.slug)}`, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
    headers: { 'content-type': 'application/json' }, body: JSON.stringify({ customer_id: customerId(), q: query }) }).catch(() => {});
}
