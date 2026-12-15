import { defaultLook, pointsAtStake, sceneMediaUrl, type AnswerOption, type RoomSnapshot } from '@party/contracts';
import { ExplainPanel } from '../../room/explain-panel.js';
import { RevealTiles } from '../../room/reveal-stage.js';
import { questionLabel } from '../../room/question-stage.js';
import { Avatar } from '../../players/avatar.js';
import { translate } from '../../i18n/texts.js';
import { useText } from '../../presentation/look.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
type Explain = { text?: string; points?: boolean; picture?: { id: string; kind: 'image' }; screenOnly?: boolean };

/** Three made-up players, as the editor's other samples (scores-preview.tsx); the first is ready, the first two right. */
const SAMPLE = (['playerOne', 'playerTwo', 'playerThree'] as const).map((name, index) => {
  const id = `5c0a1e00-0000-4000-8000-00000000000${index + 1}`;
  return { id, displayName: translate('editor-fields', name), look: defaultLook(id), connected: true };
});
const sampleState = { role: 'display', players: SAMPLE, selfPlayerId: null, displayConnected: true, screenConnected: true } as unknown as RoomSnapshot;
const partOf = (part: { index: number; count: number } | undefined) => part ? { part } : {};

/**
 * The intro screen on the canvas (owner, 15 Dec 2026: “the explanation itself, not the question”): the room's own intro
 * board (room/explain-panel.tsx, board STv_explain) with the scene's text, points and picture, and sample players ready.
 */
export function IntroScreenPreview({ stage, gameTitle, part }: { stage: Record<string, unknown>; gameTitle: string; part?: { index: number; count: number } | undefined }) {
  const t = useText();
  const explain = (stage['explain'] ?? {}) as Explain;
  const points = explain.points ? pointsAtStake(stage) : null;
  const ready = [SAMPLE[0]!.id];
  const roomStage = { id: 'preview-intro', kind: stage['kind'], prompt: String(stage['prompt'] ?? ''), input: stage['input'] ?? null, media: null,
    timerMs: typeof stage['durationMs'] === 'number' ? stage['durationMs'] : null, ...partOf(part),
    explain: { text: explain.text ?? null, readyIds: ready, ...(points ? { points } : {}), ...(explain.screenOnly ? { screenOnly: true } : {}),
      ...(explain.picture ? { picture: { ...explain.picture, url: sceneMediaUrl(explain.picture.id) } } : {}) } } as unknown as RoomStage;
  return <>
    <div className="canvas-question-head q-screen-head q-team-head" aria-hidden="true"><p className="q-screen-chip">{questionLabel(roomStage, gameTitle)}</p>
      {!explain.screenOnly && <div className="q-screen-answered"><span className="q-screen-faces">{SAMPLE.filter(player => ready.includes(player.id)).map(player => <Avatar key={player.id} look={player.look} size={34} />)}</span>
        <p className="progress-line">{t('explain.ready', { count: ready.length, total: SAMPLE.length })}</p></div>}</div>
    <div className="canvas-moment" aria-hidden="true" inert><h2 className="canvas-moment-heading">{t('explain.title')}</h2>
      <div className="canvas-moment-body"><ExplainPanel state={sampleState} stage={roomStage} disabled send={() => {}} board /></div></div>
  </>;
}

/** Whether the canvas can draw this scene's results as the room does (a round with answers to choose from). */
export const hasResultsPreview = (stage: Record<string, unknown>) => (stage['input'] as { kind?: string } | undefined)?.kind === 'choice';

/**
 * The results screen on the canvas: the room's revealed answers (room/reveal-stage.tsx, board RTv_reveal) with sample
 * counts, the right answer ticked, and who got it right.
 */
export function ResultsScreenPreview({ stage, prompt, options, gameTitle, part }: { stage: Record<string, unknown>; prompt: string; options: AnswerOption[]; gameTitle: string; part?: { index: number; count: number } | undefined }) {
  const scoring = stage['scoring'] as { kind?: string; correctChoiceKey?: string } | undefined;
  const right = scoring?.kind === 'correct-choice' ? scoring.correctChoiceKey ?? null : null;
  const first = options[0]?.key; const other = options.find(option => option.key !== right)?.key;
  // Three answers: two on the right one (or the first), one on another.
  const counts = options.map(option => ({ choiceKey: option.key, count: option.key === (right ?? first) ? 2 : option.key === other && other !== (right ?? first) ? 1 : 0 }));
  const roomStage = { id: 'preview-results', kind: stage['kind'], prompt: String(stage['prompt'] ?? ''), input: { kind: 'choice', options }, media: null,
    eligibleCount: SAMPLE.length, submittedCount: SAMPLE.length, revealed: true, ...partOf(part) } as unknown as RoomStage;
  return <>
    <div className="canvas-question-head q-screen-head" aria-hidden="true"><p className="q-screen-chip">{questionLabel(roomStage, gameTitle)}</p></div>
    <div className="canvas-moment" data-results="" aria-hidden="true" inert><h2 className="canvas-moment-heading">{prompt}</h2>
      <RevealTiles state={sampleState} stage={roomStage} answer={{ kind: 'choice', correctChoiceKey: right, counts, ...(right ? { correctIds: [SAMPLE[0]!.id, SAMPLE[1]!.id] } : {}) }} /></div>
  </>;
}
