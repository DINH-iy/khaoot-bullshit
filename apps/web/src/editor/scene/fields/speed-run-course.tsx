import { useEffect, useId, useRef, useState } from 'react';
import { COURSE_HEIGHT, COURSE_WIDTH, SPEED_RUN_COURSE, SPEED_RUN_FINISH, SPEED_RUN_START, raceCourseHasRoute } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import './speed-run-course.css';

/** The course in small, as on the panel's card. */
function CourseThumb({ course }: { course: string[] }) {
  return <span className="course-thumb" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${COURSE_WIDTH}, 1fr)` }}>
    {course.join('').split('').map((tile, index) => <i key={index} data-tile={tile === '#' ? 'wall' : tile === 'S' ? 'start' : tile === 'F' ? 'flag' : 'free'} />)}</span>;
}

/**
 * Speed run's course (board Ed_course): a card in the panel with the course in small and *Customize course*, which opens
 * the grid in a dialog: tap a square for a wall, the start and the flag stay; *Use built-in course* goes back to the standard.
 */
export function SpeedRunCourseFields({ course, onChange }: { course?: string[] | undefined; onChange: (value?: string[]) => void }) {
  const t = useTexts('speed-run-course-editor');
  const [editing, setEditing] = useState<string[]>();
  return <>
    <div className="course-card">
      <CourseThumb course={course ?? [...SPEED_RUN_COURSE]} />
      <span className="course-card-text"><strong>{t('title')}</strong><small>{t(course ? 'own' : 'builtIn')}</small></span>
      <button type="button" className="small-button" aria-haspopup="dialog" onClick={() => setEditing([...(course ?? SPEED_RUN_COURSE)])}>{t('edit')}</button>
    </div>
    {editing && <CourseDialog start={editing} custom={Boolean(course)} onCancel={() => setEditing(undefined)}
      onApply={next => { onChange(next); setEditing(undefined); }} />}
  </>;
}

function CourseDialog({ start, custom, onCancel, onApply }: { start: string[]; custom: boolean; onCancel: () => void; onApply: (course?: string[]) => void }) {
  const t = useTexts('speed-run-course-editor'); const id = useId();
  const [editing, setEditing] = useState(start);
  // A native modal dialog: it also stacks over the Configure minigame dialog, which is one too.
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  const available = raceCourseHasRoute(editing);
  const toggle = (index: number) => {
    const row = Math.floor(index / COURSE_WIDTH); const column = index % COURSE_WIDTH;
    const tiles = editing[row]!.split(''); tiles[column] = tiles[column] === '#' ? '.' : '#';
    setEditing(editing.map((line, at) => at === row ? tiles.join('') : line));
  };
  return <dialog ref={dialog} className="course-dialog" aria-labelledby={id} onCancel={event => { event.preventDefault(); onCancel(); }}
    onClick={event => { if (event.target === event.currentTarget) onCancel(); }}>
    <header><Icon name="flag" size={18} /><h2 id={id}>{t('title')}</h2>
      <button type="button" className="course-close" aria-label={t('close')} title={t('close')} onClick={onCancel}><Icon name="x" size={18} /></button></header>
    <div className="course-body">
      <div className="course-grid" style={{ gridTemplateColumns: `repeat(${COURSE_WIDTH}, 1fr)` }}>{editing.join('').split('').map((tile, index) => {
        const fixed = index === SPEED_RUN_START || index === SPEED_RUN_FINISH;
        return <button type="button" key={index} disabled={fixed} aria-pressed={tile === '#'} data-tile={tile === '#' ? 'wall' : tile === 'S' ? 'start' : tile === 'F' ? 'flag' : 'free'}
          aria-label={t('cell', { row: Math.floor(index / COURSE_WIDTH) + 1, column: index % COURSE_WIDTH + 1 })} onClick={() => toggle(index)}>
          {tile === 'S' ? <Icon name="arrow-right" size={18} /> : tile === 'F' ? <Icon name="flag" size={18} /> : null}
        </button>; })}</div>
      <div className="course-side">
        <p>{t('instructions')}</p>
        <ul className="course-legend">{(['wall', 'start', 'flag'] as const).map(kind => <li key={kind}><i data-tile={kind} aria-hidden="true" />{t(kind)}</li>)}</ul>
        {!available && <p className="course-blocked" role="status">{t('blocked')}</p>}
        {custom && <button type="button" className="course-standard" onClick={() => onApply()}>{t('standard')}</button>}
      </div>
    </div>
    <footer><span>{t('everyone', { width: COURSE_WIDTH, height: COURSE_HEIGHT })}</span>
      <button type="button" className="course-cancel" onClick={onCancel}>{t('cancel')}</button>
      <button type="button" className="course-apply" disabled={!available} onClick={() => onApply(editing)}>{t('save')}</button></footer>
  </dialog>;
}
