import { useEffect, useState } from 'react';
import type { QuizBoardView } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { rumble } from '../room-extras/phone-feedback.js';
import { LockIn, TypedAnswer } from './everybody-phone.js';
import { betSteps } from './model.js';
import { QuestionText, Title, Verdict, type PhoneProps } from './phone.js';

/** The last question on a phone: bet (phone-last-question-bet), write (phone-last-question-write), and what it gave. */
export function LastPhone({ stage, view, last, disabled, send }: PhoneProps & { last: NonNullable<QuizBoardView['last']> }) {
  const t = useTexts('quiz-board'); const { mine } = view; const turn = { stageRunId: stage.id, turn: view.turn }; const can = !disabled && Boolean(mine?.seat);
  const [typed, setTyped] = useState(''); const [sent, setSent] = useState<string | null>(null);
  useEffect(() => { rumble(40); }, [view.phase]);
  if (view.phase === 'bet') return <Bet category={last.category} most={mine?.most ?? 0} placed={mine?.bet} disabled={!can} onBet={amount => send('quizBoard.bet', { ...turn, amount })} />;
  const own = last.seats.find(entry => entry.seat === mine?.seat); const got = own?.opened;
  if (view.phase === 'reveal' && got && got.right !== null) return <Verdict right={got.right} points={got.points} />;
  const locked = mine?.text ?? sent; const writing = view.phase === 'write' && can && locked === null;
  const lock = () => { const text = typed.trim(); if (!writing || !text) return; setSent(text); send('quizBoard.answer', { ...turn, answer: { text } }); };
  return <><QuestionText text={last.text ?? ''} height={160} shows={last.shows} />
    {view.phase === 'reveal' && locked === null ? null : <TypedAnswer text={locked ?? typed} disabled={!writing} onChange={setTyped} onLock={lock} />}
    {mine?.bet !== undefined && <p className="qbp-note">{t('youBet', { points: mine.bet })}</p>}
    {view.phase === 'write' && <LockIn locked={locked !== null} disabled={!writing || !typed.trim()} onClick={lock} />}</>;
}

/** How much: − and + in whole steps, or everything. */
export function Bet({ category, most, placed, disabled, onBet, accent = false }: { category: string; most: number; placed: number | undefined; disabled: boolean; onBet: (amount: number) => void; accent?: boolean }) {
  const t = useTexts('quiz-board'); const { step, start } = betSteps(most); const [amount, setAmount] = useState(start); const [sent, setSent] = useState(false);
  const locked = placed !== undefined || sent; const now = placed ?? Math.min(amount, most); const change = (to: number) => setAmount(Math.max(0, Math.min(most, to))); const still = locked || disabled;
  return <><div className={`qbp-bet-title${accent ? ' is-accent' : ''}`}><Title size={accent ? 64 : 60}>{category || t('last')}</Title></div><p className="qbp-note">{t('howMuchYou')}</p>
    <output className="qbp-bet" aria-live="polite"><Title size={150}>{now}</Title></output>
    {!locked && <div className="qbp-steps"><button type="button" disabled={still || now === 0} onClick={() => change(now - step)}>−{step}</button><button type="button" disabled={still || now === most} onClick={() => change(now + step)}>+{step}</button><button type="button" disabled={still} onClick={() => change(most)}>{t('all')}</button></div>}
    <LockIn locked={locked} disabled={still} label={t('betNow', { points: now })} onClick={() => { setSent(true); onBet(now); }} /></>;
}
