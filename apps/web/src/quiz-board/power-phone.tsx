import { useEffect, useRef, useState } from 'react';
import type { QuizBoardPower } from '@party/contracts';
import { useFit } from '../how-it-works/fit.js';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { rumble } from '../room-extras/phone-feedback.js';
import { formatPoints } from '../room/results.js';
import { SeatMark, Title, Verdict, type PhoneProps } from './phone.js';
import { seatOf, type BoardQuestion, type Seat, type Send } from './model.js';
import { powerLine, powerName, POWERS } from './powers.js';

/** What lay under the square, as the shared screen shows it at the same moment. */
export const PowerPhone = ({ power, picker }: { power: QuizBoardPower; picker: Seat | null }) => { const line = powerLine(power, picker?.name);
  return <div className="qbp-area is-power"><span className="qbp-slam"><Icon name={POWERS[power.kind].icon} size={150} /><b data-fit="area" style={{ '--size': 60 } as never}>{powerName(power)}</b>{line && <i>{line}</i>}</span></div>; };
/** A line under the question for as long as it is asked. */
export const PowerLine = ({ power }: { power: QuizBoardPower }) => <p className="qbp-power-line"><Icon name={POWERS[power.kind].icon} size={18} /><span>{powerName(power)}</span></p>;
/** Out for this question (board: You are frozen). */
export function Frozen() { const t = useTexts('quiz-board'); useEffect(() => rumble(60), []);
  return <div className="qbp-area is-frozen" role="status"><span><Icon name="snowflake" size={170} /><b data-fit="area" style={{ '--size': 66 } as never}>{t('frozen')}</b><i>{t('youSkip')}</i></span></div>; }
/** Right with a shield under it: first what it gave, then the shield (board: You won a shield). */
export function WonShield({ points, line }: { points: number; line: string }) {
  const t = useTexts('quiz-board'); const [verdict, setVerdict] = useState(true); const box = useRef<HTMLDivElement>(null); useFit(box, String(verdict)); useEffect(() => { const timer = setTimeout(() => setVerdict(false), 1800); return () => clearTimeout(timer); }, []);
  return verdict ? <Verdict right points={points} line={line} /> : <div ref={box} className="qbp-middle is-shield" role="status"><Title size={42}>{t('gotShield')}</Title><Icon name="shield" size={220} /><Title size={32}>{t('nextFree')}</Title></div>;
}

/** Steal: let chance decide from whom. */
const RANDOM = 'random';
const ASK = { steal: 'stealWho', swap: 'swapWho', freeze: 'freezeWho' } as const;
/** Who can be chosen, the highest score first, and a button to do it (board: Steal, freeze, swap: who?). Also on the host's screen. */
export function ChooseWho({ state, stage, view, question, disabled, send, host = false }: Pick<PhoneProps, 'state' | 'stage' | 'view' | 'disabled'> & { question: BoardQuestion; send: Send; /** On the host's own screen the heading is there already. */ host?: boolean }) {
  const t = useTexts('quiz-board'); const [chosen, setChosen] = useState<string | null>(null); const [sent, setSent] = useState(false);
  const kind = question.power?.kind === 'swap' || question.power?.kind === 'freeze' ? question.power.kind : 'steal'; const rows = (question.choosable ?? []).map(id => seatOf(state, stage, view, id)).sort((a, b) => Number(b.total ?? 0) - Number(a.total ?? 0));
  const go = (seat: string | null) => { setSent(true); send('quizBoard.choose', { stageRunId: stage.id, turn: view.turn, seat }); }; const still = disabled || sent; const random = kind === 'steal' && rows.length > 1; const now = random && chosen === RANDOM || rows.some(seat => seat.id === chosen) ? chosen : null;
  const target = () => now === RANDOM ? rows[Math.floor(Math.random() * rows.length)]!.id : now;
  // A refused tap (the other just left) can be tried again.
  useEffect(() => { if (!sent) return; const timer = setTimeout(() => setSent(false), 2500); return () => clearTimeout(timer); }, [sent]);
  useEffect(() => { if (!host) rumble(60); }, [host]);
  return <>{!host && <><div className="qbp-who-icon"><Icon name={POWERS[kind].icon} size={84} /></div><Title size={40}>{t(ASK[kind])}</Title></>}
    <div className="qbp-who" role="group" aria-label={t(ASK[kind])}>{random && <button type="button" aria-pressed={now === RANDOM} disabled={still} onClick={() => setChosen(RANDOM)}><Icon name="dices" size={host ? 34 : 54} /><b>{t('randomWho')}</b></button>}{rows.map(seat => <button key={seat.id} type="button" aria-pressed={now === seat.id} disabled={still} onClick={() => setChosen(seat.id)}><SeatMark seat={seat} size={host ? 44 : 70} /><b>{seat.name}</b>{seat.total !== null && <strong>{formatPoints(seat.total)}</strong>}</button>)}</div>
    <div className="qbp-lock qbp-who-foot"><button type="button" disabled={still || !now} onClick={() => go(target())}>{kind === 'steal' ? t('stealPoints', { points: view.rows[question.row]!.right }) : t(kind === 'swap' ? 'powerSwap' : 'powerFreeze')}</button>
      <button type="button" className="is-skip" disabled={still} onClick={() => go(null)}>{t('skip')}</button></div></>;
}
