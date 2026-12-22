import { useEffect, useMemo, useState } from 'react';
import { LogListSchema, type LogSummary } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { AdminSeg, SearchField } from '../admin-ui.js';
import { copyText } from '../feedback/feedback-page.js';
import { shortDevice } from '../feedback/device-name.js';
import { LogDetailView } from './log-detail.js';
import { explain, type SystemT } from './system-shared.js';
import './system.css';

type Filter = 'all' | 'problems' | 'reconnects';
type Level = 'ERROR' | 'WARN' | 'INFO';
const FILTER_TEXT = { all: 'logEverything', problems: 'logProblems', reconnects: 'logReconnects' } as const;
const isProblem = (item: LogSummary) => item.source === 'server' || item.reason === 'problem';
/** The board's level word: errors (the server's, a device's problem), warnings (a report with feedback, reconnects), the rest info. */
export const levelOf = (item: LogSummary): Level => isProblem(item) ? 'ERROR' : item.reason === 'feedback' || item.reconnects > 0 ? 'WARN' : 'INFO';

/** Who sent it, as the board writes it: “Mila · iPhone”, “Host · Chrome”, “TV · Chrome”, “Server”. */
export function whoWords(t: SystemT, item: LogSummary) {
  if (item.source === 'server') return t('logServer');
  const who = item.who.startsWith('Player ') ? item.who.slice(7) : item.who === 'Host screen' ? t('logHost') : item.who === 'Shared screen' ? t('logTv') : item.who === 'Player' ? t('logDevice') : item.who;
  const device = item.userAgent ? shortDevice(item.userAgent) : null;
  return device ? `${who} · ${device}` : who;
}
/** The room column: the room code, or an arcade lobby's name. */
const placeWords = (item: LogSummary) => item.place?.match(/Room ([A-Z0-9-]+)/)?.[1] ?? item.place?.replace(/^Arcade /, '') ?? '—';
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const timeWords = (iso: string, now = new Date()) => { const at = new Date(iso);
  return sameDay(at, now) ? at.toLocaleTimeString('en-GB', { hour12: false }) : at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
const message = (t: SystemT, item: LogSummary) => item.reconnects > 0 && item.reason !== 'problem' ? t('reconnectsSummary', { summary: item.summary, count: item.reconnects }) : item.summary;

/**
 * Admin → Device logs (board Adm_logs): one line per log a phone, screen or the server sent, newest first, with its
 * level, who, room and what. A line opens the log underneath. Kept 30 days.
 */
export function LogsPage() {
  const t = useTexts('admin-system');
  const [items, setItems] = useState<LogSummary[]>(); const [error, setError] = useState('');
  // `?admin=logs&log=<id>` (a feedback report's “Open the 2 min before”): that one log, opened.
  const [linked] = useState(() => new URLSearchParams(location.search).get('log') ?? '');
  const [filter, setFilter] = useState<Filter>('all'); const [search, setSearch] = useState(linked); const [open, setOpen] = useState<string | null>(linked || null);
  const [copied, setCopied] = useState('');
  useEffect(() => { void roomApi<unknown>('/api/host/logs').then(data => { setItems(LogListSchema.parse(data).items); setError(''); }).catch(cause => setError(explain(t, cause))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const query = search.trim().toLowerCase();
  const shown = useMemo(() => (items ?? []).filter(item => (filter === 'all' || (filter === 'problems' ? isProblem(item) : item.reconnects > 0))
    && (!query || `${item.id} ${item.summary} ${item.place ?? ''} ${whoWords(t, item)} ${item.requestId ?? ''} ${item.sessionId ?? ''}`.toLowerCase().includes(query))), [items, filter, query, t]);
  const copyAll = async () => {
    const text = shown.map(item => [new Date(item.createdAt).toISOString(), levelOf(item).padEnd(5), whoWords(t, item), placeWords(item), message(t, item)].join('  ')).join('\n');
    setCopied(await copyText(text) ? t('copied') : t('copyBlocked')); setTimeout(() => setCopied(''), 2000);
  };

  return <div className="sy-page">
    <div className="sy-bar">
      <SearchField value={search} onChange={setSearch} placeholder={t('logSearch')} width={280} />
      <AdminSeg label={t('logFilter')} mode="filter" value={filter} onChange={setFilter} options={(['all', 'problems', 'reconnects'] as const).map(value => ({ value, label: t(FILTER_TEXT[value]) }))} />
      <span className="sy-right"><Button kind="ghost" {...copied === t('copied') ? { icon: 'check' as const } : {}} label={copied || t('copyText')} disabled={!shown.length} onClick={() => void copyAll()} /></span>
    </div>
    {error && <p role="alert" className="aui-error">{error}</p>}
    {!items && !error && <p role="status" className="aui-sub">{t('loading')}</p>}
    {items && <div className="aui-card sy-logs" role="list" aria-label={t('logList')}>
      {shown.map(item => { const level = levelOf(item);
        return <div key={item.id} role="listitem" className="sy-log-item">
          <button type="button" className={`aui-row sy-log${open === item.id ? ' on' : ''}`} aria-expanded={open === item.id} onClick={() => setOpen(open === item.id ? null : item.id)}>
            <time className="aui-muted sy-log-time" dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString()}>{timeWords(item.createdAt)}</time>
            <span className={`sy-log-level level-${level.toLowerCase()}`}>{level}</span>
            <span className="sy-log-who aui-ell">{whoWords(t, item)}</span>
            <span className="sy-log-room aui-muted aui-ell">{placeWords(item)}</span>
            <span className="sy-grow aui-ell">{message(t, item)}</span>
          </button>
          {open === item.id && <LogDetailView id={item.id} />}
        </div>; })}
      {!shown.length && <p className="sy-empty aui-sub">{items.length ? t('noLogsHere') : t('noLogs')}</p>}
    </div>}
  </div>;
}
