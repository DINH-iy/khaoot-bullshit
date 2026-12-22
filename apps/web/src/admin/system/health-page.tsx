import { useEffect, useState } from 'react';
import { AdminHealthSchema, type AdminHealth } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { Icon } from '../../presentation/icons.js';
import { navigate } from '../../navigation.js';
import { useRefreshCounts } from '../admin-shell.js';
import { ConfirmDialog } from '../people/person-dialogs.js';
import { duration, explain, type SystemT } from './system-shared.js';
import './system.css';

type Part = AdminHealth['parts'][number];
const NAMES = { server: 'partServer', database: 'partDatabase', answers: 'partAnswers', rooms: 'partRooms', reconnects: 'partReconnects', errors: 'partErrors' } as const;
const LEVELS = { ok: 'levelOk', check: 'levelCheck', problem: 'levelProblem' } as const;
const SUMMARY = { ok: 'healthOk', check: 'healthCheck', problem: 'healthProblem' } as const;
const BANNER_ICON = { ok: 'circle-check', check: 'triangle-alert', problem: 'circle-x' } as const;

/** A card's big number and the words under it (board Adm_health: “99.98%” · “up 12 days”). */
function figure(t: SystemT, part: Part, health: AdminHealth): { value: string; note: string } {
  const value = part.value;
  switch (part.key) {
    case 'server': return { value: value === null ? t('unknown') : `${(value * 100).toFixed(2)}%`, note: t('noteUp', { time: duration(t, health.uptimeSeconds) }) };
    case 'database': return { value: value === null ? t('unknown') : `${value} ms`, note: t('noteAnswerTime') };
    case 'answers': return { value: value === null ? t('unknown') : `${value} ms`, note: t('noteMedian') };
    case 'rooms': return { value: (value ?? 0).toLocaleString('en'), note: t('noteWaiting') };
    case 'reconnects': return { value: String(value ?? 0), note: part.level === 'ok' ? t('noteReconnectsOk') : t('noteReconnectsHigh') };
    case 'errors': return { value: String(value ?? 0), note: t('noteDay') };
  }
}
const agoWords = (t: SystemT, seconds: number) => seconds < 5 ? t('checkedNow') : seconds < 60 ? t('checkedSeconds', { count: seconds }) : t('checkedMinutes', { count: Math.floor(seconds / 60) });

/**
 * Admin → Health (board Adm_health): one verdict on top, then six cards with one number each. A card opens its
 * numbers and, for rooms and errors, what can be done about them. Refreshes every 15 seconds.
 */
export function HealthPage() {
  const t = useTexts('admin-system'); const refreshCounts = useRefreshCounts();
  const [data, setData] = useState<AdminHealth>(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Part['key'] | null>(null); const [note, setNote] = useState(''); const [asking, setAsking] = useState(false);
  const [, tick] = useState(0);
  const load = () => { setBusy(true); return roomApi<unknown>('/api/host/admin/health').then(raw => { setData(AdminHealthSchema.parse(raw)); setError(''); })
    .catch(cause => setError(explain(t, cause))).finally(() => setBusy(false)); };
  useEffect(() => {
    void load(); const timer = setInterval(() => void load(), 15_000); const clock = setInterval(() => tick(value => value + 1), 5000);
    return () => { clearInterval(timer); clearInterval(clock); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const recover = (action: 'retry-updates' | 'clear-finished-updates' | 'review-problems') => {
    if (!data) return Promise.resolve();
    setNote('');
    return roomApi<{ affected: number }>('/api/host/admin/health/recover', action === 'review-problems' ? { action, checkedAt: data.checkedAt } : { action })
      .then(({ affected }) => {
        setNote(t(action === 'retry-updates' ? 'queued' : action === 'clear-finished-updates' ? 'cleared' : 'reviewed', { count: affected }));
        refreshCounts(); return load();
      });
  };
  const run = (action: 'retry-updates' | 'review-problems') => { setBusy(true); void recover(action).catch(cause => setError(explain(t, cause))).finally(() => setBusy(false)); };

  if (!data) return <div className="sy-page">{error ? <p role="alert" className="aui-error">{error}</p> : <p role="status" className="aui-sub">{t('checking')}</p>}</div>;
  const attention = data.parts.filter(part => part.level !== 'ok').length; const total = data.parts.length;
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(data.checkedAt)) / 1000));
  const shown = data.parts.find(part => part.key === open);
  return <div className="sy-page">
    <section className={`aui-card sy-verdict level-${data.level}`} aria-live="polite">
      <Icon name={BANNER_ICON[data.level]} size={22} />
      <span className="sy-two sy-grow"><strong>{t(SUMMARY[data.level])}</strong>
        <span className="aui-sub">{t('checkedAgo', { time: agoWords(t, seconds) })} · {attention ? t(attention === 1 ? 'needAttention' : 'needAttentionMany', { count: attention, total }) : t('allFine', { total })}</span></span>
      <Button kind="secondary" icon="refresh-cw" label={t('checkAgain')} busy={busy} onClick={() => void load()} />
    </section>
    {error && <p role="alert" className="aui-error">{error}</p>}
    {note && <p role="status" className="aui-sub">{note}</p>}
    <div className="sy-checks">{data.parts.map(part => { const { value, note: words } = figure(t, part, data);
      return <button key={part.key} type="button" className={`aui-card sy-check ui-press level-${part.level}${open === part.key ? ' on' : ''}`} aria-expanded={open === part.key}
        aria-controls="sy-check-details" onClick={() => setOpen(open === part.key ? null : part.key)}>
        <span className="sy-check-head"><span className="aui-dot" aria-hidden="true" /><span className="sy-grow sy-check-name">{t(NAMES[part.key])}</span><span className="aui-sub">{t(LEVELS[part.level])}</span></span>
        <span className="sy-check-value">{value}</span><span className="aui-sub">{words}</span>
      </button>; })}</div>
    {shown && <section id="sy-check-details" className="aui-card sy-details" aria-label={t('detailsOf', { name: t(NAMES[shown.key]) })}>
      <dl>{shown.facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
      {shown.key === 'rooms' && <div className="sy-actions">
        <Button kind="secondary" size="sm" label={t('viewRooms')} onClick={() => navigate('/?admin=rooms')} />
        {Boolean(data.recovery?.retryable) && <Button kind="secondary" size="sm" disabled={busy} label={t('retryUpdates')} onClick={() => run('retry-updates')} />}
        {Boolean(data.recovery?.obsolete) && <Button kind="ghost" size="sm" className="sy-danger" disabled={busy} label={t('clearUpdates')} onClick={() => setAsking(true)} />}
      </div>}
      {shown.key === 'errors' && <div className="sy-actions">
        <Button kind="secondary" size="sm" label={t('openLogs')} onClick={() => navigate('/?admin=logs')} />
        {Boolean(data.recovery?.unreviewed) && <Button kind="secondary" size="sm" disabled={busy} label={t('markReviewed')} onClick={() => run('review-problems')} />}
      </div>}
    </section>}
    {asking && <ConfirmDialog title={t('clearAsk')} sub={t('clearAskSub')} action={t('clearAction')} onClose={() => setAsking(false)} onConfirm={() => recover('clear-finished-updates')} />}
  </div>;
}
