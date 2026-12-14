import { useRef } from 'react';
import type { RoomSnapshot, SceneTextStyle } from '@party/contracts';
import { QuestionHead } from '../../room/question-stage.js';
import { Ballot } from '../../room/vote.js';
import { translate } from '../../i18n/texts.js';
import { SceneTextContent, sceneTextProps } from '../../presentation/scene-text.js';
import { SceneComposition } from '../../presentation/scene-composition.js';
import { Icon } from '../../presentation/icons.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
type Entry = NonNullable<RoomStage['ballot']>[number];
type VoteMode = NonNullable<RoomStage['voteMode']>;

/** Three made-up answers to vote on (the room's come from the round voted on); on a phone the last one is the player's own. */
function sampleBallot(own: boolean): Entry[] {
  return (['voteSampleOne', 'voteSampleTwo', 'voteSampleThree'] as const).map((key, index) => ({
    submissionId: `5a1f0c1e-0000-4000-8000-00000000000${index + 1}`, own: own && index === 2,
    content: { kind: 'text', text: translate('editor-fields', key) },
  }));
}
const voteMode = (stage: Record<string, unknown>): VoteMode => stage['voteMode'] === 'multi' || stage['voteMode'] === 'ranked' ? stage['voteMode'] : 'single';
const voteLimit = (stage: Record<string, unknown>) => typeof stage['voteLimit'] === 'number' ? stage['voteLimit'] : 1;

/**
 * The shared screen of a vote (board STv_vote), drawn by the room's own ballot (room/vote.tsx): the answers numbered and
 * without names, and the hint under them. It goes under the editable question, as the room's answers slot does.
 */
export function VoteScreenBallot({ stage }: { stage: Record<string, unknown> }) {
  return <div className="answers-slot canvas-ballot" aria-hidden="true" inert><div className="ballot-slot">
    <Ballot sessionId="preview" ballot={sampleBallot(false)} mode={voteMode(stage)} limit={voteLimit(stage)} saved={[]} canVote={false} disabled onVote={() => {}} />
    <p className="q-seats-hint">{translate('social', 'screenVoteHint')}</p>
  </div></div>;
}

/** A vote on a phone (boards SPhone_vote*), drawn by the room's own parts: the head, the question (in the author's lettering only when they set one, as in the room), the ballot with its hint and its one button. */
export function PhoneVote({ stage, prompt, promptStyle, gameTitle }: { stage: Record<string, unknown>; prompt: string; promptStyle: SceneTextStyle | undefined; gameTitle: string }) {
  const timerRef = useRef<HTMLDivElement>(null);
  const durationMs = typeof stage['durationMs'] === 'number' ? stage['durationMs'] : null;
  // The few fields the room's head reads, as a vote that has just opened.
  const roomStage = { id: `preview-${String(stage['key'])}`, kind: 'vote', prompt, input: null, status: 'ACTIVE', timerMs: durationMs, deadlineAt: null, pausedRemainingMs: null,
    eligibleCount: 0, submittedCount: 0, revealed: false, media: null } as unknown as RoomStage;
  return <>
    <QuestionHead stage={roomStage} title={gameTitle} remaining={durationMs} timerRef={timerRef} />
    <div className="room-grid"><div className="room-main"><section className="stage-card kind-vote">
      <SceneComposition media={null}>
        <div className="stage-heading-row"><h2 {...(promptStyle ? sceneTextProps(promptStyle) : {})} data-fit-text="wrap"><SceneTextContent text={prompt} format={promptStyle} /></h2></div>
      </SceneComposition>
      <div className="answers-slot" inert><div className="ballot-slot">
        <Ballot sessionId="preview" ballot={sampleBallot(true)} mode={voteMode(stage)} limit={voteLimit(stage)} saved={[]} canVote disabled={false} onVote={() => {}} />
      </div></div>
    </section></div></div>
    <nav className="phone-dock-bar slim" aria-hidden="true">
      <span className="dock-item dock-menu"><span className="dock-icon"><Icon name="menu" size={20} /></span><small>{translate('room-extras', 'menu')}</small></span>
    </nav>
  </>;
}
