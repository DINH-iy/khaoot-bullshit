import type { CSSProperties } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Avatar } from '../../players/avatar.js';
import { PhoneResultCard } from '../../results/phone-card.js';
import { PlaceCard } from '../../room/place-card.js';
import { PhoneTitle } from '../shared/frame/phone-title.js';
import './dot-result.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
/** Where both numbers stand on the line, in percent. Their labels keep apart when the numbers are close; the marks never move. */
export function dotLine(count: number, guess: number): { count: number; guess: number; countLabel: number; guessLabel: number } {
  const most = Math.max(count, guess, 1) * 1.55; const at = (value: number) => 100 * value / most; const real = at(count); const own = at(guess);
  const wide = 9 + 2.2 * (String(count).length + String(guess).length); const short = Math.max(0, wide - Math.abs(real - own)) / 2; const side = own <= real ? 1 : -1; const inside = (value: number) => Math.max(8, Math.min(92, value));
  return { count: real, guess: own, countLabel: inside(real + side * short), guessLabel: inside(own - side * short) };
}

/** Count the Dots on your phone (canvas page 74): how many there were, your face on a line beside it, and the card every result has. */
export function DotPhoneResult({ state, stage, count, guess, place, earned, label }: { state: RoomSnapshot; stage: Stage; count: number; guess?: number | undefined; place: number | null; earned: bigint; label: string }) {
  const c = useTexts('controls'); const self = state.players.find(player => player.id === state.selfPlayerId); const line = dotLine(count, guess ?? count); const left = (value: number) => ({ left: `${value}%` }) as CSSProperties;
  return <div className="mg-field dot-told" role="region" aria-label={label}>
    <PhoneTitle size={46} text={c('dotWere', { count })} />
    <div className="mg-field-area" aria-hidden="true"><div className="dot-line"><i className="dot-line-bar" /><i className="dot-line-real" style={left(line.count)} />
      {guess !== undefined && <><i className="dot-line-own" style={left(line.guess)} />{self && <span className="dot-line-face" style={left(line.guess)}><Avatar look={self.look} size={76} /></span>}{guess !== count && <b style={left(line.guessLabel)}>{guess}</b>}</>}
      <strong style={left(guess === undefined || guess === count ? line.count : line.countLabel)}>{count}</strong></div></div>
    <PhoneResultCard place={place} earned={earned} fact={guess === undefined ? c('dotNoGuess') : guess === count ? c('dotExact') : c('dotSaid', { count: guess })} foot={!state.arcade && <PlaceCard state={state} stage={stage} trophy />} />
  </div>;
}
