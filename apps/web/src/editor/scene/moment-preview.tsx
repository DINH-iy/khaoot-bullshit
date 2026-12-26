import { defaultLook, isMinigameKey, parseMinigameSettings, pointsAtStake, sceneMediaUrl, type RoomSnapshot } from '@party/contracts';
import { useContext } from 'react';
import { ExplainScreen } from '../../how-it-works/explain-screen.js';
import { OwnScreen } from '../../how-it-works/own-screen.js';
import { howShown } from '../../how-it-works/shown.js';
import { StepTextEdit } from '../../room/scene-step.js';
import { ShowcaseCards } from '../../room/showcase/screen.js';
import { showName, type ShowEntry } from '../../room/showcase/entries.js';
import { Icon } from '../../presentation/icons.js';
import { translate } from '../../i18n/texts.js';
import { useText } from '../../presentation/look.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
type Explain = { heading?: string; text?: string; points?: boolean; picture?: { id: string; kind: 'image' }; screenOnly?: boolean };

/** Three made-up players, as the editor's other samples (scores-preview.tsx); the first is ready, the first two right. */
const SAMPLE = (['playerOne', 'playerTwo', 'playerThree'] as const).map((name, index) => {
  const id = `5c0a1e00-0000-4000-8000-00000000000${index + 1}`;
  return { id, displayName: translate('editor-fields', name), look: defaultLook(id), connected: true };
});
const sampleState = { role: 'display', players: SAMPLE, selfPlayerId: null, displayConnected: true, screenConnected: true, settings: {},
  view: { sessionId: 'preview', status: 'RUNNING', stage: null, standings: [], teamStandings: [], presentation: { texts: {} } } } as unknown as RoomSnapshot;
const partOf = (part: { index: number; count: number } | undefined) => part ? { part } : {};

/**
 * How it works on the canvas (owner, 15 Dec 2026: “the explanation itself, not the question”): the room's own screen
 * (how-it-works/, page 58) with the scene's text, points and picture, and sample players ready; a game without words of
 * the author's own shows its poster and steps.
 */
export function IntroScreenPreview({ stage, part }: { stage: Record<string, unknown>; part?: { index: number; count: number } | undefined }) {
  const t = useText(); const editText = useContext(StepTextEdit);
  const explain = (stage['explain'] ?? {}) as Explain;
  const points = explain.points ? pointsAtStake(stage) : null;
  const ready = [SAMPLE[0]!.id];
  const roomStage = { id: 'preview-intro', kind: stage['kind'], prompt: String(stage['prompt'] ?? ''), input: stage['input'] ?? null, media: null,
    timerMs: typeof stage['durationMs'] === 'number' ? stage['durationMs'] : null, ...partOf(part),
    ...(typeof stage['game'] === 'string' && isMinigameKey(stage['game']) ? { minigame: { game: stage['game'], settings: parseMinigameSettings(stage['game'], stage['settings']) ?? {} } } : {}),
    explain: { text: explain.text ?? null, readyIds: ready, ...(explain.heading ? { heading: explain.heading } : {}), ...(points ? { points } : {}), ...(explain.screenOnly ? { screenOnly: true } : {}),
      ...(explain.picture ? { picture: { ...explain.picture, url: sceneMediaUrl(explain.picture.id) } } : {}) } } as unknown as RoomStage;
  if (howShown(sampleState, roomStage)) return <div className="canvas-minigame-ready" inert><ExplainScreen state={sampleState} stage={roomStage} remaining={null} offset={0} /></div>;
  // The heading is the author's own when they gave one (typed here on the canvas while How it works is chosen).
  const heading = explain.heading ?? t('explain.title');
  return <OwnScreen state={sampleState} stage={roomStage} remaining={null} heading={editText ? editText('heading', heading) : heading} text={explain.text ?? ''} />;
}

/** Whether the canvas can draw this scene's results as the room does: a round with answers to choose from, a round of drawings or uploads, or a minigame. */
export const hasResultsPreview = (stage: Record<string, unknown>) => ['choice', 'drawing', 'media'].includes(String((stage['input'] as { kind?: string } | undefined)?.kind))
  || (stage['kind'] === 'minigame' && typeof stage['game'] === 'string' && isMinigameKey(stage['game'])) || hasPointsPreview(stage);

/**
 * Every other scene people play has its Reveal on the canvas too (owner, 16 Dec 2026: “everything has the reveal”): a
 * challenge, ordering, writing, guess the number, a vote and a duel, drawn as the room shows them (result-preview.tsx).
 */
export const hasPointsPreview = (stage: Record<string, unknown>) => ['challenge', 'vote', 'duel'].includes(String(stage['kind']))
  || ['order', 'text', 'number'].includes(String((stage['input'] as { kind?: string } | undefined)?.kind));

/** A round of drawings or uploads: its reveal is a gallery, or one card at a time (`resultCards`). */
export const hasResultCards = (stage: Record<string, unknown>) => stage['kind'] === 'collect' && ['drawing', 'media'].includes(String((stage['input'] as { kind?: string } | undefined)?.kind));

/** A made-up drawing per sample player (a sun, a house, a cat): lines in the look's text colour, never a real picture. */
const DOODLES = [
  'M50 30a14 14 0 1 0 0.1 0M50 8v10M50 66v10M22 44h-10M88 44h-10M30 24l-7-7M70 24l7-7M30 64l-7 7M70 64l7 7',
  'M20 76V44l30-24 30 24v32ZM42 76V56h16v20M27 50h9v9h-9Z',
  'M28 70c0-16 10-28 22-28s22 12 22 28ZM34 46l-4-18 14 10M66 46l4-18-14 10M42 54h2M56 54h2M46 62q4 4 8 0',
];

/** A made-up drawing or upload of an example player. */
export const samplePicture = (drawing: boolean) => (index: number) => drawing
  ? <svg className="canvas-sample-doodle" viewBox="0 0 100 90" aria-hidden="true"><path d={DOODLES[index % DOODLES.length]} /></svg>
  : <span className="canvas-sample-upload" aria-hidden="true"><Icon name={index === 1 ? 'clapperboard' : 'image'} size={48} /></span>;

/** Drawings or uploads shown one card at a time (board RTv_cards): the first card. All together they are the round's result (result-preview.tsx). */
export function CardsScreenPreview({ stage, gameTitle, part }: { stage: Record<string, unknown>; gameTitle: string; part?: { index: number; count: number } | undefined }) {
  const drawing = (stage['input'] as { kind?: string } | undefined)?.kind === 'drawing';
  const roomStage = { id: 'preview-cards', kind: stage['kind'], prompt: String(stage['prompt'] ?? ''), input: { kind: drawing ? 'drawing' : 'media' }, media: null,
    eligibleCount: SAMPLE.length, submittedCount: SAMPLE.length, revealed: true, ...partOf(part),
    // It stands on the first card, also when the room moves on by a timer.
    resultCards: { mode: 'manual', index: 0, revealedAt: new Date(0).toISOString() } } as unknown as RoomStage;
  const title = showName(roomStage, gameTitle);
  const content = samplePicture(drawing);
  const gained = ['+3', '+2', '+1'];
  const entries: ShowEntry[] = SAMPLE.map((player, index) => ({ key: player.id, kind: drawing ? 'drawing' : index === 1 ? 'video' : 'image', assetId: null, text: null, playerId: player.id, teamId: null,
    name: player.displayName, unnamed: false, own: false, caption: null, durationMs: drawing || index !== 1 ? null : 12_000, gained: gained[index]!, votes: null, score: 3 - index, place: index + 1, sample: content(index) }));
  return <div className="canvas-moment canvas-cards" data-results="" data-sample="">
    <ShowcaseCards state={sampleState} stage={roomStage} offset={0} title={title} entries={entries} />
  </div>;
}
