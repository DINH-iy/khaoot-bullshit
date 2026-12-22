import { useEffect, useState } from 'react';
import { LogDetailSchema, type DeviceEvent, type LogDetail } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { UNEXPECTED_CODES } from '../../diagnostics/device-log.js';
import { copyText } from '../feedback/feedback-page.js';
import { logText } from '../logs-text.js';
import type { SystemT } from './system-shared.js';

/** One device log, opened under its line: the server's error, the device's numbers, nearby server errors and its timeline. */
export function LogDetailView({ id }: { id: string }) {
  const t = useTexts('admin-system');
  const [detail, setDetail] = useState<LogDetail>(); const [failed, setFailed] = useState(false); const [copied, setCopied] = useState('');
  useEffect(() => { void roomApi<unknown>(`/api/host/logs/${id}`).then(data => setDetail(LogDetailSchema.parse(data))).catch(() => setFailed(true)); }, [id]);
  if (failed) return <div className="sy-log-detail"><p role="alert" className="aui-error">{t('logLoadFailed')}</p></div>;
  if (!detail) return <div className="sy-log-detail"><p role="status" className="aui-sub">{t('loading')}</p></div>;
  const copy = async () => { setCopied(await copyText(logText(detail)) ? t('copied') : t('copyBlocked')); setTimeout(() => setCopied(''), 2000); };
  return <div className="sy-log-detail">
    {detail.server && <ServerError t={t} problem={detail.server} />}
    {detail.stats && <Stats t={t} detail={detail} />}
    {detail.related.length > 0 && <section className="sy-log-related" aria-label={t('logNearby')}>
      <h3 className="aui-lbl">{t('logNearby')}</h3>
      {detail.related.map(related => <div key={related.id}><p className="aui-sub">{new Date(related.createdAt).toLocaleTimeString()}{related.requestId && <> · <code>{related.requestId.slice(0, 8)}</code></>}</p><ServerError t={t} problem={related.server} /></div>)}
    </section>}
    {detail.events.length > 0 && <Timeline t={t} events={detail.events} />}
    <div className="sy-actions"><Button kind="secondary" size="sm" icon={copied === t('copied') ? 'check' : 'copy'} label={copied || t('copyLog')} onClick={() => void copy()} /></div>
  </div>;
}

function ServerError({ t, problem }: { t: SystemT; problem: NonNullable<LogDetail['server']> }) {
  return <div className="sy-log-server">
    <p><strong>{problem.message}</strong></p>
    <p className="aui-sub">{t('logAskedBy', { where: problem.where, actor: problem.actor })}</p>
    {problem.stack.length > 0 && <pre>{problem.stack.join('\n')}</pre>}
  </div>;
}

const ms = (value: number) => value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value} ms`;
function Stats({ t, detail }: { t: SystemT; detail: LogDetail }) {
  const stats = detail.stats!; const device = detail.device;
  const figures: [string, string, string][] = [
    [t('statAnswers'), stats.requests ? ms(stats.requests.median) : '–', stats.requests ? t('statAnswersNote', { max: ms(stats.requests.max), count: stats.requests.count }) : t('statNone')],
    [t('statConnection'), stats.heartbeat ? ms(stats.heartbeat.median) : '–', stats.heartbeat ? t('statConnectionNote', { max: ms(stats.heartbeat.max) }) : t('statNotInRoom')],
    [t('statBusy'), stats.longTasks ? String(stats.longTasks.count) : '–', stats.longTasks ? t('statBusyNote', { max: ms(stats.longTasks.max) }) : t('statNotMeasured')],
    [t('statReconnects'), String(stats.reconnects), device ? `${device.viewport.width}×${device.viewport.height} · ${device.id}` : ''],
  ];
  return <>
    <ul className="sy-log-stats">{figures.map(([label, value, note]) => <li key={label} className="aui-card"><span className="aui-sub">{label}</span><strong>{value}</strong><small className="aui-sub">{note}</small></li>)}</ul>
    {device && <p className="aui-sub sy-log-agent">{device.userAgent}</p>}
  </>;
}

const clock = (at: number) => { const time = new Date(at); return `${time.toLocaleTimeString([], { hour12: false })}.${String(Math.floor(time.getMilliseconds() / 100))}`; };
const badCode = (event: DeviceEvent) => event.kind === 'error' || (event.code !== undefined && (UNEXPECTED_CODES.has(event.code) || /^5\d\d$/.test(event.code) || event.code === 'no connection'));
function Timeline({ t, events }: { t: SystemT; events: DeviceEvent[] }) {
  // Scrolls sideways on a narrow screen; focusable so the keyboard can scroll it too.
  return <div className="sy-timeline-wrap" tabIndex={0} role="region" aria-label={t('timelineRegion')}><table className="sy-timeline">
    <caption>{t('timeline')}</caption>
    <thead><tr><th scope="col">{t('colTime')}</th><th scope="col">{t('colKind')}</th><th scope="col">{t('colWhat')}</th><th scope="col">{t('colAnswer')}</th><th scope="col" className="num">{t('colTook')}</th><th scope="col">{t('colScreen')}</th></tr></thead>
    <tbody>{events.map((event, index) => <tr key={index} className={badCode(event) ? 'log-bad' : undefined}>
      <td>{clock(event.at)}</td><td>{event.kind}</td>
      <td>{event.what}{event.n ? ` ×${event.n}` : ''}</td>
      <td>{event.code ?? ''}{event.requestId && <small> · {event.requestId.slice(0, 8)}</small>}</td>
      <td className="num">{event.ms !== undefined ? ms(event.ms) : ''}</td><td>{event.screen}</td>
    </tr>)}</tbody>
  </table></div>;
}
