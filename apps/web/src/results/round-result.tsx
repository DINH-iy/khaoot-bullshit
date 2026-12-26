import type { RoomSnapshot } from '@party/contracts';
import { showEntries } from '../room/showcase/entries.js';
import { NobodyResult } from './cases.js';
import type { Stage } from './model.js';
import { AboutResult, LikelyResult, WroteResult } from './rounds/card-rounds.js';
import { ChallengeResult } from './rounds/challenge.js';
import { DuelResult, duelOver } from './rounds/duel.js';
import { PollResult, QuizResult } from './rounds/choice.js';
import { madeOf, PicturesResult, writtenOf, WritingResult } from './rounds/made.js';
import { NumberResult } from './rounds/number.js';
import { OrderResult } from './rounds/order.js';
import { everyone, RoundScreen, type RoundProps } from './rounds/shared.js';
import { resultText as t } from './words.js';

/** Whether this round's result is a screen of its own (page 60) on the shared screen now: every revealed round that is not a minigame, once its winner and cards are through (page 41), or a duel's last move has been seen (`done`). */
export function hasRoundResult(state: RoomSnapshot, stage: Stage | null | undefined, done: boolean): stage is Stage {
  if (!stage?.revealed || !stage.reveal || state.view.status === 'FINISHED') return false;
  if (stage.kind === 'duel') return done && duelOver(stage);
  if (stage.kind === 'whowrote') return Boolean(stage.whoWrote && stage.reveal.answer?.kind === 'whoWrote'); if (stage.kind === 'aboutplayer') return Boolean(stage.aboutPlayer && stage.reveal.answer?.kind === 'aboutPlayer'); if (stage.kind === 'mostlikely') return Boolean(stage.mostLikely && stage.reveal.answer?.kind === 'mostLikely');
  return stage.kind === 'challenge' || stage.kind === 'quizboard' || ((stage.kind === 'collect' || stage.kind === 'vote') && done);
}

/** A round's result on the shared screen: everyone stands in what they just did, and the title says what happened. */
export function RoundResult({ state, stage }: RoundProps) {
  const answer = stage.reveal?.answer; const key = `${stage.id}:${stage.whoWrote?.index ?? stage.aboutPlayer?.index ?? stage.mostLikely?.index ?? 0}`; const props = { state, stage };
  if (stage.kind === 'duel') return <DuelResult key={key} {...props} />;
  switch (answer?.kind) {
    case 'choice': return answer.correctChoiceKey === null ? <PollResult key={key} {...props} answer={answer} /> : <QuizResult key={key} {...props} answer={answer} />;
    case 'number': return <NumberResult key={key} {...props} answer={answer} />;
    case 'order': return <OrderResult key={key} {...props} answer={answer} />;
    case 'text': return <WritingResult key={key} {...props} made={writtenOf(state, stage, answer)} />;
    case 'whoWrote': return <WroteResult key={key} {...props} answer={answer} />;
    case 'aboutPlayer': return <AboutResult key={key} {...props} answer={answer} />;
    case 'mostLikely': return <LikelyResult key={key} {...props} answer={answer} />;
    case 'media': case 'drawing': case 'vote': { const made = madeOf(state, stage, showEntries(state, stage) ?? []); const writing = answer.kind === 'vote' && made.every(entry => entry.show?.kind === 'text');
      return writing ? <WritingResult key={key} {...props} made={made} /> : <PicturesResult key={key} {...props} made={made} />; }
    default: return stage.kind === 'challenge' || stage.kind === 'quizboard' || stage.reveal?.awards.length || stage.reveal?.teamAwards.length || stage.challenge?.criteria ? <ChallengeResult key={key} {...props} /> : <Later key={key} {...props} />;
  }
}
/** Answers a later scene shows (Show answers): they are in, and nobody sees them yet. */
function Later({ state, stage }: RoundProps) {
  const people = everyone(state, stage).filter(entrant => !stage.answeredIds || stage.answeredIds.includes(entrant.key));
  return <RoundScreen state={state} stage={stage} kind="writing" title={t(people.length ? 'laterTitle' : 'sentNone')} look={{ top: 110, size: 92 }} entrants={[]}><NobodyResult people={people.length ? people : everyone(state, stage)} icon="message-square-text" sentence={people.length ? t('laterLine') : t('noplayLine')} tilted={false} /></RoundScreen>;
}
