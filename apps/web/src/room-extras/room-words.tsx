import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { HangmanWordSchema, UndercoverPairSchema, type RoomSnapshot } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { gameName } from '../presentation/game-names.js';
import { Segmented } from '../ui/segmented.js';
import { IdeaList } from '../minigames/draw-together/idea-list.js';
import { say } from '../minigames/draw-together/words.js';
import { SettingRow } from './setting-toggle.js';
import './room-words.css';

const MAX_WORDS = 200; const MAX_PAIRS = 100;
type Skip = 'tooLong' | 'tooShort' | 'notAWord';
/** Why a typed word cannot be a Hangman word (HangmanWordSchema: 2 to 30 letters after normalizing). */
function skipReason(raw: string): Skip {
  const letters = raw.normalize('NFD').replace(/[^a-zA-Z]/g, '');
  return raw.trim().length > 30 || letters.length > 30 ? 'tooLong' : letters.length < 2 ? 'tooShort' : 'notAWord';
}

/** Whether this room offers *Your words*: the game can play Hangman or Undercover (owner, 21 Dec 2026). */
export const offersRoomWords = (state: RoomSnapshot) => Boolean(state.wordGames?.length);

/**
 * Room settings › Host tools: *Your words for this room*, what is in use now, and *Edit…*, which opens the dialog
 * (board Rm_words). Only when the game can play Hangman or Undercover.
 */
export function RoomWords({ state, sessionId }: { state: RoomSnapshot; sessionId: string }) {
  const w = useTexts('room-words'); const [open, setOpen] = useState(false);
  if (!offersRoomWords(state)) return null;
  const own = state.ownWords ?? { words: [], pairs: [] };
  const drawing = state.wordGames!.includes('draw-together'); const ideas = own.ideas?.length ?? 0;
  const using = own.words.length > 0 || own.pairs.length > 0 || ideas > 0;
  const parts = [own.words.length ? w('useWords', { count: own.words.length }) : '', own.pairs.length ? w('usePairs', { count: own.pairs.length }) : '', ideas ? w('useIdeas', { count: ideas }) : ''].filter(Boolean).join(', ');
  return <SettingRow label={w('title')} hint={using ? drawing ? w('using', { parts }) : w('inUse', { words: own.words.length, pairs: own.pairs.length }) : w('gameWords')}>
    <button type="button" className="small-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{w('edit')}</button>
    {open && <RoomWordsDialog state={state} sessionId={sessionId} onClose={() => setOpen(false)} />}
  </SettingRow>;
}

/**
 * *Your words for this room* (board Rm_words): Hangman words as chips (type a word, Enter) and Undercover pairs as two
 * fields each; *Clear all*, what was skipped and *Save*. Only the columns of the word games this game can play. The next
 * such round plays these instead of the game's own; the server keeps them from the phones and the shared screen.
 */
export function RoomWordsDialog({ state, sessionId, onClose }: { state: RoomSnapshot; sessionId: string; onClose: () => void }) {
  const w = useTexts('room-words'); const id = useId();
  const own = state.ownWords ?? { words: [], pairs: [] };
  const games = state.wordGames ?? [];
  const [words, setWords] = useState<string[]>(own.words);
  const [pairs, setPairs] = useState<[string, string][]>(own.pairs.length ? own.pairs.map(pair => [...pair] as [string, string]) : [['', '']]);
  // With drawing ideas there are three lists: one at a time, in tabs (page 54, board 24).
  const drawing = games.includes('draw-together'); const playing = state.view.stage?.minigame?.game;
  const [tab, setTab] = useState<typeof games[number]>(games.find(game => game === playing) ?? (drawing ? 'draw-together' : games[0]!));
  const shown = (game: typeof games[number]) => games.includes(game) && (!drawing || tab === game);
  const [ideas, setIdeas] = useState<string[]>(own.ideas ?? []); const [fill, setFill] = useState(own.fillIdeas !== false);
  const chosen = JSON.stringify([words, pairs, ideas, fill]); const [start] = useState(chosen);
  const [typed, setTyped] = useState(''); const [skipped, setSkipped] = useState<{ count: number; reason: Skip } | null>(null);
  const [busy, setBusy] = useState(false); const [failed, setFailed] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null); const box = useRef<HTMLDialogElement>(null); const input = useRef<HTMLInputElement>(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  // Into the room's own element, so the dialog keeps the host screen's colours (also when opened from Room settings).
  useEffect(() => { setRoot(anchor.current?.closest<HTMLElement>('.room') ?? document.body); }, []);
  // A modal of its own, so it lies over Room settings (itself a modal) when opened from there; Escape closes only this one.
  useEffect(() => {
    if (!root || !box.current) return; const previous = document.activeElement as HTMLElement | null;
    if (!box.current.open) box.current.showModal();
    input.current?.focus();
    return () => previous?.focus?.();
  }, [root]); // eslint-disable-line react-hooks/exhaustive-deps

  // Typed or pasted words: each becomes a chip; what cannot be a Hangman word is counted as skipped.
  const withWords = (text: string) => {
    const parts = text.split(/[\n,;]+/).map(part => part.trim()).filter(Boolean);
    let next = [...words]; let count = 0; let reason: Skip = 'notAWord';
    for (const part of parts) {
      const parsed = HangmanWordSchema.safeParse(part);
      if (!parsed.success) { count++; reason = skipReason(part); continue; }
      if (!next.includes(parsed.data) && next.length < MAX_WORDS) next = [...next, parsed.data];
    }
    return { next, skipped: count ? { count, reason } : null };
  };
  const add = (text: string) => { if (!/[^\s,;]/.test(text)) return; const { next, skipped: left } = withWords(text); setWords(next); setTyped(''); setSkipped(left); };
  const onKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); add(typed); }
    else if (event.key === 'Backspace' && !typed && words.length) setWords(words.slice(0, -1));
  };
  const setPair = (index: number, side: 0 | 1, value: string) => setPairs(pairs.map((pair, at) => at === index ? (side === 0 ? [value, pair[1]] : [pair[0], value]) : pair));
  const filled = pairs.filter(([a, b]) => a.trim() || b.trim());
  const badPairs = filled.filter(pair => !UndercoverPairSchema.safeParse(pair.map(part => part.trim())).success).length;
  // A word still in the field counts too.
  const save = () => {
    const body = { words: games.includes('hangman') ? withWords(typed).next : own.words,
      pairs: games.includes('undercover') ? filled.flatMap(pair => { const parsed = UndercoverPairSchema.safeParse(pair.map(part => part.trim())); return parsed.success ? [parsed.data] : []; }).slice(0, MAX_PAIRS) : own.pairs,
      ...(drawing ? { ideas, fillIdeas: fill } : {}) };
    setBusy(true); setFailed(false);
    void roomApi(`/api/rooms/${sessionId}/words`, body).then(() => onClose()).catch(() => setFailed(true)).finally(() => setBusy(false));
  };
  const clearAll = () => { if (drawing && tab === 'draw-together') { setIdeas([]); return; } if (drawing && tab === 'undercover') { setPairs([['', '']]); return; } if (drawing) { setWords([]); setTyped(''); setSkipped(null); return; } setWords([]); setPairs([['', '']]); setTyped(''); setSkipped(null); };
  const anything = drawing ? (tab === 'draw-together' ? ideas : tab === 'undercover' ? filled : words).length > 0 : words.length > 0 || filled.length > 0;
  const note = failed ? w('failed') : skipped ? w(skipped.count === 1 ? 'skippedOne' : 'skippedMany', { count: skipped.count, reason: w(skipped.reason) })
    : badPairs ? w(badPairs === 1 ? 'pairSkippedOne' : 'pairSkippedMany', { count: badPairs }) : '';

  const dialog = <dialog ref={box} className={`rw-dialog${drawing ? ' has-tabs' : ''}`} aria-labelledby={`${id}-title`} aria-describedby={`${id}-sub`}
    data-unsaved={(Boolean(typed.trim()) || chosen !== start) || undefined} onCancel={event => { event.preventDefault(); onClose(); }}>
      <header className="rw-head"><span className="rw-head-icon" aria-hidden="true"><Icon name="type" size={16} /></span>
        <span className="rw-head-text"><h2 id={`${id}-title`}>{w('title')}</h2><span id={`${id}-sub`}>{w(drawing ? 'subFromNext' : 'sub')}</span></span>
        <button type="button" className="rw-icon" aria-label={w('close')} title={w('close')} onClick={onClose}><Icon name="x" size={16} /></button></header>
      <div className={`rw-body${games.length < 2 || drawing ? ' is-single' : ''}`}>
        {drawing && games.length > 1 && <Segmented value={tab} onChange={setTab} options={(['hangman', 'undercover', 'draw-together'] as const).filter(game => games.includes(game)).map(game => ({ value: game, label: game === 'draw-together' ? say('ideas.title') : gameName(game) }))} />}
        {shown('draw-together') && <IdeaList title={say('ideas.title')} ideas={ideas} fill={fill} choices={3} fillHint={say('ideas.fillRoom')} onIdeas={setIdeas} onFill={setFill} inputRef={input} />}
        {shown('hangman') && <section className="rw-col" aria-labelledby={`${id}-words`}>
          <span className="rw-label"><span id={`${id}-words`}>{w('words')}</span>{own.words.length > 0 && <span className="rw-badge">{w('inUseNext')}</span>}</span>
          <div className="rw-chips" onClick={event => { if (event.target === event.currentTarget) input.current?.focus(); }}>
            <ul className="rw-chip-list" aria-label={w('words')}>{words.map(word => <li key={word} className="rw-chip">{word}
              <button type="button" className="rw-remove" aria-label={w('removeWord', { word })} title={w('removeWord', { word })} onClick={() => setWords(words.filter(entry => entry !== word))}><Icon name="x" size={12} /></button></li>)}</ul>
            <input ref={input} className="rw-type" type="text" value={typed} placeholder={w('typeWord')} aria-label={w('addWord')} autoComplete="off" spellCheck={false} maxLength={600}
              onChange={event => { const value = event.target.value; if (/[\n,;]/.test(value)) add(value); else setTyped(value); }} onKeyDown={onKey}
              onPaste={event => { const text = event.clipboardData.getData('text'); if (/[\n,;]/.test(text)) { event.preventDefault(); add(typed + text); } }}
              onBlur={() => { if (typed.trim()) add(typed); }} />
          </div>
          <span className="rw-hint">{w('wordsHint')}</span>
        </section>}
        {shown('undercover') && <section className="rw-col" aria-labelledby={`${id}-pairs`}>
          <span className="rw-label" id={`${id}-pairs`}>{w('pairs')}</span>
          <ul className="rw-pairs">{pairs.map((pair, index) => <li key={index} className="rw-pair">
            <input type="text" value={pair[0]} aria-label={w('pairFirst', { number: index + 1 })} maxLength={30} autoComplete="off" onChange={event => setPair(index, 0, event.target.value)} />
            <span className="rw-vs" aria-hidden="true">{w('vs')}</span>
            <input type="text" value={pair[1]} aria-label={w('pairSecond', { number: index + 1 })} maxLength={30} autoComplete="off" onChange={event => setPair(index, 1, event.target.value)} />
            <button type="button" className="rw-remove" aria-label={w('removePair', { number: index + 1 })} title={w('removePair', { number: index + 1 })}
              onClick={() => setPairs(pairs.length > 1 ? pairs.filter((_, at) => at !== index) : [['', '']])}><Icon name="x" size={14} /></button></li>)}</ul>
          {pairs.length < MAX_PAIRS && <button type="button" className="rw-add" onClick={() => setPairs([...pairs, ['', '']])}><Icon name="plus" size={14} />{w('addPair')}</button>}
          <span className="rw-hint">{w('pairsHint')}</span>
        </section>}
      </div>
      <footer className="rw-foot">
        {anything && <button type="button" className="rw-clear" disabled={busy} onClick={clearAll}>{w('clearAll')}</button>}
        <span className="rw-grow" />
        {note && <span className={`rw-note${failed ? ' is-error' : ''}`} role={failed ? 'alert' : 'status'}>{note}</span>}
        <button type="button" className="rw-save" data-popup-save disabled={busy} onClick={save}>{w('save')}</button>
      </footer>
  </dialog>;
  return <><span ref={anchor} hidden />{root && createPortal(dialog, root)}</>;
}
