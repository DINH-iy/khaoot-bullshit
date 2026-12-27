import { useState } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import type { LiveStrokes } from '../../drawing/live-strokes.js';
import { translate, useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { useText } from '../../presentation/look.js';
import { AnswerStatus } from '../../room/answer-status.js';
import { TeamBadge } from '../../room/question-stage.js';
import { PhoneTitle } from '../shared/frame/phone-title.js';
import { TeamPicture } from './relay-drawing.js';
import './vote.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Team = NonNullable<NonNullable<Stage['minigame']>['relay']>['teams'][number];

/** The vote on a phone (canvas page 74): the other teams' drawings as big cards; tap one, then vote for it. */
export function RelayVote({ state, stage, teams, disabled, onVote, strokes }: { state: RoomSnapshot; stage: Stage; /** Without your own. */ teams: readonly Team[]; disabled: boolean; onVote: (teamId: string) => void; strokes?: LiveStrokes | undefined }) {
  const t = useText(); const c = useTexts('controls'); const [choice, setChoice] = useState<string | null>(null);
  if (state.view.ownSubmission) return <AnswerStatus stage={stage} players={state.players} title={t('vote.saved')} />;
  // The maker's own words, when they changed them; else the short question that fits a phone.
  const asked = t('minigame.voteBest'); const title = asked === translate('game-texts', 'minigame.voteBest') ? c('voteWhich') : asked; const chosen = teams.find(team => team.teamId === choice);
  return <form className="mg-field relay-vote" onSubmit={event => { event.preventDefault(); if (chosen && !disabled) onVote(chosen.teamId); }}>
    <PhoneTitle size={40} text={title} />
    <div className="mg-field-area" role="radiogroup" aria-label={title}>{teams.map(team => { const badge = stage.teams?.teams.find(entry => entry.teamId === team.teamId); return <button key={team.teamId} type="button" role="radio" aria-checked={team === chosen} aria-label={team.name} disabled={disabled} onClick={() => setChoice(team.teamId)}>
      <TeamPicture sessionId={state.view.sessionId} stageRunId={stage.id} team={team} strokes={strokes} label={c('drawingOf', { name: team.name })} />
      <span className="relay-vote-team">{badge && <TeamBadge team={badge} />}<b>{team.name}</b></span>{team === chosen && <span className="relay-vote-check"><Icon name="check" size={28} /></span>}</button>; })}</div>
    <button type="submit" className="mg-field-action" disabled={disabled || !chosen}>{chosen ? c('voteFor', { name: chosen.name }) : c('voteTap')}</button>
  </form>;
}
