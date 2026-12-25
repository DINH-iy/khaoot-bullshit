import { MINIGAMES, minigamePlacePoints, minigameScoring, parseMinigameSettings, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { MinigamePhoneIntro } from '../../minigames/shared/frame/phone-frame.js';
import { ExplainScreen } from '../../how-it-works/explain-screen.js';
import { HowPhoneName, HowPhoneTime } from '../../how-it-works/how-phone.js';
import { howShown } from '../../how-it-works/shown.js';
import { PhoneLine } from '../../room-extras/phone-line.js';
import { gameName } from '../../presentation/game-names.js';
import { sampleRoom } from '../look/sample-room.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;

/**
 * A minigame scene as the room shows it at its Ready moment, with the fields the game kit reads (the server's view,
 * game/views.ts): the game and its settings, the points by place, closeness scoring, the author's own how to play.
 */
function readyStage(stage: Record<string, unknown>, game: MinigameKey): RoomStage {
  const scoring = minigameScoring(game, stage['scoring']);
  const explain = stage['explain'] as { text?: string } | undefined;
  return {
    id: `preview-${String(stage['key'])}`, kind: 'minigame', prompt: String(stage['prompt'] ?? ''), input: null, status: 'ACTIVE', revealed: false, reveal: null,
    timerMs: typeof stage['durationMs'] === 'number' ? stage['durationMs'] : null, deadlineAt: null, pausedRemainingMs: null, submittedCount: 0, eligibleCount: 0,
    explain: { auto: true, readyIds: [], text: explain?.text ?? null },
    minigame: { game, settings: parseMinigameSettings(game, stage['settings']) ?? {}, startsAt: null, goAt: null,
      ...(stage['tiebreak'] === 'faster' ? { tiebreak: 'faster' as const } : {}),
      ...(!scoring && MINIGAMES[game].better !== 'none' && game !== 'relay-drawing' ? { placesMilli: minigamePlacePoints(stage) } : {}),
      ...(scoring ? { scoring } : {}) },
  } as unknown as RoomStage;
}

/** Whether the room shows the game kit's Ready moment for this scene: not when the author wrote an intro of their own (the explanation panel). */
export const showsMinigameReady = (stage: Record<string, unknown>) => !stage['explain'];

/** The game's Ready moment in a made-up room, for one screen: always the poster and steps, so the shared screen is there. */
const readyRoom = (role: 'display' | 'player') => ({ ...sampleRoom({ title: '', prompt: '', options: [], role, moment: 'question' }), displayConnected: true }) as RoomSnapshot;

/** The shared screen at a minigame's Ready moment: How it works (page 58), its poster once and then the steps, with sample players. */
export function MinigameReadyScreen({ stage, game }: { stage: Record<string, unknown>; game: MinigameKey }) {
  return <div className="canvas-minigame-ready" inert><ExplainScreen state={readyRoom('display')} stage={readyStage(stage, game)} remaining={null} offset={0} /></div>;
}

/** A phone at a minigame's Ready moment: the line, the three steps and Ready. */
export function PhoneMinigameReady({ stage, game }: { stage: Record<string, unknown>; game: MinigameKey }) {
  const state = readyRoom('player'); const shown = readyStage(stage, game);
  return <>
    <PhoneLine name={<HowPhoneName name={howShown(state, shown)?.name ?? gameName(game)} />} time={<HowPhoneTime stage={shown} />} preview />
    <div className="room-grid" inert><div className="room-main"><section className="stage-card kind-minigame">
      <MinigamePhoneIntro state={state} stage={shown} remaining={null} disabled={false} onReady={() => {}} />
    </section></div></div>
  </>;
}
