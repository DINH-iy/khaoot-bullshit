import { MINIGAMES, minigamePlacePoints, minigameScoring, parseMinigameSettings, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { MinigameScreenHead, MinigameScreenIntro } from '../../minigames/shared/frame/screen-frame.js';
import { MinigamePhoneHead, MinigamePhoneIntro } from '../../minigames/shared/frame/phone-frame.js';
import { translate } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { sampleRoom } from '../look/sample-room.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;

/** The room's Ready moment lasts this long before play starts by itself (the hint under the ready bar). */
const READY_MS = 15_000;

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
    explain: { auto: true, readyIds: [], ...(explain?.text ? { text: explain.text } : {}) },
    minigame: { game, settings: parseMinigameSettings(game, stage['settings']) ?? {}, startsAt: null, goAt: null,
      ...(stage['tiebreak'] === 'faster' ? { tiebreak: 'faster' as const } : {}),
      ...(!scoring && MINIGAMES[game].better !== 'none' && game !== 'relay-drawing' ? { placesMilli: minigamePlacePoints(stage) } : {}),
      ...(scoring ? { scoring } : {}) },
  } as unknown as RoomStage;
}

/** Whether the room shows the game kit's Ready moment for this scene: not when the author wrote an intro of their own (the explanation panel). */
export const showsMinigameReady = (stage: Record<string, unknown>) => !stage['explain'];

/** The shared screen at a minigame's Ready moment (board MgTvIntro): the room's own head and how to play, with sample players. */
export function MinigameReadyScreen({ stage, game }: { stage: Record<string, unknown>; game: MinigameKey }) {
  const state = sampleRoom({ title: '', prompt: '', options: [], role: 'display', moment: 'question' });
  const shown = readyStage(stage, game);
  return <div className="canvas-minigame-ready" inert>
    <MinigameScreenHead state={state} stage={shown} moment="intro" remaining={READY_MS} />
    <MinigameScreenIntro state={state} stage={shown} remaining={READY_MS} />
  </div>;
}

/** A phone at a minigame's Ready moment (board MgPhoneIntro): the room's head, how to play and “I'm ready”. */
export function PhoneMinigameReady({ stage, game }: { stage: Record<string, unknown>; game: MinigameKey }) {
  const state = sampleRoom({ title: '', prompt: '', options: [], role: 'player', moment: 'question' });
  const shown = readyStage(stage, game);
  return <>
    <MinigamePhoneHead stage={shown} moment="intro" remaining={READY_MS} />
    <div className="room-grid" inert><div className="room-main"><section className="stage-card kind-minigame">
      <MinigamePhoneIntro state={state} stage={shown} remaining={READY_MS} disabled={false} onReady={() => {}} />
    </section></div></div>
    <nav className="phone-dock-bar slim" aria-hidden="true">
      <span className="dock-item dock-menu"><span className="dock-icon"><Icon name="menu" size={20} /></span><small>{translate('room-extras', 'menu')}</small></span>
    </nav>
  </>;
}
