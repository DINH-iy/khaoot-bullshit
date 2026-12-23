import { defaultLook, isMinigameKey, MINIGAMES, pointsAtStake, sceneMediaUrl, type AnswerOption, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { useContext } from 'react';
import { ExplainPanel } from '../../room/explain-panel.js';
import { StepTextEdit } from '../../room/scene-step.js';
import { RevealTiles } from '../../room/reveal-stage.js';
import { StageResults } from '../../room/results.js';
import { ShowcaseCards, ShowcaseWall } from '../../room/showcase/screen.js';
import { showName, type ShowEntry } from '../../room/showcase/entries.js';
import { MinigameScreenHead } from '../../minigames/shared/frame/screen-frame.js';
import { Icon } from '../../presentation/icons.js';
import { questionLabel } from '../../room/question-stage.js';
import { Avatar } from '../../players/avatar.js';
import { translate } from '../../i18n/texts.js';
import { useText } from '../../presentation/look.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
type Explain = { heading?: string; text?: string; points?: boolean; picture?: { id: string; kind: 'image' }; screenOnly?: boolean };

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
  const t = useText(); const editText = useContext(StepTextEdit);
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
    {/* The heading is the author's own when they gave one (typed here on the canvas while How it works is chosen). */}
    <div className="canvas-moment"><h2 className="canvas-moment-heading" aria-hidden={editText ? undefined : true}>{editText ? editText('heading', explain.heading ?? t('explain.title')) : explain.heading ?? t('explain.title')}</h2>
      <div className="canvas-moment-body" aria-hidden="true" inert><ExplainPanel state={sampleState} stage={roomStage} disabled send={() => {}} board /></div></div>
  </>;
}

/** Whether the canvas can draw this scene's results as the room does: a round with answers to choose from, a round of drawings or uploads, or a minigame. */
export const hasResultsPreview = (stage: Record<string, unknown>) => ['choice', 'drawing', 'media'].includes(String((stage['input'] as { kind?: string } | undefined)?.kind))
  || (stage['kind'] === 'minigame' && typeof stage['game'] === 'string' && isMinigameKey(stage['game'])) || hasPointsPreview(stage);

/**
 * Every other scene people play has its Reveal on the canvas too (owner, 16 Dec 2026: “everything has the reveal”): a
 * challenge, ordering, writing, guess the number, a vote and a duel, drawn as the room shows them (PointsResultsPreview).
 */
export const hasPointsPreview = (stage: Record<string, unknown>) => ['challenge', 'vote', 'duel'].includes(String(stage['kind']))
  || ['order', 'text', 'number'].includes(String((stage['input'] as { kind?: string } | undefined)?.kind));

/**
 * The Reveal of those scenes on the canvas: the room's own results (room/results.tsx, the reveal's points layout) with the
 * three sample players: the categories or places, the right order, the answers with their votes, the right number, and
 * the points each got.
 */
export function PointsResultsPreview({ stage, prompt, gameTitle, part }: { stage: Record<string, unknown>; prompt: string; gameTitle: string; part?: { index: number; count: number } | undefined }) {
  const input = (stage['input'] ?? null) as { kind?: string; items?: { key: string; label: string }[] } | null;
  const scoring = (stage['scoring'] ?? {}) as { answer?: number };
  const ids = SAMPLE.map(player => player.id);
  const awards = [{ playerId: ids[0]!, amountMilli: '3000' }, { playerId: ids[1]!, amountMilli: '2000' }];
  const criteria = (stage['criteria'] as { key: string; name: string; awardMilli: string }[] | undefined)?.map((criterion, index) => ({ ...criterion, playerIds: [ids[index % 2]!], teamIds: [] }));
  const texts = [translate('editor-fields', 'sampleAnswerOne'), translate('editor-fields', 'sampleAnswerTwo')];
  const answer = input?.kind === 'order' ? { kind: 'order', correctOrder: (input.items ?? []).map(item => item.key) }
    : input?.kind === 'number' && typeof scoring.answer === 'number' ? { kind: 'number', answer: scoring.answer, closest: ids.slice(0, 2).map(playerId => ({ playerId, teamId: null, value: scoring.answer! })) }
    : stage['kind'] === 'vote' ? { kind: 'vote', entries: texts.map((_, index) => ({ submissionId: `5c0a1e00-0000-4000-8000-0000000001${index}0`, playerId: ids[index]!, teamId: null, votes: 2 - index })) }
    : null;
  const roomStage = { id: 'preview-points', kind: stage['kind'], prompt: String(stage['prompt'] ?? ''), input, media: null, revealed: true, status: 'CLOSED',
    eligibleCount: SAMPLE.length, submittedCount: SAMPLE.length, ...partOf(part),
    ...(stage['kind'] === 'challenge' ? { challenge: { maxAwardMilli: String(stage['maxAwardMilli'] ?? '0'), placesMilli: null, judgedPlayerIds: [], judgedTeamIds: [], ...(criteria ? { criteria } : {}) } } : {}),
    ...(answer?.kind === 'vote' ? { ballot: texts.map((text, index) => ({ submissionId: `5c0a1e00-0000-4000-8000-0000000001${index}0`, own: false, content: { kind: 'text', text } })) } : {}),
    reveal: { answer, awards, teamAwards: [] } } as unknown as RoomStage;
  const board = answer?.kind === 'number';
  return <>
    <div className="canvas-question-head q-screen-head" aria-hidden="true"><p className="q-screen-chip">{questionLabel(roomStage, gameTitle)}</p></div>
    <div className={`canvas-moment${board ? '' : ' ch-moment'}`} data-results="" data-sample=""><h2 className="canvas-moment-heading">{prompt}</h2>
      <div className="canvas-moment-body"><StageResults state={sampleState} stage={roomStage} board={board} /></div></div>
  </>;
}

/** Games whose result is a time in milliseconds, lowest first: sample times look like times. */
const TIMED = new Set<MinigameKey>(['reaction', 'stop-clock', 'speed-run']);

/**
 * A minigame's Reveal on the canvas (owner, 16 Dec 2026: Drive the bus and every other minigame have one in the room): the
 * room's own result (a podium, or the places with their results) with the three sample players first, second and third.
 * What only a played game has (the bus rows, the coin, the word, the chart) is left out.
 */
export function MinigameResultsPreview({ stage, game, part }: { stage: Record<string, unknown>; game: MinigameKey; part?: { index: number; count: number } | undefined }) {
  const values = TIMED.has(game) ? [231, 287, 344] : [24, 19, 12];
  const settings = (stage['settings'] ?? MINIGAMES[game].defaults) as Record<string, unknown>;
  const answer = { kind: 'minigame', game, doorsMilli: null, entries: SAMPLE.map((player, index) => ({ playerId: player.id, teamId: null, value: values[index]!, place: index + 1 })) };
  const roomStage = { id: 'preview-minigame-results', kind: 'minigame', prompt: String(stage['prompt'] ?? ''), status: 'CLOSED', revealed: true, media: null,
    eligibleCount: SAMPLE.length, submittedCount: SAMPLE.length, minigame: { game, settings }, ...partOf(part),
    reveal: { answer, teamAwards: [], awards: SAMPLE.map((player, index) => ({ playerId: player.id, amountMilli: String([1000, 600, 300][index]! * 1000) })) } } as unknown as RoomStage;
  return <div className="canvas-minigame-results" aria-hidden="true" inert>
    <MinigameScreenHead state={sampleState} stage={roomStage} moment="result" remaining={null} />
    <div className="results-slot"><StageResults state={sampleState} stage={roomStage} board /></div>
  </div>;
}
/** A round of drawings or uploads: its reveal is a gallery, or one card at a time (`resultCards`). */
export const hasResultCards = (stage: Record<string, unknown>) => stage['kind'] === 'collect' && ['drawing', 'media'].includes(String((stage['input'] as { kind?: string } | undefined)?.kind));

/** A made-up drawing per sample player (a sun, a house, a cat): lines in the look's text colour, never a real picture. */
const DOODLES = [
  'M50 30a14 14 0 1 0 0.1 0M50 8v10M50 66v10M22 44h-10M88 44h-10M30 24l-7-7M70 24l7-7M30 64l-7 7M70 64l7 7',
  'M20 76V44l30-24 30 24v32ZM42 76V56h16v20M27 50h9v9h-9Z',
  'M28 70c0-16 10-28 22-28s22 12 22 28ZM34 46l-4-18 14 10M66 46l4-18-14 10M42 54h2M56 54h2M46 62q4 4 8 0',
];

/**
 * The reveal of a round of drawings or uploads on the canvas (boards RTv_cards and the room's gallery): every answer at
 * once, or the first of the cards shown one at a time, with three sample players.
 */
export function CardsScreenPreview({ stage, gameTitle, part }: { stage: Record<string, unknown>; gameTitle: string; part?: { index: number; count: number } | undefined }) {
  const drawing = (stage['input'] as { kind?: string } | undefined)?.kind === 'drawing';
  const roomStage = { id: 'preview-cards', kind: stage['kind'], prompt: String(stage['prompt'] ?? ''), input: { kind: drawing ? 'drawing' : 'media' }, media: null,
    eligibleCount: SAMPLE.length, submittedCount: SAMPLE.length, revealed: true, ...partOf(part),
    ...(stage['resultCards'] !== undefined ? { resultCards: { mode: stage['resultCards'], index: 0, revealedAt: new Date(0).toISOString() } } : {}) } as unknown as RoomStage;
  const title = showName(roomStage, gameTitle);
  const content = (index: number) => drawing
    ? <svg className="canvas-sample-doodle" viewBox="0 0 100 90" aria-hidden="true"><path d={DOODLES[index % DOODLES.length]} /></svg>
    : <span className="canvas-sample-upload" aria-hidden="true"><Icon name={index === 1 ? 'clapperboard' : 'image'} size={48} /></span>;
  const gained = ['+3', '+2', '+1'];
  const entries: ShowEntry[] = SAMPLE.map((player, index) => ({ key: player.id, kind: drawing ? 'drawing' : index === 1 ? 'video' : 'image', assetId: null, text: null, playerId: player.id, teamId: null,
    name: player.displayName, unnamed: false, own: false, caption: null, durationMs: drawing || index !== 1 ? null : 12_000, gained: gained[index]!, votes: null, score: 3 - index, place: index + 1, sample: content(index) }));
  return <div className="canvas-moment canvas-cards" data-results="" data-sample="">
    {stage['resultCards'] !== undefined
      ? <ShowcaseCards state={sampleState} stage={roomStage} offset={0} title={title} entries={entries} />
      : <ShowcaseWall state={sampleState} entries={entries} chip={translate('showcase', 'resultsChip', { title })} kicker={translate('showcase', 'allAtOnce', { title })} />}
  </div>;
}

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
    <div className="canvas-moment" data-results="" data-sample=""><h2 className="canvas-moment-heading">{prompt}</h2>
      <RevealTiles state={sampleState} stage={roomStage} answer={{ kind: 'choice', correctChoiceKey: right, counts, ...(right ? { correctIds: [SAMPLE[0]!.id, SAMPLE[1]!.id] } : {}) }} /></div>
  </>;
}
