import { useEffect, useState } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { translate } from '../i18n/texts.js';
import { SceneTextContent } from '../presentation/scene-text.js';
import './round-card.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** Whether the round card of this scene still shows (server clock, so every screen ends it together). */
export function useRoundCard(stage: Stage | null | undefined, clockOffset: number): boolean {
  const until = stage?.roundCardUntil ? Date.parse(stage.roundCardUntil) : null;
  const left = () => until === null ? 0 : until - (Date.now() + clockOffset);
  const [shown, setShown] = useState(() => left() > 0);
  useEffect(() => {
    const ms = left(); setShown(ms > 0);
    if (ms <= 0) return;
    const timeout = setTimeout(() => setShown(false), ms);
    return () => clearTimeout(timeout);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until, clockOffset]);
  return shown;
}

/**
 * The round switch: a short card in the game's look before a scene that starts a new round, on the shared screen and
 * the phones (and in the host's preview). Round, its number, and the round's name when it has one.
 */
export function RoundCard({ round }: { round: NonNullable<Stage['round']> }) {
  return <div className="round-card" role="status" aria-label={round.name ? `${translate('room', 'roundN', { number: round.number })} · ${round.name}` : translate('room', 'roundN', { number: round.number })}>
    <div className="round-card-burst" aria-hidden="true" />
    <div className="round-card-inner" aria-hidden="true">
      <span className="round-card-kicker">{translate('room', 'roundKicker')}</span>
      <span className="round-card-number">{round.number}</span>
      {round.name && <span className="round-card-name">{round.name}</span>}
    </div>
  </div>;
}

/**
 * A Round scene in the standard round graphic: the round's intro on every screen, for as long as the scene lasts.
 * The scene's title over the round's big number (or the title big when the number is left out, or *The final round*),
 * the round's name, then the scene's text.
 */
export function RoundIntro({ round, intro, title, text, preview = false }: { round: NonNullable<Stage['round']>; intro: NonNullable<Stage['roundIntro']>; title: string; text: string; preview?: boolean }) {
  const big = intro.final ? translate('room', 'finalRound') : intro.number === false ? null : String(round.number);
  return <div className={`round-card round-intro${preview ? ' is-preview' : ''}`} aria-hidden={preview || undefined}>
    <div className="round-card-burst" aria-hidden="true" />
    <div className="round-card-inner">
      <h2 {...(preview ? {} : { id: 'stage-heading' })} className="round-intro-heading">
        {big !== null && !intro.final && <><span className="round-card-kicker"><SceneTextContent text={title} /></span><span className="visually-hidden"> </span></>}
        <span className={intro.final ? 'round-card-number round-intro-words' : big === null ? 'round-card-number round-intro-words' : 'round-card-number'}>
          {big ?? <SceneTextContent text={title} />}</span>
      </h2>
      {round.name && <p className="round-card-name">{round.name}</p>}
      {text.trim() && <p className="round-intro-text"><SceneTextContent text={text} /></p>}
    </div>
  </div>;
}
