import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { RoomSnapshot, StakePoints } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { useText } from '../presentation/look.js';
import { translate } from '../i18n/texts.js';
import { useLanguage } from '../i18n/language.js';
import { formatPoints } from '../room/results.js';
import { HowFoot } from './foot.js';
import './how-it-works.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
/** The words' size, from a line or two down to the smallest that still reads across a room. */
const LARGEST = 54, SMALLEST = 30;
/** Screen only: the phones don't have the text, so it gets smaller rather than being cut. */
const SMALLEST_ALONE = 18;

/** The points at stake, short enough for a chip: the number, or what a vote is worth. */
export function StakeChip({ points }: { points: StakePoints }) {
  const t = useText(); const language = useLanguage();
  const [shown, spoken] = points.kind === 'round' ? [Number(formatPoints(points.milli)).toLocaleString(language), t(points.upTo ? 'explain.upTo' : 'explain.points', { points: formatPoints(points.milli) })]
    : [Number(points.perVoteMilli) > 0 ? t('explain.perVote', { points: formatPoints(points.perVoteMilli) }) : t('explain.mostVotes', { points: formatPoints(points.bonusMilli ?? '0') }), null];
  return <span className="how-points"><Icon name="star" size={30} />{spoken && <span className="visually-hidden">{spoken}</span>}<span aria-hidden={spoken ? true : undefined}>{shown}</span></span>;
}

/**
 * A maker's own explanation on the shared screen (page 58): their words, big, in the game's own style, with their picture
 * on the right half and the points at stake as a chip. No poster and no fade. Longer texts get smaller, down to 30 px;
 * what then still doesn't fit is on the phones.
 */
export function OwnScreen({ state, stage, remaining, heading, text }: { state: RoomSnapshot; stage: Stage; remaining: number | null; heading: ReactNode; text: string }) {
  const explain = stage.explain!; const words = useRef<HTMLDivElement>(null); const [cut, setCut] = useState(0);
  useLayoutEffect(() => {
    const box = words.current; if (!box) return;
    const fit = () => {
      const body = box.querySelector<HTMLElement>('.how-own-text'); if (!body) return;
      const smallest = explain.screenOnly ? SMALLEST_ALONE : SMALLEST; const fits = () => box.scrollHeight <= box.clientHeight + 1;
      box.classList.remove('is-cut'); body.style.removeProperty('--lines');
      let size = LARGEST; const set = () => { box.style.setProperty('--own', String(size)); };
      set(); while (!fits() && size > smallest) { size -= 1; set(); }
      if (fits()) { setCut(0); return; }
      // The last lines make room for “Read on on your phone”.
      box.classList.add('is-cut');
      const line = parseFloat(getComputedStyle(body).lineHeight); let lines = Math.floor(body.scrollHeight / line);
      do { lines -= 1; body.style.setProperty('--lines', String(lines)); } while (!fits() && lines > 1);
      setCut(lines);
    };
    fit(); let on = true; void document.fonts?.ready.then(() => { if (on) fit(); });
    const observer = new ResizeObserver(fit); observer.observe(box); return () => { on = false; observer.disconnect(); };
  }, [text, explain.screenOnly, Boolean(explain.picture), cut > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const players = state.players.length;
  // Beside a picture the faces move closer together, so the points keep their place.
  const gap = explain.picture && players > 5 ? Math.floor((408 - 66 * players) / (players - 1)) : 16;
  return <div className={`how-screen is-own${explain.picture ? ' has-picture' : ''}`} style={{ '--face-gap': gap } as CSSProperties}>
    {explain.picture && <img className="how-own-picture" src={explain.picture.url} alt="" />}
    <div ref={words} className="how-own-words">
      <p className="how-own-heading">{heading}</p>
      {text && <p className="how-own-text">{text}</p>}
      {cut > 0 && <p className="how-own-more"><Icon name="smartphone" size={30} />{translate('minigame-kit', 'readOnPhone')}</p>}
    </div>
    {cut > 0 && <p className="visually-hidden">{text}</p>}
    <HowFoot state={state} stage={stage} remaining={remaining} right={explain.points ? <span className="how-right"><StakeChip points={explain.points} /></span> : undefined} />
  </div>;
}
