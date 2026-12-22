import { useEffect, useMemo, useState } from 'react';
import { FeedbackItemSchema, FeedbackListSchema, type FeedbackItem, type FeedbackUpdate } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { AdminHeaderActions, useRefreshCounts } from '../admin-shell.js';
import { AdminSeg, SearchField } from '../admin-ui.js';
import { ConfirmDialog } from '../people/person-dialogs.js';
import { whenWords } from '../people/seen.js';
import { feedbackText } from './feedback-text.js';
import { shortDevice } from './device-name.js';
import { FeedbackDetail, KindBadge, STATUS_KEYS } from './feedback-detail.js';
import './feedback.css';

type StatusFilter = 'open' | 'done' | 'all';
type KindFilter = 'all' | 'problems' | 'ideas';
const OPEN: readonly FeedbackItem['status'][] = ['new', 'planned', 'in_progress'];
const statusMatches = (filter: StatusFilter, item: FeedbackItem) => filter === 'all' || (filter === 'open') === OPEN.includes(item.status);
// Problems are bug reports; ideas are feature requests and minigame ideas (owner's choice, 20 Dec 2026).
const kindMatches = (filter: KindFilter, item: FeedbackItem) => filter === 'all' || (filter === 'problems') === (item.kind === 'bug');
export const copyText = async (text: string) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };

/**
 * Admin → Feedback (board Adm_feedback): reports from testers, the list on the left (open first by default) and the
 * chosen report on the right with its status, the device's last two minutes and the owner's own tools. On a
 * phone the list and the report take turns.
 */
export function FeedbackPage() {
  const t = useTexts('admin-feedback'); const refreshCounts = useRefreshCounts();
  const [items, setItems] = useState<FeedbackItem[]>(); const [error, setError] = useState('');
  const [status, setStatus] = useState<StatusFilter>('open'); const [kind, setKind] = useState<KindFilter>('all'); const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<string | null>(null); const [reading, setReading] = useState(false);
  const [ask, setAsk] = useState<'done' | null>(null); const [copied, setCopied] = useState('');
  const explain = (cause: unknown) => setError(cause instanceof Error && cause.message === 'UNAUTHORIZED' ? t('errorSignedOut') : t('errorServer'));
  const load = () => roomApi<unknown>('/api/host/feedback').then(data => { setItems(FeedbackListSchema.parse(data).items); setError(''); }).catch(explain);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const query = search.trim().toLowerCase();
  const shown = useMemo(() => (items ?? []).filter(item => statusMatches(status, item) && kindMatches(kind, item)
    && (!query || `${item.id} ${item.title} ${item.details} ${item.reporterName ?? ''} ${item.ownerNote ?? ''}`.toLowerCase().includes(query))), [items, status, kind, query]);
  const report = shown.find(item => item.id === chosen) ?? shown[0];
  const notDone = shown.filter(item => item.status !== 'done' && item.status !== 'declined');

  const update = async (id: string, change: FeedbackUpdate) => {
    try { const saved = FeedbackItemSchema.parse(await roomApi(`/api/host/feedback/${id}`, change, 'PUT')); setItems(list => list?.map(item => item.id === id ? saved : item)); refreshCounts(); }
    catch (cause) { explain(cause); }
  };
  const removed = (id: string) => { setItems(list => list?.filter(item => item.id !== id)); setReading(false); refreshCounts(); };
  const copy = async (key: string, text: string) => { setCopied(await copyText(text) ? key : 'failed'); setTimeout(() => setCopied(''), 2000); };
  const open = (id: string) => { setChosen(id); setReading(true); };

  // Refresh spins while it loads (docs/design/style.md › Icons show the state they control).
  const [refreshing, setRefreshing] = useState(false);
  return <div className="fb-page">
    <AdminHeaderActions><Button kind="secondary" icon="refresh-cw" label={t('refresh')} busy={refreshing}
      onClick={() => { setRefreshing(true); refreshCounts(); void load().finally(() => setRefreshing(false)); }} /></AdminHeaderActions>
    <div className="fb-tools">
      <AdminSeg mode="filter" label={t('statusFilter')} value={status} onChange={setStatus}
        options={[{ value: 'open', label: t('filterOpen') }, { value: 'done', label: t('filterDone') }, { value: 'all', label: t('filterAll') }]} />
      <AdminSeg mode="filter" label={t('kindFilter')} value={kind} onChange={setKind}
        options={[{ value: 'all', label: t('kindAll') }, { value: 'problems', label: t('kindProblems') }, { value: 'ideas', label: t('kindIdeas') }]} />
      {items && shown.length > 0 && <span className="fb-bulk">
        <Button kind="ghost" size="sm" icon={copied === 'all' ? 'check' : 'copy'} label={copied === 'all' ? t('copied') : t('copyShown', { count: shown.length })}
          onClick={() => void copy('all', shown.map(feedbackText).join('\n\n'))} />
        {notDone.length > 0 && <Button kind="ghost" size="sm" icon="check-check" label={t('markShown', { count: notDone.length })} onClick={() => setAsk('done')} />}
      </span>}
      <span className="fb-gap" />
      <SearchField value={search} onChange={setSearch} placeholder={t('search')} width={260} />
    </div>
    {error && <p role="alert" className="aui-error">{error}</p>}
    {copied === 'failed' && <p role="alert" className="aui-error">{t('copyBlocked')}</p>}
    {!items && !error && <p role="status" className="aui-sub">{t('loading')}</p>}
    {items && <div className={`fb-grid${reading && report ? ' reading' : ''}`}>
      <section className="aui-card fb-list" aria-label={t('reports')}>
        {shown.length ? <ul>{shown.map(item => <ReportLine key={item.id} item={item} on={item.id === report?.id} onOpen={() => open(item.id)} />)}</ul>
          : <p className="fb-empty aui-sub">{items.length ? t('emptyFilter') : t('empty')}</p>}
      </section>
      <section className="aui-card fb-detail" aria-label={report ? report.title : t('reports')}>
        {report ? <FeedbackDetail key={report.id} item={report} copied={copied === report.id} onBack={() => setReading(false)}
          onUpdate={change => update(report.id, change)} onCopy={() => void copy(report.id, feedbackText(report))} onRemoved={() => removed(report.id)} />
          : <p className="fb-empty aui-sub">{t('pickReport')}</p>}
      </section>
    </div>}
    {ask === 'done' && <ConfirmDialog danger={false} title={t(notDone.length === 1 ? 'markAskOne' : 'markAsk', { count: notDone.length })} sub={t('markAskSub')} action={t('markAction')}
      onClose={() => setAsk(null)} onConfirm={() => roomApi('/api/host/feedback/mark-done', { ids: notDone.map(item => item.id) }).then(async () => { await load(); refreshCounts(); })} />}
  </div>;
}

/** One report in the list (64 high): its kind and title, who, on what and when; its status on the right. */
function ReportLine({ item, on, onOpen }: { item: FeedbackItem; on: boolean; onOpen: () => void }) {
  const t = useTexts('admin-feedback'); const tp = useTexts('admin-people'); const when = whenWords(item.createdAt);
  const meta = [item.reporterName ?? t('someone'), shortDevice(item.context.userAgent), tp(when.key, when.vars), item.attachmentType ? t('attachment') : null].filter(Boolean).join(' · ');
  return <li><button type="button" className={`aui-row fb-line${on ? ' on' : ''}`} aria-current={on ? 'true' : undefined} onClick={onOpen}>
    <span className="fb-line-text"><span className="fb-line-title"><KindBadge kind={item.kind} /><span className="aui-ell">{item.title}</span></span>
      <span className="aui-sub aui-ell">{meta}</span></span>
    <span className="aui-badge">{t(STATUS_KEYS[item.status])}</span>
  </button></li>;
}
