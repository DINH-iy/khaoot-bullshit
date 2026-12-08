import { useMemo, useState } from 'react';
import { Dialog } from '../../ui/dialog.js';
import { Icon } from '../controls/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { LANGUAGES, type Language } from '../../i18n/language.js';
import type { Definition } from '../model.js';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { TRANSLATIONS_TEXTS } from './translations.text.js';
import { gameLanguages, playOrder, setTranslation, textRows, translationOf, withoutLanguage, type TextRow } from './translations.js';
import './translations.css';

type Change = (next: Definition, group?: string) => void;

/** What a row is, in words: "Title", "Text", "Answer 2"; with "· part 2" in a scene of several parts. */
export function useWhere() {
  const t = useTexts(TRANSLATIONS_TEXTS);
  return (row: TextRow) => {
    const name = row.field === 'title' ? t('fieldTitle') : row.field === 'prompt' ? t('fieldPrompt') : row.field === 'explanation' ? t('fieldExplanation')
      : t(row.labelKind === 'option' ? 'fieldOption' : row.labelKind === 'item' ? 'fieldItem' : 'fieldAnswer', { number: row.number });
    return row.part ? `${name} · ${t('part', { number: row.part })}` : name;
  };
}

/** How many of the game's texts a language has: [done, total]. */
export function languageProgress(definition: Definition, rows: TextRow[], language: Language): [number, number] {
  return [rows.filter(row => translationOf(definition, row, language).trim()).length, rows.length];
}

/**
 * Languages (boards Translations, TranslationsAddLang; on a phone TranslationsPhone): every text of the game next
 * to its translation, one language at a time. A language is a tab with its count; "Only missing" leaves the empty
 * ones; the copy button puts the original in the field as a start. Saved as you type, like every other edit.
 */
export function TranslationsDialog({ definition, onChange, onClose, start, readOnly = false }: { definition: Definition; onChange: Change; onClose: () => void; start?: Language | 'add' | undefined; readOnly?: boolean }) {
  const t = useTexts(TRANSLATIONS_TEXTS); const where = useWhere(); const phone = useMatches(PHONE);
  const rows = useMemo(() => textRows(definition, playOrder(definition)), [definition]);
  const inGame = gameLanguages(definition);
  // A language just added has no text yet, so it is kept here until it has one.
  const [added, setAdded] = useState<Language[]>(() => start && start !== 'add' && !inGame.includes(start) ? [start] : []);
  const languages = (Object.keys(LANGUAGES) as Language[]).filter(code => inGame.includes(code) || added.includes(code));
  const [chosen, setChosen] = useState<Language | undefined>(start && start !== 'add' ? start : undefined);
  const language = chosen && languages.includes(chosen) ? chosen : languages[0];
  const [adding, setAdding] = useState(start === 'add' || languages.length === 0); const [onlyMissing, setOnlyMissing] = useState(false);
  const left = (Object.keys(LANGUAGES) as Language[]).filter(code => !languages.includes(code));
  const [done, total] = language ? languageProgress(definition, rows, language) : [0, rows.length];
  const shown = language && onlyMissing ? rows.filter(row => !translationOf(definition, row, language).trim()) : rows;
  const scenes = [...new Set(shown.map(row => row.nodeKey))];
  return <Dialog title={t('title')} sub={t('sub')} width={1360} surface={phone ? 'phone' : 'desktop'} onClose={onClose}>
    <div className="tr-dialog">
      <div className="tr-tools">
        <div className="tr-languages" role="tablist" aria-label={t('languages')}>
          {languages.map(code => { const [has, all] = languageProgress(definition, rows, code);
            return <button key={code} type="button" role="tab" aria-selected={code === language} lang={code} className="ui-press" onClick={() => { setChosen(code); setAdding(false); }}>{LANGUAGES[code]}<span aria-hidden="true">{has}/{all}</span></button>; })}
          {left.length > 0 && !readOnly && <button type="button" className="tr-add ui-press" aria-expanded={adding} onClick={() => setAdding(!adding)}><Icon name="plus" size={14} />{t('add')}</button>}
        </div>
        {language && <label className="tr-missing"><input type="checkbox" role="switch" checked={onlyMissing} onChange={event => setOnlyMissing(event.target.checked)} /><span className="tr-switch" aria-hidden="true" />{t('onlyMissing')}</label>}
        {language && !readOnly && <button type="button" className="tr-remove ui-press" onClick={() => { onChange(withoutLanguage(definition, language), `remove-language:${language}`); setAdded(added.filter(code => code !== language)); setChosen(undefined); }}>
          <Icon name="trash-2" size={14} />{t('remove', { language: LANGUAGES[language] })}</button>}
      </div>
      {adding && left.length > 0 && <div className="tr-pick" role="group" aria-label={t('addHead')}><p>{t('addHead')}</p>
        {left.map(code => <button key={code} type="button" className="ui-press" lang={code} onClick={() => { setAdded([...added, code]); setChosen(code); setAdding(false); }}><span aria-hidden="true">{code.toUpperCase()}</span>{LANGUAGES[code]}</button>)}</div>}
      {!language && !adding && <p className="tr-empty">{t('none')}</p>}
      {language && rows.length === 0 && <p className="tr-empty">{t('noTexts')}</p>}
      {language && rows.length > 0 && shown.length === 0 && <p className="tr-empty">{t('allDone', { language: LANGUAGES[language] })}</p>}
      {language && shown.length > 0 && <div className="tr-table">
        <div className="tr-head" aria-hidden="true"><span>{t('where')}</span><span>{t('original')}</span><span lang={language}>{LANGUAGES[language]}</span></div>
        <div className="tr-rows">{scenes.map(key => { const list = shown.filter(row => row.nodeKey === key); const scene = list[0]!.scene;
          return <section key={key} aria-label={scene}><h3>{scene}</h3>
            {list.map(row => { const value = translationOf(definition, row, language);
              return <div key={row.id} className="tr-row">
                <span className="tr-where"><span className={`tr-dot thumb-${row.kind}`} aria-hidden="true" />{where(row)}</span>
                <p className="tr-original">{row.original}</p>
                <input className={value.trim() ? undefined : 'missing'} lang={language} value={value} maxLength={row.field === 'prompt' ? 2000 : row.field === 'explanation' ? 1000 : row.field === 'title' ? 120 : 240} placeholder={t('empty')}
                  aria-label={t('translationOf', { language: LANGUAGES[language], where: where(row), scene })} disabled={readOnly} onChange={event => onChange(setTranslation(definition, row, language, event.target.value), `translation:${language}:${row.id}`)} />
                <button type="button" className="tr-copy ui-press" disabled={readOnly || value === row.original} aria-label={t('copy', { where: `${scene}: ${where(row)}` })} title={t('copy', { where: where(row) })}
                  onClick={() => onChange(setTranslation(definition, row, language, row.original), `translation:${language}:${row.id}`)}><Icon name="copy" size={15} /></button>
              </div>; })}</section>; })}</div>
      </div>}
      {language && total > 0 && <footer className="tr-foot"><span className="tr-bar" aria-hidden="true"><span style={{ width: `${Math.round(done / total * 100)}%` }} /></span>
        <span>{t('foot', { language: LANGUAGES[language], done, total })}</span><span className="tr-saved">{t('saved')}</span></footer>}
    </div>
  </Dialog>;
}

/** In the Notes tab: the game's languages as rows with their count; a row opens the dialog on that language. */
export function LanguageRows({ definition, onChange, readOnly }: { definition: Definition; onChange: Change; readOnly: boolean }) {
  const t = useTexts(TRANSLATIONS_TEXTS); const [open, setOpen] = useState<Language | 'add'>();
  const rows = useMemo(() => textRows(definition, []), [definition]);
  const languages = gameLanguages(definition);
  return <div className="language-rows"><h3 className="panel-group-head">{t('languages')}</h3>
    {languages.map(code => { const [done, total] = languageProgress(definition, rows, code);
      return <button key={code} type="button" className="language-row ui-press" aria-label={t('open', { language: LANGUAGES[code], done, total })} onClick={() => setOpen(code)}>
        <span className="language-code" aria-hidden="true">{code.toUpperCase()}</span><span className="language-name" lang={code} aria-hidden="true">{LANGUAGES[code]}</span>
        <span className={`language-count${done === total ? ' done' : ''}`} aria-hidden="true">{t('count', { done, total })}</span></button>; })}
    {!readOnly && <button type="button" className="language-row language-add ui-press" onClick={() => setOpen('add')}><span className="language-code" aria-hidden="true"><Icon name="plus" size={14} /></span><span className="language-name">{t('add')}</span></button>}
    {open && <TranslationsDialog definition={definition} onChange={onChange} start={open} readOnly={readOnly} onClose={() => setOpen(undefined)} />}
  </div>;
}
