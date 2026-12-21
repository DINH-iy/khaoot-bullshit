import { useCallback, useEffect, useRef, useState } from 'react';
import { FEEDBACK_ATTACHMENT_TYPES, FEEDBACK_DETAILS_MAX, FEEDBACK_IMAGE_MAX, FEEDBACK_TITLE_MAX, FEEDBACK_VIDEO_MAX, type FeedbackKind, type NewFeedback, type PickedElement } from '@party/contracts';
import { newId, roomApi } from '../room/api.js';
import { elementWords, FEEDBACK_UI, pageContext, screenName } from './describe-element.js';
import { ElementPicker } from './element-picker.js';
import { sendFeedbackLog } from '../diagnostics/recorder.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { Button } from '../ui/button.js';
import { useTexts, type TextKeyOf } from '../i18n/texts.js';

const NAME_KEY = 'party-feedback-name';
const remembered = () => { try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; } };
const remember = (name: string) => { try { localStorage.setItem(NAME_KEY, name); } catch { /* private window: not remembered */ } };
const MAX_POINTED = 5;
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

type Key = TextKeyOf<'feedback-panel'>;
/** The three kinds (board FbPanel's cards): their icon, card word, and the first field's label and the details' hint. */
export const KINDS: Record<FeedbackKind, { icon: IconName; label: Key; title: Key; details: Key }> = {
  bug: { icon: 'bug', label: 'kindBug', title: 'titleBug', details: 'detailsBug' },
  feature: { icon: 'lightbulb', label: 'kindIdea', title: 'titleIdea', details: 'detailsIdea' },
  minigame: { icon: 'gamepad-2', label: 'kindMinigame', title: 'titleMinigame', details: 'detailsMinigame' },
};
const PROBLEMS: Record<string, Key> = {
  RATE_LIMITED: 'problemRate', STORAGE_FULL: 'problemFull', INVALID_COMMAND: 'problemInvalid', UNSUPPORTED_MEDIA: 'problemType', FILE_TOO_LARGE: 'problemSize',
};

function readAttachment(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1]!);
    reader.readAsDataURL(file);
  });
}

/**
 * Send feedback (boards FbPanel, FbIdea, FbSent; FbPhonePanel on a phone, as a sheet): what kind, a title and
 * details, what it is about (up to five things pointed at on the screen, each with Change), a picture or clip,
 * an optional name, and Send (Ctrl/⌘ Enter). With the report go the page's address (without keys), the screen,
 * its size and the browser, and the device's last two minutes; never what was typed into the game.
 */
export function FeedbackPanel({ onClose, onSent }: { onClose: () => void; onSent?: (sent: boolean) => void }) {
  const t = useTexts('feedback-panel');
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [title, setTitle] = useState(''); const [details, setDetails] = useState(''); const [name, setName] = useState(remembered);
  const [file, setFile] = useState<File>();
  const [elements, setElements] = useState<{ element: PickedElement; screen: string }[]>([]);
  // Picking: a new thing (null) or the one at this place (Change).
  const [picking, setPicking] = useState<number | null | false>(false); const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false); const [error, setError] = useState('');
  // One id per report: sending again after a lost reply stores it once.
  const [id, setId] = useState(newId);
  const first = useRef<HTMLInputElement>(null); const fileInput = useRef<HTMLInputElement>(null); const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (picking === false && !sent) first.current?.focus(); }, [picking, sent]);
  useEffect(() => {
    if (picking !== false) return;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [picking, onClose]);
  const picked = useCallback((element: PickedElement) => {
    const entry = { element, screen: screenName() };
    setElements(list => typeof picking === 'number' ? list.map((old, at) => at === picking ? entry : old) : [...list, entry].slice(0, MAX_POINTED));
    setPicking(false);
  }, [picking]);
  const cancel = useCallback(() => setPicking(false), []);
  const ready = title.trim().length >= 3 && !sending;

  const send = async (event?: React.FormEvent) => {
    event?.preventDefault(); if (!ready) return;
    setSending(true); setError('');
    try {
      const report: NewFeedback = { id, kind, title, details, reporterName: name.trim() || null, context: pageContext(elements.map(entry => entry.element)),
        ...(file ? { attachment: await readAttachment(file) } : {}) };
      await roomApi('/api/feedback', report, 'POST', file ? 60_000 : undefined);
      remember(name.trim()); setSent(true); onSent?.(true); sendFeedbackLog(report.id);
    }
    catch (cause) { const code = cause instanceof Error ? PROBLEMS[cause.message] : undefined; setError(t(code ?? 'problemSend')); }
    finally { setSending(false); }
  };
  // "Send another" is a fresh form too: pressing Feedback again then keeps what is being written.
  const again = () => { setId(newId()); setTitle(''); setDetails(''); setElements([]); setFile(undefined); setSent(false); onSent?.(false); };

  if (picking !== false) return <ElementPicker onPick={picked} onCancel={cancel} />;
  return <>
    <div className="fbk-scrim" aria-hidden="true" onClick={onClose} {...{ [FEEDBACK_UI]: '' }} />
    <section className={`feedback-panel${sent ? ' sent' : ''}`} role="dialog" aria-labelledby="feedback-heading" {...{ [FEEDBACK_UI]: '' }}>
      <span className="fbk-handle" aria-hidden="true" />
      <header className="fbk-head"><h2 id="feedback-heading">{sent ? t('sentTitle') : t('title')}</h2>
        <button type="button" className="fbk-close" aria-label={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></header>
      {sent ? <div className="fbk-sent" role="status">
        <span className="fbk-sent-mark" aria-hidden="true"><Icon name="check" size={26} /></span>
        <p className="fbk-sent-title">{t('thanks')}</p>
        <p className="fbk-sent-text">{t('thanksText')}</p>
        <p className="fbk-sent-id">{t('reportId')} <code>{id}</code></p>
        <div className="fbk-sent-buttons"><Button kind="secondary" label={t('again')} onClick={again} /><Button label={t('done')} onClick={onClose} /></div>
      </div>
      : <form ref={form} noValidate onSubmit={event => void send(event)}
        onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void send(); } }}>
        <div className="fbk-body">
          <div className="fbk-kinds" role="radiogroup" aria-label={t('kind')}>
            {(Object.keys(KINDS) as FeedbackKind[]).map(key => <label key={key} className={kind === key ? 'chosen' : ''}>
              <input type="radio" name="feedback-kind" value={key} checked={kind === key} onChange={() => setKind(key)} />
              <Icon name={KINDS[key].icon} size={20} /><span>{t(KINDS[key].label)}</span></label>)}
          </div>
          <label className="fbk-field"><span>{t(KINDS[kind].title)}</span>
            <input ref={first} maxLength={FEEDBACK_TITLE_MAX} placeholder={t('titlePlaceholder')} value={title} onChange={event => setTitle(event.target.value)} /></label>
          <label className="fbk-field"><span>{t('details')}</span>
            <textarea maxLength={FEEDBACK_DETAILS_MAX} rows={4} placeholder={t(KINDS[kind].details)} value={details} onChange={event => setDetails(event.target.value)} /></label>
          <div className="fbk-field" role="group" aria-labelledby="feedback-about"><span id="feedback-about">{t('about')}</span>
            {elements.map(({ element, screen }, index) => <div key={index} className="fbk-about">
              <Icon name="target" size={15} /><span className="fbk-about-words">{elementWords(element, screen)}</span>
              <button type="button" className="fbk-link" aria-label={t('changeOne', { index: index + 1 })} onClick={() => setPicking(index)}>{t('change')}</button>
              <button type="button" className="fbk-remove" aria-label={t('removeOne', { index: index + 1 })} onClick={() => setElements(list => list.filter((_, at) => at !== index))}><Icon name="x" size={14} /></button>
            </div>)}
            {elements.length < MAX_POINTED && <button type="button" className="fbk-dashed" onClick={() => setPicking(null)}>
              <Icon name="pointer" size={15} /><span>{elements.length ? t('pointAnother') : t('point')}</span></button>}
          </div>
          <input ref={fileInput} type="file" hidden aria-label={t('attach')} accept={[...FEEDBACK_ATTACHMENT_TYPES, '.mov'].join(',')} disabled={sending} onChange={event => {
            const selected = event.currentTarget.files?.[0];
            if (!selected) return;
            event.currentTarget.value = '';
            const video = selected.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(selected.name);
            if (selected.size > (video ? FEEDBACK_VIDEO_MAX : FEEDBACK_IMAGE_MAX)) { setError(t('problemSize')); return; }
            setFile(selected); setError('');
          }} />
          {file ? <div className="fbk-file"><Icon name="paperclip" size={15} /><span className="fbk-about-words">{file.name}</span>
            <button type="button" className="fbk-remove" aria-label={t('removeFile')} disabled={sending} onClick={() => setFile(undefined)}><Icon name="x" size={14} /></button></div>
            : <button type="button" className="fbk-dashed" onClick={() => fileInput.current?.click()}><Icon name="paperclip" size={15} /><span>{t('attach')}</span><small>{t('attachSizes')}</small></button>}
          <label className="fbk-field fbk-name"><span>{t('name')} <small>{t('optional')}</small></span>
            <input maxLength={60} autoComplete="nickname" value={name} onChange={event => setName(event.target.value)} /></label>
          {error && <p role="alert" className="fbk-error">{error}</p>}
        </div>
        <footer className="fbk-foot"><span title={t('sentWith')}>{t('goesTo')}</span>
          <Button type="submit" label={t('send')} busy={sending} busyLabel={t('sending')} disabled={!ready} kbd={MAC ? '⌘ ↵' : 'Ctrl ↵'} /></footer>
      </form>}
    </section>
  </>;
}
