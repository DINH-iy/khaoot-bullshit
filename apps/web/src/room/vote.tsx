import { useId, useState, type ReactNode } from 'react';
import { voteChoices, type SubmissionValue, type RoomSnapshot } from '@party/contracts';
import { MediaView } from './media-upload.js';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { useText } from '../presentation/look.js';
import { Icon } from '../presentation/icons.js';
import './social-stages.css';
import './showcase/showcase-phone.css';
import { clock } from './showcase/card-clock.js';
const p = (key: TextKeyOf<'play'>, values?: Record<string, string | number>) => translate('play', key, values);
import { StoredDrawing } from '../drawing/drawing-view.js';
import { Avatar } from '../players/avatar.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export function savedVote(state: RoomSnapshot) {
  return state.role === 'player' ? state.view.ownSubmission?.value : undefined;
}

export function SavedVoteBadge() {
  return <span className="saved-vote-badge"><span aria-hidden="true">✓ </span>{p('savedVote')}</span>;
}

type Entry = NonNullable<Stage['ballot']>[number];

/** `tile`: a vote's tile, which shows a photo's small copy. */
export function BallotContent({ sessionId, entry, label, tile = false }: { sessionId: string; entry: Entry; label: string; tile?: boolean }) {
  return entry.content.kind === 'text' ? <span className="ballot-text">{entry.content.text}</span>
    : entry.content.kind === 'drawing' ? <StoredDrawing sessionId={sessionId} assetIds={[entry.content.assetId]} label={label} /> : <MediaView sessionId={sessionId} media={entry.content} label={label} tile={tile} />;
}

/** Players can choose or rank eligible entries. The host and display view the ballot. */
export function VoteBallot({ state, stage, canVote, disabled, onVote }: { state: RoomSnapshot; stage: Stage; canVote: boolean; disabled: boolean; onVote: (value: SubmissionValue) => void }) {
  const me = state.players.find(player => player.id === state.selfPlayerId);
  return <Ballot sessionId={state.view.sessionId} ballot={stage.ballot ?? []} mode={stage.voteMode ?? 'single'} limit={stage.voteLimit ?? 1}
    saved={voteChoices(savedVote(state))} canVote={canVote} disabled={disabled} onVote={onVote} ownFace={me ? <Avatar look={me.look} size={34} /> : undefined} />;
}

export function Ballot({ sessionId, ballot, mode, limit, saved, canVote, disabled, onVote, ownFace }: {
  sessionId: string; ballot: Entry[]; mode: NonNullable<Stage['voteMode']>; limit: number; saved: readonly string[];
  canVote: boolean; disabled: boolean; onVote: (value: SubmissionValue) => void;
  /** Your face, on your own entry in a list of answers (page 53, 32). */ ownFace?: ReactNode;
}) {
  const t = useText();
  const s = useTexts('social');
  const [choices, setChoices] = useState<string[]>([]);
  const toggle = (id: string) => setChoices(previous => mode === 'single' ? [id] : previous.includes(id) ? previous.filter(choice => choice !== id) : [...previous, id].slice(0, limit));
  const ids = useId();
  if (!ballot.length) return <p>{p('nothingBallot')}</p>;
  const entries = ballot.map((entry, index) => ({ entry, name: p('entryN', { number: index + 1 }) }));
  // Pictures and drawings sit side by side as tiles; text answers are rows: a number, the answer, a mark (boards SPhone_vote*, STv_vote).
  const tiles = ballot.some(entry => entry.content.kind !== 'text');
  const layout = `ballot ballot-${tiles ? 'tiles' : 'rows'}`;
  const number = (index: number) => <span className="ballot-num" aria-hidden="true">{index + 1}</span>;
  // The name (“Entry 2”) is read out; on rows the number shows it.
  const nameClass = tiles ? 'ballot-name' : 'ballot-name visually-hidden';
  const yours = (entry: Entry) => entry.own && <span className="ballot-yours" aria-hidden="true">{s('yours')}</span>;
  // A video's length on its tile (page 41): the tile shows a still, the length says it is a video.
  const length = (entry: Entry) => entry.content.kind === 'media' && entry.content.mediaKind === 'video' && <span className="ballot-length" aria-hidden="true"><Icon name="play" size={10} />{entry.content.durationMs ? clock(entry.content.durationMs) : ''}</span>;
  if (!canVote) return <ul className={layout}>{entries.map(({ entry, name }, index) => {
    const selected = saved.includes(entry.submissionId);
    return <li key={entry.submissionId} className={`ballot-entry${selected ? ' saved-vote' : ''}${entry.own ? ' own-entry' : ''}`}>
      {number(index)}
      <span className={nameClass}>{name}{entry.own ? ' (yours)' : ''}</span>
      <BallotContent sessionId={sessionId} entry={entry} label={name} tile />
      {yours(entry)}{length(entry)}
      {selected && <SavedVoteBadge />}
    </li>;
  })}</ul>;
  const count = choices.length;
  const allowed = mode === 'single' ? 1 : limit;
  const votesYouHave = translate('showcase', allowed === 1 ? 'voteOne' : 'votesN', { count: allowed });
  // On pictures (page 41) the button names the number chosen: “Vote for 6”.
  const chosenNumber = count ? ballot.findIndex(entry => entry.submissionId === choices[0]) + 1 : 0;
  // A list of answers, one vote (page 53, 32): *Vote* with a heart, dim until one is chosen.
  const submit = mode === 'single' ? (tiles ? count ? translate('showcase', 'voteForN', { number: chosenNumber }) : s('pickFirst') : <><Icon name="heart" size={24} />{s('voteShort')}</>)
    : mode === 'ranked' ? (count ? s('saveTop', { count }) : s('tapFirst'))
    : count ? (count === 1 ? s('saveVoteOne') : s('saveVotes', { count })) : s('pickUpTo', { count: limit });
  return <form className="ballot-form" onSubmit={event => { event.preventDefault(); if (choices.length && !disabled) onVote(mode === 'single' ? { kind: 'vote', submissionId: choices[0]! } : { kind: 'vote-list', submissionIds: choices }); }}>
    {/* On pictures (page 41) the phone says how many votes it has, top right; “Yours” on its tile says the rest. */}
    {tiles ? <p className="ballot-count">{votesYouHave}</p> : mode === 'single' ? <p className="visually-hidden">{s('voteHint')}</p> : <p className="ballot-hint">{mode === 'ranked' ? s('rankHint') : s('voteHint')}</p>}
    <fieldset className="ballot-fieldset"><legend className="ballot-legend visually-hidden">{t('vote.legend')}</legend><div className={layout} data-mode={mode}>{entries.map(({ entry, name }, index) => {
      const chosen = choices.indexOf(entry.submissionId);
      const nameId = `${ids}-${index}`; const textId = `${nameId}-text`; const rankId = `${nameId}-rank`;
      // Ranked: the place in the order is part of the choice's name ("1. Entry 2: …"), not only the number on the mark.
      const ranked = mode === 'ranked' && chosen >= 0;
      // The whole row is the choice; the radio or checkbox lies over the mark, which shows ✓ (or the rank).
      return <label key={entry.submissionId} className={`ballot-entry ballot-option${chosen >= 0 ? ' chosen' : ''}${entry.own ? ' own-entry' : ''}`}>
        {tiles && number(index)}
        <input type={mode === 'single' ? 'radio' : 'checkbox'} name="vote" value={entry.submissionId} aria-labelledby={`${ranked ? `${rankId} ` : ''}${entry.content.kind === 'text' ? `${nameId} ${textId}` : nameId}`}
          disabled={disabled || entry.own || (mode !== 'single' && choices.length >= limit && chosen < 0)} checked={chosen >= 0} onChange={() => toggle(entry.submissionId)} />
        {ranked && <span className="visually-hidden" id={rankId}>{chosen + 1}.</span>}
        <span className={nameClass} id={nameId}>{name}{entry.own ? ' (yours)' : ''}</span>
        {entry.content.kind === 'text' ? <span className="ballot-text" id={textId}>{entry.content.text}</span> : <BallotContent sessionId={sessionId} entry={entry} label={name} tile />}
        {yours(entry)}{length(entry)}
        {/* Rows: a heart (filled once chosen; the rank when ranking); your own entry shows your face (page 53, 32). */}
        {entry.own ? !tiles && ownFace && <span className="ballot-own-face" aria-hidden="true">{ownFace}</span>
          : <span className="ballot-mark" aria-hidden="true">{chosen >= 0 && mode === 'ranked' ? chosen + 1 : tiles ? chosen >= 0 ? <Icon name="check" size={16} /> : null : <Icon name="heart" size={22} />}</span>}
      </label>;
    })}</div></fieldset>
    <button className={`ballot-submit primary${!tiles && mode === 'single' ? ' q-save' : ''}`} disabled={disabled || !choices.length}>{submit}</button>
  </form>;
}
