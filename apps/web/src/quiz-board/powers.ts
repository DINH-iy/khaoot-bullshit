import { useLayoutEffect, useRef, useState } from 'react';
import type { QuizBoardPower, QuizBoardPowerKind, QuizBoardView } from '@party/contracts';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import type { IconName } from '../presentation/icons.js';

// The power-ups' icons and words, and when the screens show them (page 70).
type Words = { icon: IconName; name: TextKeyOf<'quiz-board'>; line: TextKeyOf<'quiz-board'> };
export const POWERS: Record<QuizBoardPowerKind, Words> = {
  double: { icon: 'flame', name: 'powerDouble', line: 'powerDoubleLine' }, allin: { icon: 'circle-dollar-sign', name: 'powerAllin', line: 'powerAllinLine' },
  steal: { icon: 'venetian-mask', name: 'powerSteal', line: 'powerStealLine' }, swap: { icon: 'arrow-left-right', name: 'powerSwap', line: 'powerSwapLine' },
  bomb: { icon: 'bomb', name: 'powerBomb', line: 'powerBombLine' }, freeze: { icon: 'snowflake', name: 'powerFreeze', line: 'powerFreezeLine' },
  shield: { icon: 'shield', name: 'powerShield', line: 'powerShieldLine' }, robin: { icon: 'hand-coins', name: 'powerRobin', line: 'powerRobinLine' },
  lucky: { icon: 'gift', name: 'powerLucky', line: 'powerLuckyLine' }, own: { icon: 'pencil', name: 'powerOwn', line: 'powerOwnLine' } };
const say = (key: TextKeyOf<'quiz-board'>, values?: Record<string, string>) => translate('quiz-board', key, values);
export const powerName = (power: QuizBoardPower): string => power.kind === 'own' && power.name || say(POWERS[power.kind].name);
/** What it does; the maker's own words for their own power-up. `picker`: who bets with All in. */
export const powerLine = (power: QuizBoardPower, picker = ''): string => power.kind === 'own' ? power.text ?? '' : say(POWERS[power.kind].line, { name: picker });

/** The square becomes the question (screen.tsx) and then its power-up stays about two seconds; a bet and an answer stay a little too. */
const POWER_MS = 2900; const PAUSE_MS = 2600;
export type Moment = 'power' | 'bet' | 'right';
/**
 * What a screen shows for a moment before it goes on: the power-up under a square that just opened, All in's bet before the
 * question, and the right answer before somebody is chosen. Only on a screen that saw it happen; a reload goes straight on.
 */
export function useMoment(view: QuizBoardView): Moment | null {
  const seen = useRef({ phase: view.phase, turn: view.turn }); const [now, setNow] = useState<{ what: Moment; key: string } | null>(null); const key = `${view.turn}:${view.phase}`;
  useLayoutEffect(() => {
    const before = seen.current; seen.current = { phase: view.phase, turn: view.turn }; if (before.phase === view.phase && before.turn === view.turn) return;
    const { question, phase } = view; const what: Moment | null = before.phase === 'board' && question?.power && phase !== 'board' ? 'power' : before.phase === 'stake' && phase === 'read' && question?.stake !== undefined ? 'bet'
      : before.phase === 'answer' && (phase === 'choose' || phase === 'shown' && question?.moved) ? 'right' : null;
    setNow(what && { what, key });
  }, [key]);
  useLayoutEffect(() => { if (!now) return; const timer = setTimeout(() => setNow(null), now.what === 'power' ? POWER_MS : PAUSE_MS); return () => clearTimeout(timer); }, [now]);
  return now?.key === key ? now.what : null;
}
