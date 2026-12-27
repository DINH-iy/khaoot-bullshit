import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { QUIZ_BOARD_LIMITS, type QuizBoardAnswer } from '@party/contracts';
import { translate, useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { rumble } from '../room-extras/phone-feedback.js';
import { categoryColor, useLeft } from './model.js';
import { QuestionLine, QuestionText, type PhoneProps } from './phone.js';
import { PowerLine } from './power-phone.js';

/** The last moment for an answer that was chosen but not locked in: it goes by itself, just before time is up. */
const LAST_MS = 300;
/** Everybody answers on the phone (board phone-everybody-answers): choose or type, then *Lock in*. */
export function EverybodyPhone({ stage, view, offset, disabled, send }: PhoneProps) {
  const t = useTexts('quiz-board'); const question = view.question!; const { choices } = question; const { mine } = view; const open = view.phase === 'everybody';
  const running = useLeft(open ? question.clock?.until : undefined, offset); const [draft, setDraft] = useState<QuizBoardAnswer | null>(null); const [sent, setSent] = useState(false);
  const kept = mine?.choice !== undefined ? { choice: mine.choice } : mine?.text !== undefined ? { text: mine.text } : null; const locked = kept ?? (sent ? draft : null);
  const usable = open && !locked && !disabled && Boolean(mine?.seat) && running !== 0;
  const lock = (answer = draft) => { if (!usable || !answer) return; setSent(true); rumble(40); send('quizBoard.answer', { stageRunId: stage.id, turn: view.turn, answer }); };
  // Refused (the team was faster, or too late): the server's own word counts again.
  const latest = useRef(lock); latest.current = lock; const ending = running !== null && running <= LAST_MS;
  useEffect(() => { if (ending) latest.current(); }, [ending]);
  useEffect(() => { if (open) rumble(40); }, [open]);
  const head = <><QuestionLine view={view} question={question} />{question.power && <PowerLine power={question.power} />}<QuestionText text={question.text} height={choices && open ? 118 : 140} shows={question.shows} /></>;
  if (view.phase === 'read') return <>{head}<div className="qbp-area"><span><Icon name="hand" size={120} /><b data-fit="area" style={{ '--size': 80 } as CSSProperties}>{t('wait')}</b></span></div></>;
  if (!open && !locked) return <>{head}<div className="qbp-middle is-under"><p className="qbp-title" style={{ '--size': 38 } as CSSProperties}>{t('timeUp')}</p></div></>;
  if (choices) { const chosen = locked && 'choice' in locked ? locked.choice : draft && 'choice' in draft ? draft.choice : null;
    return <>{head}<div className="qbp-choices" data-locked={Boolean(locked) || undefined} role="group" aria-label={question.text || t('name')}>{choices.map((choice, index) =>
      <button key={index} type="button" aria-pressed={chosen === index} disabled={!usable} style={{ '--c': categoryColor(index) } as CSSProperties} onClick={() => setDraft({ choice: index })}><b data-fit="choice" data-fit-lines="4">{choice}</b></button>)}</div>
      <LockIn locked={Boolean(locked)} disabled={!usable || chosen === null} onClick={() => lock()} /></>; }
  const text = locked && 'text' in locked ? locked.text : draft && 'text' in draft ? draft.text : '';
  return <>{head}<TypedAnswer text={text} disabled={!usable} onChange={value => setDraft(value.trim() ? { text: value } : null)} onLock={() => lock()} />
    <LockIn locked={Boolean(locked)} disabled={!usable || !text.trim()} onClick={() => lock()} /></>;
}

export function TypedAnswer({ text, disabled, onChange, onLock }: { text: string; disabled: boolean; onChange: (text: string) => void; onLock: () => void }) {
  const t = useTexts('quiz-board');
  return <input className="qbp-typed" value={text} maxLength={QUIZ_BOARD_LIMITS.answer} disabled={disabled} autoComplete="off" enterKeyHint="done" aria-label={t('yourAnswer')} placeholder={t('yourAnswer')}
    onChange={event => onChange(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); onLock(); } }} />;
}
export function LockIn({ locked, disabled, onClick, label }: { locked: boolean; disabled: boolean; onClick: () => void; label?: string }) {
  const t = useTexts('quiz-board');
  return <div className="qbp-lock">{locked ? <p role="status"><Icon name="check" size={26} />{t('lockedIn')}</p> : <button type="button" disabled={disabled} onClick={onClick}>{label ?? translate('minigame-kit', 'lockIn')}</button>}</div>;
}
