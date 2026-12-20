import { useState } from 'react';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { LANGUAGES, chooseLanguage, useLanguage, type Language } from '../../i18n/language.js';
import type { BarRow, ProblemRow, PublishModel } from './bar-model.js';

// The lists inside the frame's popovers and sheets: menu rows, the problems, and Publish / Play.

/** One menu row: icon, label with an optional second line, then its problems count, tick or key. A link when it has `href`. */
export function MenuRow({ row, role = 'menuitem', onPick }: { row: BarRow; role?: 'menuitem' | 'none'; onPick: () => void }) {
  const content = <>
    <Icon name={row.icon} size={16} className="bar-row-icon" />
    <span className="bar-row-text"><span>{row.label}</span>{row.sub && <small>{row.sub}</small>}</span>
    {(row.problems ?? 0) > 0 && <span className="bar-row-problems">{row.problems}<span className="visually-hidden"> problems</span></span>}
    {row.checked && <Icon name="check" size={15} className="bar-row-check" />}
    {row.kbd && <kbd>{row.kbd}</kbd>}
  </>;
  const itemRole = role === 'none' ? undefined : row.checked === undefined ? 'menuitem' : 'menuitemcheckbox';
  // Named by its label alone; the second line is its description.
  const said = { 'aria-label': row.label, ...(row.sub ? { 'aria-description': row.sub } : {}) };
  if (row.href) return <a className="bar-row" data-guide={`menu-${row.key}`} role={itemRole} href={row.href} {...said} onClick={onPick}>{content}</a>;
  return <button type="button" className="bar-row" data-guide={`menu-${row.key}`} role={itemRole} {...said} aria-checked={itemRole === 'menuitemcheckbox' ? row.checked : undefined} disabled={row.disabled}
    onClick={() => { onPick(); row.run?.(); }}>{content}</button>;
}

/** Menu rows with their group names and dividers. */
export function MenuRows({ rows, onPick }: { rows: BarRow[]; onPick: () => void }) {
  return <>{rows.map(row => [
    row.separated && <div key={`${row.key}-line`} className="bar-separator" role="separator" />,
    row.head && <p key={`${row.key}-head`} className="bar-head" role="presentation">{row.head}</p>,
    <MenuRow key={row.key} row={row} onPick={onPick} />])}</>;
}

/** "Language: English": the row swaps the menu for the list of languages, with a way back. */
export function LanguageRows({ onPick, children }: { onPick: () => void; children: (row: BarRow) => React.ReactNode }) {
  const t = useTexts('editor-bar'); const language = useLanguage(); const [choosing, setChoosing] = useState(false);
  if (!choosing) return <>{children({ key: 'language', icon: 'globe', label: t('language', { language: LANGUAGES[language] }), run: () => setChoosing(true) })}</>;
  return <>
    <button type="button" className="bar-row" role="menuitem" onClick={() => setChoosing(false)}><Icon name="chevron-left" size={16} className="bar-row-icon" /><span className="bar-row-text"><span>{t('back')}</span></span></button>
    <p className="bar-head" role="presentation">{t('languageHead')}</p>
    {(Object.entries(LANGUAGES) as [Language, string][]).map(([code, name]) => <button key={code} type="button" className="bar-row" role="menuitemradio" aria-checked={code === language} lang={code}
      onClick={() => { chooseLanguage(code); onPick(); }}>
      <span className="bar-row-icon bar-row-code" aria-hidden="true">{code.toUpperCase()}</span><span className="bar-row-text"><span>{name}</span></span>{code === language && <Icon name="check" size={15} className="bar-row-check" />}</button>)}
  </>;
}

/** The problems, one row each: the scene, what is wrong, and (with `goLabel`) "Go to" on the right. */
export function ProblemList({ problems, goLabel, onPick }: { problems: ProblemRow[]; goLabel?: string; onPick: () => void }) {
  return <ul className={`bar-problems${goLabel ? ' with-go' : ''}`}>{problems.map(problem => <li key={problem.key}>
    <button type="button" className="bar-problem" onClick={() => { onPick(); problem.go(); }}>
      <Icon name="triangle-alert" size={16} className="bar-problem-icon" />
      <span className="bar-row-text"><span>{problem.scene}</span><small>{problem.message}</small></span>
      {goLabel && <span className="bar-problem-go">{goLabel}</span>}
    </button></li>)}</ul>;
}

/** Publish v4 and Play v3, side by side: Publish stays grey until every problem is fixed and the game is saved. */
export function PublishButtons({ publish, onPick }: { publish: PublishModel; onPick: () => void }) {
  return <div className="bar-publish-buttons">
    {publish.mayPublish && <button type="button" className="bar-publish-main ui-press" disabled={!publish.canPublish} onClick={() => { onPick(); publish.publish(); }}>{publish.publishLabel}</button>}
    {publish.mayPlay && <button type="button" className="bar-publish-play ui-press" disabled={!publish.canPlay} onClick={() => { onPick(); publish.play(); }}>{publish.playLabel}<Icon name="external-link" size={13} /></button>}
  </div>;
}
