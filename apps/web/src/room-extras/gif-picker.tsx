import { useEffect, useRef, useState } from 'react';
import { roomApi } from '../room/api.js';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { CHAT_TEXTS } from './chat.text.js';
import { klipyPage, klipyShared, type KlipyItem, type KlipyTab } from './klipy.js';

const TABS: KlipyTab[] = ['gifs', 'stickers', 'trending'];

/**
 * The GIF picker (board DockGifs): search KLIPY, GIFs · Stickers · Trending, two columns in KLIPY's order, tap to send
 * to the room. "Search KLIPY" in the box and "Powered by KLIPY" at the foot are KLIPY's attribution.
 */
export function GifPicker({ sessionId, onSent }: { sessionId: string; onSent: () => void }) {
  const t = useTexts(CHAT_TEXTS);
  const [tab, setTab] = useState<KlipyTab>('gifs');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<KlipyItem[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const asked = useRef(0);
  // A new search waits for a short pause in typing; a new tab or page asks at once.
  useEffect(() => {
    const ask = ++asked.current; const controller = new AbortController();
    const timer = setTimeout(() => {
      setState('loading');
      klipyPage(sessionId, tab, tab === 'trending' ? '' : query, page, controller.signal)
        .then(result => { if (ask !== asked.current) return; setItems(previous => page === 1 ? result.items : [...previous, ...result.items]); setMore(result.more); setState('ready'); })
        .catch(() => { if (ask === asked.current && !controller.signal.aborted) setState('failed'); });
    }, page === 1 && query ? 350 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [sessionId, tab, query, page]);
  const send = async (item: KlipyItem) => {
    setSending(true); setNotice('');
    try { await roomApi(`/api/rooms/${sessionId}/chat/gif`, { url: item.send.url, width: item.send.width, height: item.send.height }); klipyShared(tab, item, query); onSent(); }
    catch { setNotice(t('gifSendFailed')); }
    finally { setSending(false); }
  };
  const columns: KlipyItem[][] = [[], []]; const heights = [0, 0];
  // Masonry in KLIPY's order: each GIF goes to the shorter column.
  for (const item of items) { const column = heights[0]! <= heights[1]! ? 0 : 1; columns[column]!.push(item); heights[column]! += item.preview.height / item.preview.width; }
  return <div className="gif-picker">
    <label className="gif-search"><Icon name="search" size={16} /><span className="visually-hidden">{t('searchKlipy')}</span>
      <input type="search" value={query} placeholder={t('searchKlipy')} enterKeyHint="search"
        onChange={event => { setQuery(event.target.value); setPage(1); if (tab === 'trending' && event.target.value) setTab('gifs'); }} /></label>
    <div className="gif-tabs" role="group" aria-label={t('gifTabs')}>
      {TABS.map(value => <button type="button" key={value} aria-pressed={tab === value} onClick={() => { setTab(value); setPage(1); if (value === 'trending') setQuery(''); }}>{t(value)}</button>)}
    </div>
    <div className="gif-results" aria-busy={state === 'loading'}>
      {state === 'failed' && <p role="status" className="gif-note">{t('gifFailed')}</p>}
      {state === 'ready' && !items.length && <p role="status" className="gif-note">{t('noGifs')}</p>}
      <div className="gif-grid">{columns.map((column, index) => <ul key={index}>{column.map(item => <li key={item.id}>
        <button type="button" className="gif-item" disabled={sending} aria-label={item.title || t('gifBadge')} onClick={() => void send(item)}>
          <img src={item.preview.url} width={item.preview.width} height={item.preview.height} alt="" loading="lazy" referrerPolicy="no-referrer" /></button>
      </li>)}</ul>)}</div>
      {more && state === 'ready' && <button type="button" className="gif-more" onClick={() => setPage(page + 1)}>{t('moreGifs')}</button>}
    </div>
    {notice && <p role="status" className="gif-note">{notice}</p>}
    <p className="gif-foot"><span>{t('tapToSend')}</span><strong>{t('poweredBy')}</strong></p>
  </div>;
}
