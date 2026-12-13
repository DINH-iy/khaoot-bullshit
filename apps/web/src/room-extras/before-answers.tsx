import { useRef, useState } from 'react';
import { AnswerSheetSchema, matchName, type AnswerSheet, type RoomSnapshot } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { ANSWERS_ACCEPT, EXAMPLE_CSV, readAnswersFile, sheetFile } from './before-answers-file.js';

/**
 * Host only, when the game plays answers given before the game (Who wrote this?): how the file must look, an example to
 * download, the upload (CSV or Excel; the file is kept in the media library too) or a spreadsheet from the library, and
 * what is in the room now: each name, whether a player has it, and the questions. Without any of the room's own, the
 * spreadsheet the game comes with plays. The answers themselves stay off the host's screen too (it may be the screen
 * the room looks at).
 */
export function BeforeAnswers({ state, sessionId }: { state: RoomSnapshot; sessionId: string }) {
  const b = useTexts('before-answers');
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false); const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [sheets, setSheets] = useState<AnswerSheet[] | null>(null);
  const loaded = state.beforeAnswers; if (!loaded) return null;
  const own = loaded.count > 0 && !loaded.fromGame;
  const send = (body: object) => roomApi<{ saved: boolean }>(`/api/rooms/${sessionId}/before-answers`, body, 'POST', 20000);
  const upload = async (file: File) => {
    setBusy(true); setNote(null); setSheets(null);
    try {
      const read = await readAnswersFile(file);
      if (!read.entries.length) { setNote({ text: b('empty'), error: true }); return; }
      const kept = await sheetFile(file);
      const { saved } = await send({ entries: read.entries, ...(kept ? { file: kept } : {}) });
      setNote({ text: [b('loaded', { count: read.entries.length, people: read.people }),
        read.withoutName ? b('withoutName', { count: read.withoutName }) : '', read.shortened ? b('shortened', { count: read.shortened }) : '',
        read.leftOut ? b('leftOut', { count: read.leftOut }) : '', saved ? b('kept') : ''].filter(Boolean).join(' ') });
    } catch { setNote({ text: b('unreadable'), error: true }); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  const remove = () => { setBusy(true); setNote(null); void send({ entries: [] }).then(() => setNote({ text: b('removed') })).catch(() => setNote({ text: b('failed'), error: true })).finally(() => setBusy(false)); };
  const openLibrary = () => {
    if (sheets) { setSheets(null); return; }
    setBusy(true); setNote(null);
    void roomApi<unknown[]>(`/api/rooms/${sessionId}/answer-sheets`).then(list => setSheets(list.map(entry => AnswerSheetSchema.parse(entry))))
      .catch(() => setNote({ text: b('failed'), error: true })).finally(() => setBusy(false));
  };
  const pick = (sheet: AnswerSheet) => {
    setBusy(true); setNote(null);
    void send({ sheetId: sheet.id }).then(() => { setSheets(null); setNote({ text: b('picked', { name: sheet.name }) }); })
      .catch(() => setNote({ text: b('failed'), error: true })).finally(() => setBusy(false));
  };
  const example = () => { const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([EXAMPLE_CSV], { type: 'text/csv' })); link.download = 'answers-example.csv'; link.click(); URL.revokeObjectURL(link.href); };
  return <section className="before-answers" aria-labelledby="before-answers-title">
    <h3 id="before-answers-title">{b('title')}</h3>
    <p className="hint">{b('intro')}</p>
    <table className="before-answers-example" aria-label={b('exampleLabel')}>
      <thead><tr><th>{b('exName')}</th><th>{b('exQuestion1')}</th><th>{b('exQuestion2')}</th></tr></thead>
      <tbody><tr><td>Sam</td><td>{b('exAnswer1')}</td><td>{b('exAnswer2')}</td></tr><tr><td>Zoë</td><td>{b('exAnswer3')}</td><td>{b('exAnswer4')}</td></tr></tbody>
    </table>
    <ul className="hint before-answers-rules"><li>{b('ruleName')}</li><li>{b('ruleQuestions')}</li><li>{b('ruleForms')}</li><li>{b('ruleMatch')}</li><li>{b('ruleLibrary')}</li></ul>
    <div className="actions">
      <input ref={input} type="file" className="visually-hidden" tabIndex={-1} aria-hidden="true" accept={ANSWERS_ACCEPT}
        onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
      <button type="button" className="primary" disabled={busy} onClick={() => input.current?.click()}><Icon name="upload" /> {own ? b('replace') : b('upload')}</button>
      <button type="button" disabled={busy} aria-expanded={Boolean(sheets)} onClick={openLibrary}><Icon name="folder" /> {b('fromLibrary')}</button>
      <button type="button" disabled={busy} onClick={example}><Icon name="download" /> {b('example')}</button>
      {own && <button type="button" className="danger" disabled={busy} onClick={remove}><Icon name="trash-2" /> {b('remove')}</button>}
    </div>
    {sheets && <div className="before-answers-library" role="group" aria-label={b('fromLibrary')}>
      {sheets.length ? <ul>{sheets.map(sheet => <li key={sheet.id}>
        <Icon name="grid-3x3" size={16} /><span className="before-answers-sheet"><strong>{sheet.name}</strong>
          <span className="hint">{b('sheetMeta', { count: sheet.answers, date: new Date(sheet.createdAt).toLocaleDateString() })}</span></span>
        <button type="button" disabled={busy} onClick={() => pick(sheet)}>{b('use')}</button>
      </li>)}</ul> : <p className="hint">{b('noSheets')}</p>}
    </div>}
    {note && <p role={note.error ? 'alert' : 'status'} className={note.error ? 'error' : 'hint'}>{note.text}</p>}
    {loaded.count > 0 && <div className="before-answers-loaded">
      <p><strong>{b('inRoom', { count: loaded.count, people: loaded.names.length })}</strong></p>
      {loaded.file && <p className="hint">{b(loaded.fromGame ? 'fromGame' : 'fromFile', { name: loaded.file })}</p>}
      {loaded.questions.length > 0 && <p className="hint">{b('questions', { list: loaded.questions.join(' · ') })}</p>}
      <ul className="before-answers-names">{loaded.names.map(name => { const player = matchName(name, state.players);
        return <li key={name} data-matched={player ? true : undefined}><Icon name={player ? 'check' : 'circle-dashed'} size={16} />
          <span>{name}</span><span className="hint">{player ? (player.displayName === name ? b('playing') : b('playingAs', { name: player.displayName })) : b('notHere')}</span></li>; })}</ul>
    </div>}
  </section>;
}
