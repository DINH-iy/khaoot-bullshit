import type { CSSProperties } from 'react';
import { answerMark, type AnswerOption, type AnswerPlacement, type FullTheme } from '@party/contracts';
import { AnswerOptionLabel } from './scene-text.js';
import { Mark } from './mark-icons.js';
import { slideObjectStyle } from './slide-object.js';

export function answerPlacementStyle(placement: AnswerPlacement): CSSProperties {
  // A fixed height: the answer's text fits the card the author drew (presentation/fit-text.ts), it does not grow it.
  // (Without --slide-y: only a placed question keeps clear of the head line.)
  const { left, top, width } = slideObjectStyle(placement);
  return { left, top, width, height: `${placement.height}%`, rotate: placement.rotation ? `${placement.rotation}deg` : undefined };
}

export const answerAccent = (index: number) => `var(--a${index % 8 + 1})`;

export function SlideAnswers({ options, theme, label }: { options: readonly AnswerOption[]; theme: FullTheme; label: string }) {
  if (!options.some(option => option.placement)) return null;
  return <ol className="scene-slide-layer scene-slide-answers options-board" data-fit-same aria-label={label}>
    {options.map((option, index) => {
      if (!option.placement) return null;
      const mark = answerMark(theme, index, options.length);
      return <li key={option.key} className="scene-positioned-answer" data-fit-text="line" style={{
        ...answerPlacementStyle(option.placement), '--positioned-answer-color': answerAccent(index),
      } as CSSProperties}>
        {mark !== null && <span className="answer-mark" aria-hidden="true"><Mark text={mark} /></span>}<AnswerOptionLabel option={option} />
      </li>;
    })}
  </ol>;
}
