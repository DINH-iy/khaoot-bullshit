import { useEffect, useState } from 'react';
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, type FeedbackItem, type FeedbackUpdate } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { Dropdown } from '../../ui/dropdown.js';
import { Icon } from '../../presentation/icons.js';
import { navigate } from '../../navigation.js';
import { AdminSeg } from '../admin-ui.js';
import { adminHref } from '../admin-sections.js';
import { ConfirmDialog } from '../people/person-dialogs.js';
import { fullMoment, whenWords } from '../people/seen.js';
import { deviceName } from './device-name.js';
import { sourcePath } from './feedback-text.js';

type Key = TextKeyOf<'admin-feedback'>;
export const STATUS_KEYS: Record<FeedbackItem['status'], Key> = { new: 'statusNew', planned: 'statusPlanned', in_progress: 'statusInProgress', done: 'statusDone', declined: 'statusDeclined' };
const KIND_KEYS: Record<FeedbackItem['kind'], Key> = { bug: 'kindBug', feature: 'kindFeature', minigame: 'kindMinigame' };

/** Problem in red, an idea in blue (board Adm_feedback). */
export function KindBadge({ kind }: { kind: FeedbackItem['kind'] }) {
  const t = useTexts('admin-feedback');
  return <span className={`fb-kind ${kind === 'bug' ? 'problem' : 'idea'}`}>{t(KIND_KEYS[kind])}</span>;
}

/**
 * The chosen report (board Adm_feedback's right side): what was written, the attachment, its status, the device's
 * last two minutes and Copy / Delete; then what the board leaves out: its kind, what the reporter pointed at,
 * the owner's note and the report's id.
 */
export function FeedbackDetail({ item, copied, onUpdate, onCopy, onRemoved, onBack }: {
  item: FeedbackItem; copied: boolean; onUpdate: (change: FeedbackUpdate) => Promise<void>; onCopy: () => void; onRemoved: () => void; onBack: () => void;
}) {
  const t = useTexts('admin-feedback'); const tp = useTexts('admin-people');
  const [asking, setAsking] = useState(false);
  const { device, browser } = deviceName(item.context.userAgent); const when = whenWords(item.createdAt);
  const meta = [item.reporterName ?? t('someone'), [device, browser].filter(Boolean).join(', '), item.context.screen, tp(when.key, when.vars)].filter(Boolean).join(' · ');
  const logHref = `${adminHref('logs')}&log=${item.id}`;
  return <div className="fb-read">
    <button type="button" className="fb-back ui-press" onClick={onBack}><Icon name="chevron-left" size={14} />{t('allReports')}</button>
    <h2 className="fb-title"><KindBadge kind={item.kind} /><span>{item.title}</span></h2>
    <p className="aui-sub fb-meta" title={fullMoment(item.createdAt)}>{meta}</p>
    {item.details && <p className="fb-details">{item.details}</p>}
    {item.attachmentType && <Attachment id={item.id} video={item.attachmentType.startsWith('video/')} />}
    <div className="fb-row"><span className="fb-label">{t('status')}</span>
      <AdminSeg mode="filter" label={t('statusOf', { title: item.title })} value={item.status} onChange={status => void onUpdate({ status })}
        options={FEEDBACK_STATUSES.map(value => ({ value, label: t(STATUS_KEYS[value]) }))} /></div>
    <div className="fb-row"><span className="fb-label">{t('deviceLog')}</span>
      {item.hasLog ? <Button kind="secondary" label={t('openLog')} onClick={() => navigate(logHref)} /> : <span className="aui-sub">{t('noLog')}</span>}
      <Button kind="ghost" {...(copied ? { icon: 'check' as const } : {})} label={copied ? t('copied') : t('copyText')} onClick={onCopy} />
      <span className="fb-gap" />
      <Button kind="ghost" className="fb-delete" label={t('delete')} onClick={() => setAsking(true)} /></div>
    <div className="fb-more">
      <div className="fb-row"><span className="fb-label">{t('kind')}</span>
        <Dropdown label={t('kindOf', { title: item.title })} value={item.kind} onChange={kind => void onUpdate({ kind: kind as FeedbackItem['kind'] })}
          options={FEEDBACK_KINDS.map(value => ({ value, label: t(KIND_KEYS[value]) }))} /></div>
      {item.context.elements.length > 0 && <div className="fb-block"><span className="fb-label">{t('pointedAt')}</span>
        <ul className="fb-elements">{item.context.elements.map((element, index) => <li key={index}>
          <strong>{element.label || element.text || `<${element.tag}>`}</strong>
          {element.source ? <code>{sourcePath(element.source)}</code> : <span className="aui-sub">{t('noSource')}</span>}
          {element.sources.length > 0 && <span className="aui-sub">{t('inside', { path: element.sources.map(sourcePath).join(' → ') })}</span>}
        </li>)}</ul></div>}
      <label className="fb-block"><span className="fb-label">{t('note')}</span>
        <textarea className="fb-note" defaultValue={item.ownerNote ?? ''} maxLength={2000} rows={2} placeholder={t('notePlaceholder')}
          onBlur={event => { if (event.target.value.trim() !== (item.ownerNote ?? '')) void onUpdate({ ownerNote: event.target.value }); }} /></label>
      <p className="aui-sub fb-id">{t('reportId')} <code>{item.id}</code></p>
    </div>
    {asking && <ConfirmDialog title={t('deleteAsk', { title: item.title })} sub={t('deleteAskSub')} action={t('deleteAction')} onClose={() => setAsking(false)}
      onConfirm={() => roomApi(`/api/host/feedback/${item.id}/delete`, {}).then(onRemoved)} />}
  </div>;
}

/** The attachment as a quiet box (board: striped, “screenshot.png · View attachment”); clicking loads and shows it. */
function Attachment({ id, video }: { id: string; video: boolean }) {
  const t = useTexts('admin-feedback'); const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="fb-attachment ui-press" onClick={() => setOpen(true)}>
    <Icon name="paperclip" size={14} />{t(video ? 'attachedVideo' : 'attachedPicture')} · <span className="fb-link">{t('viewAttachment')}</span></button>;
  return <AttachmentPreview id={id} video={video} />;
}

function AttachmentPreview({ id, video }: { id: string; video: boolean }) {
  const t = useTexts('admin-feedback'); const [src, setSrc] = useState<string>(); const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController(); let url: string | undefined;
    void fetch(`/api/host/feedback/${id}/attachment`, { headers: { 'x-party-request': '1' }, signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Attachment unavailable'); return response.blob(); })
      .then(blob => { if (controller.signal.aborted) return; url = URL.createObjectURL(blob); setSrc(url); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [id]);
  if (failed) return <p role="alert" className="aui-error">{t('attachmentFailed')}</p>;
  if (!src) return <p role="status" className="fb-attachment">{t('attachmentLoading')}</p>;
  return <figure className="fb-shown">
    {video ? <video src={src} controls playsInline aria-label={t('attachedVideo')} /> : <img src={src} alt={t('attachedPicture')} />}
    <a className="fb-download" href={src} download><Icon name="download" size={14} />{t('download')}</a>
  </figure>;
}
