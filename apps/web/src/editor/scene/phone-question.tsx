import { EyesOnScreen } from '../../room/stage-media.js';
import { useRef, type ReactNode } from 'react';
import { InputSchema, type RoomSnapshot } from '@party/contracts';
import { QuestionHead } from '../../room/question-stage.js';
import { AnswerInput, emptyDraft } from '../../room/answer-input.js';
import { translate } from '../../i18n/texts.js';
import { useLook } from '../../presentation/look.js';
import { SceneTextContent, sceneTextProps } from '../../presentation/scene-text.js';
import type { SceneTextStyle, PhoneMenuIcons, MediaLayout } from '@party/contracts';
import { SceneComposition } from '../../presentation/scene-composition.js';
import { Icon } from '../../presentation/icons.js';
import { PhoneMenuIcon } from '../../room-extras/phone-menu-icon.js';
import { DrawingAnswer } from '../../drawing/drawing-answer.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
/** The question rounds the phone preview draws with the room's own parts (head, card, answers), so it is the game itself. */
const SAME_AS_ROOM = new Set(['choice', 'text', 'order', 'number', 'media', 'drawing']);

/** The scene's input as the room gets it, when the phone preview can draw it the room's way. */
export function roomInput(stage: Record<string, unknown>) {
  if (stage['kind'] !== 'collect') return null;
  const input = InputSchema.safeParse(stage['input']);
  return input.success && SAME_AS_ROOM.has(input.data.kind) ? input.data : null;
}

/**
 * The phone in a question round, built from the room's own parts (board QPhone_*): the round's quiet head with its time
 * bar, the question, the answers and the one pinned action. The look classes come from the preview around it.
 */
export function PhoneQuestion({ stage, input, prompt, promptStyle, gameTitle, part, saveOnTap, showQuestion = true, media, layout, menuIcons, reactions = true, breakVotes = true, phoneShows, boxes }: {
  stage: Record<string, unknown>; input: NonNullable<ReturnType<typeof roomInput>>; prompt: string; promptStyle: SceneTextStyle | undefined; gameTitle: string;
  part: { index: number; count: number } | undefined; saveOnTap: boolean; showQuestion?: boolean; media?: ReactNode; layout?: MediaLayout | undefined; menuIcons?: PhoneMenuIcons | undefined; reactions?: boolean; breakVotes?: boolean;
  /** The scene's On phones, as the room follows it: `nothing` hides the question and says to look at the screen. */
  phoneShows?: 'title' | 'nothing' | undefined;
  /** The scene's text boxes, which the room shows on phones unless On phones limits them. */
  boxes?: ReactNode;
}) {
  const { text: t } = useLook(); const timerRef = useRef<HTMLDivElement>(null);
  const durationMs = typeof stage['durationMs'] === 'number' ? stage['durationMs'] : null;
  // The few fields the room's head reads, as a running round that has just started.
  const roomStage = { id: `preview-${String(stage['key'])}`, kind: 'collect', prompt, input, status: 'ACTIVE', timerMs: durationMs, deadlineAt: null, pausedRemainingMs: null,
    eligibleCount: 0, submittedCount: 0, revealed: false, media: stage['media'] ?? null, ...(part ? { part } : {}) } as unknown as RoomStage;
  const card = input.kind === 'text' ? { note: t('answer.legend'), tip: translate('question', 'changeTip') } : undefined;
  return <>
    <QuestionHead stage={roomStage} title={gameTitle} remaining={durationMs} timerRef={timerRef} />
    <div className="room-grid"><div className="room-main"><section className="stage-card kind-collect">
      {/* The question and the scene's picture laid out as the room lays them out. */}
      <SceneComposition layout={layout} media={media || null}>
        {/* A quiz or poll question stays on the shared screen unless the game shows it on phones too (as in the room). */}
        <div className="stage-heading-row"><h2 {...((showQuestion || input.kind !== 'choice') && phoneShows !== 'nothing' ? sceneTextProps(promptStyle) : { className: 'visually-hidden' })} data-fit-text="line"><SceneTextContent text={prompt} format={promptStyle} /></h2></div>
        {!phoneShows && boxes}
        {phoneShows === 'nothing' && <EyesOnScreen text={translate('room', 'eyesAnswer')} compact />}
      </SceneComposition>
      {/* A picture of the round: nothing in it can be pressed, drawn on or sent from the editor. */}
      <div className="answers-slot" inert>{input.kind === 'drawing'
        ? <DrawingAnswer sessionId="preview" stageRunId={roomStage.id} input={input} disabled={false} timeUp={false} pinned onSubmit={() => {}} />
        : <form className="answer-form" onSubmit={event => event.preventDefault()}>
          {input.kind === 'number' && <p className="q-number-hint">{translate('question', 'closestHint')}</p>}
          <AnswerInput sessionId="preview" input={input} draft={emptyDraft(input)} onChange={() => {}} legend={t('answer.legend')} card={card} />
          {!(saveOnTap && input.kind === 'choice') && <button type="button" className="primary" disabled>{t('answer.submit')}</button>}
        </form>}</div>
    </section></div></div>
    {/* The slim dock a phone has while it is needed (Menu, React, Break), standing still. */}
    <nav className="phone-dock-bar slim" aria-hidden="true">
      <span className="dock-item dock-menu"><span className="dock-icon"><Icon name="menu" size={20} /></span><small>{translate('room-extras', 'menu')}</small></span>
      {reactions && <span className="dock-item dock-react"><span className="dock-icon"><PhoneMenuIcon action="react" icons={menuIcons} /></span><small>{translate('room-extras', 'react')}</small></span>}
      {breakVotes && <span className="dock-item"><span className="dock-icon"><PhoneMenuIcon action="break" icons={menuIcons} /></span><small>{t('break.vote')} 0/3</small></span>}
    </nav>
  </>;
}
