import { useEffect, useState } from 'react';
import { REACTIONS, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { cardLengths, useCardIndex } from './card-clock.js';
import { ordinal } from '../../i18n/ordinal.js';
import { placeWord, type ShowEntry } from './entries.js';
import { MadeThing } from './screen.js';
import './showcase-phone.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const s = (key: TextKeyOf<'showcase'>, values?: Record<string, string | number>) => translate('showcase', key, values);

/** The six reactions page 41 puts under the picture (positions in REACTIONS): 😂 ❤️ 🔥 👏 😮 🎉. */
const SHOW_REACTIONS = ['😂', '❤️', '🔥', '👏', '😮', '🎉'].map(emoji => REACTIONS.indexOf(emoji as typeof REACTIONS[number]));
const ON: Record<ShowEntry['kind'], TextKeyOf<'showcase'>> = { image: 'pictureOn', gif: 'pictureOn', video: 'videoOn', drawing: 'drawingOn', text: 'answerOn' };
const ON_PLAIN: Record<ShowEntry['kind'], TextKeyOf<'showcase'>> = { image: 'pictureOnPlain', gif: 'pictureOnPlain', video: 'videoOnPlain', drawing: 'drawingOnPlain', text: 'answerOnPlain' };

/**
 * A phone while the shared screen shows the results one by one (page 41): what is on the big screen now, marked
 * “On screen now” (yours with a gold ring and “You're on the big screen!”), your own entry and what it got or when it
 * comes, and a row of reactions that float up on the big screen.
 */
export function PhoneOnScreen({ state, stage, entries, offset, onReact }: { state: RoomSnapshot; stage: Stage; entries: ShowEntry[]; offset: number; onReact?: ((reaction: number) => void) | undefined }) {
  const index = useCardIndex(stage.resultCards, cardLengths(stage.resultCards, entries.map(entry => entry.kind === 'video' ? entry.durationMs ?? undefined : undefined)), offset);
  const shown = entries[index]; const ownAt = entries.findIndex(entry => entry.own); const own = ownAt >= 0 ? entries[ownAt]! : null;
  const [sent, setSent] = useState<number | null>(null);
  useEffect(() => { if (sent === null) return; const timer = setTimeout(() => setSent(null), 1200); return () => clearTimeout(timer); }, [sent]);
  if (!shown) return null;
  const mine = shown.own;
  const allowed = state.settings.reactions && onReact ? SHOW_REACTIONS.filter(reaction => reaction >= 0 && state.settings.reactionChoices.includes(reaction)) : [];
  const row = !own ? null : own.gained ? { title: s(stage.challenge ? 'hostGave' : 'youGot'), sub: own.place ? placeWord(own.place) : own.votes !== null ? s(own.votes === 1 ? 'voteOne' : 'votesN', { count: own.votes }) : '', pill: own.gained }
    : mine ? null : ownAt > index ? { title: s('yoursLater'), sub: s('shownNth', { place: ordinal(ownAt + 1) }), pill: '' } : { title: s('yoursShown'), sub: s('shownNth', { place: ordinal(ownAt + 1) }), pill: '' };
  return <section className="so-phone" aria-labelledby="so-phone-title">
    <p className="so-phone-count">{s('cardOf', { current: index + 1, total: entries.length })}</p>
    <h2 id="so-phone-title" className="so-phone-title">{mine ? s('youOnScreen') : shown.unnamed ? s(ON_PLAIN[shown.kind]) : s(ON[shown.kind], { name: shown.name })}</h2>
    <div className={`so-phone-big kind-${shown.kind}${mine ? ' is-mine' : ''}`}><MadeThing sessionId={state.view.sessionId} entry={shown} still />
      <span className="so-phone-tag"><Icon name="tv" size={13} />{s('onScreenNow')}</span></div>
    {row && own && <div className="so-phone-row">
      <span className={`so-phone-thumb kind-${own.kind}`}><MadeThing sessionId={state.view.sessionId} entry={own} still /></span>
      <span className="so-phone-row-text"><strong>{row.title}</strong>{row.sub && <small>{row.sub}</small>}</span>
      {row.pill && <span className="so-phone-pill">{row.pill}</span>}
    </div>}
    {allowed.length > 0 && <div className="so-phone-react" role="group" aria-labelledby="so-phone-react">
      <span id="so-phone-react" className="so-phone-react-label">{s('reactOnScreen')}</span>
      <div className="so-phone-react-row">{allowed.map(reaction => <button key={reaction} type="button" className="so-phone-react-button" aria-pressed={sent === reaction}
        aria-label={s('sendReaction', { reaction: REACTIONS[reaction]! })} onClick={() => { onReact!(reaction); setSent(reaction); }}>{REACTIONS[reaction]}</button>)}</div>
    </div>}
  </section>;
}
