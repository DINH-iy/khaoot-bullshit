import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../../ui/dialog.js';
import { Icon } from '../controls/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { GAME_LANGUAGE_NAMES, type GameLanguage } from '../../i18n/game-language.js';
import type { Definition } from '../model.js';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { gameLanguages, playOrder, setTranslation, textRows, translationOf, withoutLanguage, type TextRow } from './translations.js';
import './translations.css';

type Change = (next: Definition, group?: string) => void;

/** What a row is, in words: "Title", "Text", "Answer 2"; with "· part 2" in a scene of several parts. */
export function useWhere() {
  const t = useTexts('editor-translations');
  return (row: TextRow) => {
    const name = row.field === 'title' ? t('fieldTitle') : row.field === 'prompt' ? t('fieldPrompt') : row.field === 'explanation' ? t('fieldExplanation')
      : row.field.startsWith('screen:') ? t(row.field.startsWith('screen:intro:') ? 'fieldIntroBox' : 'fieldResultsBox', { number: row.number })
      : t(row.labelKind === 'option' ? 'fieldOption' : row.labelKind === 'item' ? 'fieldItem' : 'fieldAnswer', { number: row.number });
    return row.part ? `${name} · ${t('part', { number: row.part })}` : name;
  };
}

/** How many of the game's texts a language has: [done, total]. */
export function languageProgress(definition: Definition, rows: TextRow[], language: GameLanguage): [number, number] {
  return [rows.filter(row => translationOf(definition, row, language).trim()).length, rows.length];
}

/**
 * Languages (boards Translations, TranslationsAddLang; on a phone TranslationsPhone): every text of the game next
 * to its translation, one language at a time. A language is a tab with its count; "Only missing" leaves the empty
 * ones; the copy button puts the original in the field as a start. Saved as you type, like every other edit.
 */
export function TranslationsDialog({ definition, onChange, onClose, start, readOnly = false }: { definition: Definition; onChange: Change; onClose: () => void; start?: GameLanguage | 'add' | undefined; readOnly?: boolean }) {
  const t = useTexts('editor-translations'); const where = useWhere(); const phone = useMatches(PHONE);
  const rows = useMemo(() => textRows(definition, playOrder(definition)), [definition]);
  const inGame = gameLanguages(definition);
  // A language just added has no text yet, so it is kept here until it has one.
  const [added, setAdded] = useState<GameLanguage[]>(() => start && start !== 'add' && !inGame.includes(start) ? [start] : []);
  const languages = (Object.keys(GAME_LANGUAGE_NAMES) as GameLanguage[]).filter(code => inGame.includes(code) || added.includes(code));
  const [chosen, setChosen] = useState<GameLanguage | undefined>(start && start !== 'add' ? start : undefined);
  const language = chosen && languages.includes(chosen) ? chosen : languages[0];
  const [adding, setAdding] = useState(start === 'add' || languages.length === 0); const [onlyMissing, setOnlyMissing] = useState(false);
  const left = (Object.keys(GAME_LANGUAGE_NAMES) as GameLanguage[]).filter(code => !languages.includes(code));
  const [done, total] = language ? languageProgress(definition, rows, language) : [0, rows.length];
  const shown = language && onlyMissing ? rows.filter(row => !translationOf(definition, row, language).trim()) : rows;
  const scenes = [...new Set(shown.map(row => row.nodeKey))];
  // On a phone a chosen language is translated one text at a time (board TranslationsPhone).
  if (phone && language && rows.length > 0 && !adding) return <Dialog title={t('translateTo', { language: GAME_LANGUAGE_NAMES[language] })} width={1360} surface="phone" onClose={onClose}>
    <PhoneTranslate definition={definition} rows={rows} language={language} readOnly={readOnly} onChange={onChange} onClose={onClose} />
  </Dialog>;
  return <Dialog title={t('title')} sub={t('sub')} width={1360} surface={phone ? 'phone' : 'desktop'} onClose={onClose}>
    <div className="tr-dialog">
      <div className="tr-tools">
        <div className="tr-languages" role="tablist" aria-label={t('languages')}>
          {languages.map(code => { const [has, all] = languageProgress(definition, rows, code);
            return <button key={code} type="button" role="tab" aria-selected={code === language} lang={code} className="ui-press" onClick={() => { setChosen(code); setAdding(false); }}>{GAME_LANGUAGE_NAMES[code]}<span aria-hidden="true">{has}/{all}</span></button>; })}
          {left.length > 0 && !readOnly && <span className="tr-add-wrap">
            <button type="button" className="tr-add ui-press" aria-expanded={adding} aria-haspopup="dialog" onClick={() => setAdding(!adding)}><Icon name="plus" size={14} />{t('add')}</button>
            {adding && <AddLanguage taken={languages} onPick={code => { setAdded([...added, code]); setChosen(code); setAdding(false); }} onClose={() => setAdding(false)} />}
          </span>}
        </div>
        {language && <label className="tr-missing"><input type="checkbox" role="switch" checked={onlyMissing} onChange={event => setOnlyMissing(event.target.checked)} /><span className="tr-switch" aria-hidden="true" />{t('onlyMissing')}</label>}
        {language && rows.length > 0 && <button type="button" className="tr-export ui-press" onClick={() => exportForTranslator(definition, rows, language, where)}><Icon name="download" size={14} />{t('export')}</button>}
        {language && !readOnly && <button type="button" className="tr-remove ui-press" aria-label={t('remove', { language: GAME_LANGUAGE_NAMES[language] })} title={t('remove', { language: GAME_LANGUAGE_NAMES[language] })}
          onClick={() => { onChange(withoutLanguage(definition, language), `remove-language:${language}`); setAdded(added.filter(code => code !== language)); setChosen(undefined); }}>
          <Icon name="trash-2" size={15} /></button>}
      </div>
      {!language && !adding && <p className="tr-empty">{t('none')}</p>}
      {language && rows.length === 0 && <p className="tr-empty">{t('noTexts')}</p>}
      {language && rows.length > 0 && shown.length === 0 && <p className="tr-empty">{t('allDone', { language: GAME_LANGUAGE_NAMES[language] })}</p>}
      {language && shown.length > 0 && <div className="tr-table">
        <div className="tr-head" aria-hidden="true"><span>{t('where')}</span><span>{t('original')}</span><span lang={language}>{GAME_LANGUAGE_NAMES[language]}</span></div>
        <div className="tr-rows">{scenes.map(key => { const list = shown.filter(row => row.nodeKey === key); const scene = list[0]!.scene;
          return <section key={key} aria-label={scene}><h3>{scene}</h3>
            {list.map(row => { const value = translationOf(definition, row, language);
              return <div key={row.id} className="tr-row">
                <span className="tr-where"><span className={`tr-dot thumb-${row.kind}`} aria-hidden="true" />{where(row)}</span>
                <p className="tr-original">{row.original}</p>
                <input className={value.trim() ? undefined : 'missing'} lang={language} value={value} maxLength={row.field === 'prompt' || row.field.startsWith('screen:') ? 2000 : row.field === 'explanation' ? 1000 : row.field === 'title' ? 120 : 240} placeholder={t('empty')}
                  aria-label={t('translationOf', { language: GAME_LANGUAGE_NAMES[language], where: where(row), scene })} disabled={readOnly} onChange={event => onChange(setTranslation(definition, row, language, event.target.value), `translation:${language}:${row.id}`)} />
                <button type="button" className="tr-copy ui-press" disabled={readOnly || value === row.original} aria-label={t('copy', { where: `${scene}: ${where(row)}` })} title={t('copy', { where: where(row) })}
                  onClick={() => onChange(setTranslation(definition, row, language, row.original), `translation:${language}:${row.id}`)}><Icon name="copy" size={15} /></button>
              </div>; })}</section>; })}</div>
      </div>}
      {language && total > 0 && <footer className="tr-foot"><span className="tr-bar" aria-hidden="true"><span style={{ width: `${Math.round(done / total * 100)}%` }} /></span>
        <span>{t('foot', { language: GAME_LANGUAGE_NAMES[language], done, total })}</span><span className="tr-saved">{t('saved')}</span></footer>}
    </div>
  </Dialog>;
}

/** In the Notes tab: the game's languages as rows with their count; a row opens the dialog on that language. */
export function LanguageRows({ definition, onChange, readOnly }: { definition: Definition; onChange: Change; readOnly: boolean }) {
  const t = useTexts('editor-translations'); const [open, setOpen] = useState<GameLanguage | 'add'>();
  const rows = useMemo(() => textRows(definition, []), [definition]);
  const languages = gameLanguages(definition);
  return <div className="language-rows"><h3 className="panel-group-head">{t('languages')}</h3>
    {languages.map(code => { const [done, total] = languageProgress(definition, rows, code);
      return <button key={code} type="button" className="language-row ui-press" aria-label={t('open', { language: GAME_LANGUAGE_NAMES[code], done, total })} onClick={() => setOpen(code)}>
        <span className="language-code" aria-hidden="true">{code.toUpperCase()}</span><span className="language-name" lang={code} aria-hidden="true">{GAME_LANGUAGE_NAMES[code]}</span>
        <span className={`language-count${done === total ? ' done' : ''}`} aria-hidden="true">{t('count', { done, total })}</span></button>; })}
    {!readOnly && <button type="button" className="language-row language-add ui-press" onClick={() => setOpen('add')}><span className="language-code" aria-hidden="true"><Icon name="plus" size={14} /></span><span className="language-name">{t('add')}</span></button>}
    {open && <TranslationsDialog definition={definition} onChange={onChange} start={open} readOnly={readOnly} onClose={() => setOpen(undefined)} />}
  </div>;
}

/** A table a translator can fill in a spreadsheet: scene, where, the original and the language's text so far. */
function exportForTranslator(definition: Definition, rows: TextRow[], language: GameLanguage, where: (row: TextRow) => string) {
  const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
  const lines = [['Scene', 'Where', 'Original', GAME_LANGUAGE_NAMES[language]], ...rows.map(row => [row.scene, where(row), row.original, translationOf(definition, row, language)])];
  const blob = new Blob(['\ufeff' + lines.map(line => line.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob);
  link.download = `${(definition.title || 'game').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}-${language}.csv`; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Board TranslationsAddLang: a small list under the button, with a search; languages already in the game say “Added”. */
function AddLanguage({ taken, onPick, onClose }: { taken: GameLanguage[]; onPick: (code: GameLanguage) => void; onClose: () => void }) {
  const t = useTexts('editor-translations'); const [query, setQuery] = useState(''); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!box.current?.parentElement?.contains(event.target as Node)) onClose(); };
    document.addEventListener('pointerdown', outside, true); return () => document.removeEventListener('pointerdown', outside, true);
  }, [onClose]);
  const words = query.trim().toLowerCase();
  const all = (Object.keys(GAME_LANGUAGE_NAMES) as GameLanguage[]).filter(code => !words || GAME_LANGUAGE_NAMES[code].toLowerCase().includes(words) || code.includes(words));
  const free = all.filter(code => !taken.includes(code));
  return <div ref={box} className="tr-add-pop ui-pop-in" role="dialog" aria-label={t('add')} onKeyDown={event => {
    if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement && free[0]) { event.preventDefault(); onPick(free[0]); }
  }}>
    <label className="tr-find"><Icon name="search" size={14} /><input autoFocus value={query} placeholder={t('find')} aria-label={t('find')} onChange={event => setQuery(event.target.value)} /></label>
    <ul>{all.map(code => { const has = taken.includes(code);
      return <li key={code}><button type="button" disabled={has} lang={code} onClick={() => onPick(code)}><span className="tr-code" aria-hidden="true">{code.toUpperCase()}</span><span className="tr-name">{GAME_LANGUAGE_NAMES[code]}</span>
        {has ? <span className="tr-added">{t('addedTag')}</span> : code === free[0] && <Icon name="corner-down-left" size={13} />}</button></li>; })}</ul>
    {!all.length && <p className="tr-none">{t('noLanguageFound')}</p>}
    <p className="tr-hint">{t('addHint')}</p>
  </div>;
}

/** Board TranslationsPhone: one text at a time with its original over the field, how far along you are, Back and Next missing. */
function PhoneTranslate({ definition, rows, language, readOnly, onChange, onClose }: { definition: Definition; rows: TextRow[]; language: GameLanguage; readOnly: boolean; onChange: Change; onClose: () => void }) {
  const t = useTexts('editor-translations'); const where = useWhere();
  const firstMissing = rows.findIndex(row => !translationOf(definition, row, language).trim());
  const [index, setIndex] = useState(Math.max(0, firstMissing));
  const row = rows[Math.min(index, rows.length - 1)]!; const value = translationOf(definition, row, language);
  const [done, total] = languageProgress(definition, rows, language);
  const nextMissing = rows.findIndex((other, at) => at > index && !translationOf(definition, other, language).trim());
  const set = (text: string) => onChange(setTranslation(definition, row, language, text), `translation:${language}:${row.id}`);
  return <div className="tr-phone">
    <div className="tr-phone-progress"><span className="tr-bar" aria-hidden="true"><span style={{ width: `${Math.round(done / total * 100)}%` }} /></span><span>{t('progress', { done, total })}</span>
      <button type="button" className="tr-phone-done ui-press" onClick={onClose}>{t('done')}</button></div>
    <p className="tr-where"><span className={`tr-dot thumb-${row.kind}`} aria-hidden="true" />{row.scene} · {where(row)}</p>
    <div className="tr-phone-original"><span>{t('original')}</span><p>{row.original}</p></div>
    <label className="tr-phone-field"><span lang={language}>{GAME_LANGUAGE_NAMES[language]}</span>
      <textarea key={row.id} data-placeholders="" lang={language} rows={3} value={value} placeholder={t('empty')} disabled={readOnly} className={value.trim() ? undefined : 'missing'}
        maxLength={row.field === 'prompt' || row.field.startsWith('screen:') ? 2000 : row.field === 'explanation' ? 1000 : row.field === 'title' ? 120 : 240} onChange={event => set(event.target.value)} /></label>
    <button type="button" className="tr-phone-copy ui-press" disabled={readOnly || value === row.original} onClick={() => set(row.original)}>{t('copyOriginal')}</button>
    <div className="tr-phone-foot">
      <button type="button" className="tr-phone-back ui-press" disabled={index === 0} onClick={() => setIndex(index - 1)}>{t('back')}</button>
      <button type="button" className="tr-phone-next ui-press" disabled={index >= rows.length - 1} onClick={() => setIndex(nextMissing > 0 ? nextMissing : index + 1)}>{t(nextMissing > 0 ? 'nextMissing' : 'next')}</button>
    </div>
  </div>;
}
