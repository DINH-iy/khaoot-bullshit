import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { COMMIT_NOTES_PATH, PATCH_NOTES, type PatchNoteDay } from './updates.js';
import { mergeNotes, PATCH_AREAS, readDays, showDays, type PatchArea } from './notes.js';
import { Icon } from '../presentation/icons.js';
import { useTexts, type TextKeyOf } from '../i18n/texts.js';
import './patch-notes.css';

const OPEN = 'party:patch-notes';
/** Opens the patch notes from elsewhere (the owner bar's p. menu), through a PatchNotesButton without its own trigger. */
export function openPatchNotes() { window.dispatchEvent(new Event(OPEN)); }

// The newest day this browser has seen in the notes: days after it are “New” the next time they open.
const SEEN_KEY = 'party:patch-notes-seen';
const readSeen = () => { try { return localStorage.getItem(SEEN_KEY); } catch { return null; } };
const writeSeen = (date: string) => { try { localStorage.setItem(SEEN_KEY, date); } catch { /* a private window: every visit is a first one */ } };
const AREA_TEXT: Record<PatchArea, TextKeyOf<'patch-notes'>> = { editor: 'areaEditor', host: 'areaHost', players: 'areaPlayers', games: 'areaGames' };
const thisYear = new Date().getUTCFullYear();
const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const yearFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayName = (date: string) => { const day = new Date(date); return (day.getUTCFullYear() === thisYear ? dayFormat : yearFormat).format(day); };

/**
 * What's new (boards PatchDesktop, PatchPhone): the app's changes by day, newest first, each with its area. Filters
 * per area, a search, and the days since this browser's last visit marked New above “Seen before”. The recent days
 * show first; Show older updates shows the rest. The notes are in English (written once, not translated).
 * `label` replaces the trigger's own words; `trigger={false}`: no button, the dialog opens with openPatchNotes().
 */
export function PatchNotesButton({ label, className = '', trigger = true }: { label?: string; className?: string; trigger?: boolean } = {}) {
  const t = useTexts('patch-notes');
  const dialog = useRef<HTMLDialogElement>(null); const title = useId();
  const [notes, setNotes] = useState(PATCH_NOTES);
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const [area, setArea] = useState<PatchArea | 'all'>('all'); const [search, setSearch] = useState(''); const [all, setAll] = useState(false);
  const request = useRef<AbortController | null>(null);

  async function open() {
    setLastSeen(readSeen()); setArea('all'); setSearch(''); setAll(false);
    dialog.current?.showModal();
    if (PATCH_NOTES[0]) writeSeen(PATCH_NOTES[0].date);
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}${COMMIT_NOTES_PATH}`, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) return;
      const merged = mergeNotes(PATCH_NOTES, await response.json() as PatchNoteDay[]);
      if (controller.signal.aborted) return;
      setNotes(merged); if (merged[0]) writeSeen(merged[0].date);
    } catch {
      // The bundled notes remain readable if the commit history is unavailable.
    }
  }
  useEffect(() => {
    if (trigger) return;
    const listener = () => void open();
    window.addEventListener(OPEN, listener); return () => window.removeEventListener(OPEN, listener);
  });

  const days = useMemo(() => readDays(notes, lastSeen), [notes, lastSeen]);
  const fresh = days.filter(day => day.isNew).length;
  const shown = showDays(days, area, search, all);
  const sub = lastSeen === null ? t('subFirst') : fresh === 0 ? t('subNothing') : t(fresh === 1 ? 'subNewOne' : 'subNew', { count: fresh });
  const firstOld = shown.days.findIndex(day => !day.isNew);
  return <div className={`patch-notes ${className}`}>
    {trigger && <button className="patch-notes-trigger" type="button" aria-haspopup="dialog" onClick={() => void open()}>{label ?? t('title')}</button>}
    <dialog ref={dialog} className="patch-notes-dialog" aria-labelledby={title}>
      <header className="pn-head">
        <span className="pn-handle" aria-hidden="true" />
        <div className="pn-title"><h2 id={title}>{t('title')}</h2><p>{sub}</p></div>
        <button type="button" className="pn-close" aria-label={t('close')} onClick={() => dialog.current?.close()}><Icon name="x" size={18} /></button>
        <div className="pn-tools">
          <label className="pn-search"><Icon name="search" size={15} />
            <input type="search" value={search} maxLength={60} placeholder={t('search')} aria-label={t('search')} onChange={event => setSearch(event.target.value)} /></label>
          <div className="pn-areas" role="group" aria-label={t('areas')}>
            {(['all', ...PATCH_AREAS] as const).map(value => <button key={value} type="button" aria-pressed={area === value} onClick={() => setArea(value)}>
              {value === 'all' ? t('areaAll') : t(AREA_TEXT[value])}</button>)}
          </div>
        </div>
      </header>
      <div className="pn-history" role="region" aria-label={t('history')} tabIndex={0} lang="en">
        {shown.days.length === 0 && <p className="pn-empty">{search.trim() ? t('noMatch', { search: search.trim() }) : t('noArea')}</p>}
        {shown.days.map((day, index) => <Fragment key={day.date}>
          {index === firstOld && index > 0 && <p className="pn-seen"><span>{t('seenBefore')}</span></p>}
          <article className="pn-day">
            <h3><time dateTime={day.date}>{dayName(day.date)}</time>{day.isNew && <span className="pn-new">{t('new')}</span>}
              <span className="pn-count">{t(day.changes.length === 1 ? 'changesOne' : 'changes', { count: day.changes.length })}</span></h3>
            <ul>{day.changes.map((change, at) => <li key={at}>
              {change.area ? <span className={`pn-area is-${change.area}`}>{t(AREA_TEXT[change.area])}</span> : <span className="pn-area none" aria-hidden="true" />}
              <span className="pn-text">{change.text}</span></li>)}</ul>
          </article>
        </Fragment>)}
        {shown.older && <p className="pn-older"><button type="button" onClick={() => setAll(true)}>{t('older')}</button></p>}
      </div>
    </dialog>
  </div>;
}
