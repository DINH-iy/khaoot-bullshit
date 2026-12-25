import { useRef } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import type { HowItWorks } from '../minigames/shared/frame/how-steps.js';
import { HowPicture } from './picture.js';
import { howTint, howSeconds } from './shown.js';
import { howTime } from './foot.js';
import { TimeFill } from '../room/time-fill.js';
import { useFit } from './fit.js';
import './how-it-works.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
/** The faces under Ready that fit on one line of a narrow phone. */
const FACES = 6;

/** The round's time at the top of the phone: the seconds of play, none for a game without a time. */
export function HowPhoneTime({ stage }: { stage: Stage }) {
  const k = useTexts('minigame-kit'); const seconds = howSeconds(stage); if (seconds === null) return null;
  return <span className="how-phone-time"><Icon name="timer" size={21} /><span className="visually-hidden">{k('seconds', { count: seconds })}</span><span aria-hidden="true">{howTime(seconds)}</span></span>;
}

/** The game's name at the top of the phone: smaller when it would not fit beside the buttons, never cut off. */
export function HowPhoneName({ name }: { name: string }) {
  const root = useRef<HTMLSpanElement>(null); useFit(root, name);
  return <span ref={root} className="how-phone-name"><span data-fit="name">{name}</span></span>;
}

/**
 * How it works on a phone (page 58): the three steps at once with their moving pictures, no poster, in the style's
 * own look; Ready works from the first moment. Nothing scrolls: with little room the cards get lower, the button stays.
 */
export function HowPhone({ state, stage, how, remaining, longText, disabled, onReady }: { state: RoomSnapshot; stage: Stage; how: HowItWorks; remaining: number | null; longText: string; disabled: boolean; onReady: () => void }) {
  const k = useTexts('minigame-kit'); const root = useRef<HTMLDivElement>(null); const explain = stage.explain!;
  const ready = new Set(explain.readyIds); const mine = Boolean(state.selfPlayerId && ready.has(state.selfPlayerId)); const total = stage.eligibleCount || state.players.length;
  const share = explain.auto && remaining !== null ? Math.max(0, Math.min(1, remaining / (explain.readyMs ?? 15_000))) : null;
  // Who is ready first, so they stay in sight in a big room.
  const faces = [...state.players.filter(player => ready.has(player.id)), ...state.players.filter(player => !ready.has(player.id))].slice(0, FACES);
  useFit(root, how.steps.map(step => step.text).join('|'));
  return <div ref={root} className={`how-phone-body${state.view.status === 'PAUSED' ? ' is-paused' : ''}`} style={howTint(how)}>
    <h2 className="visually-hidden">{how.name}</h2>
    <ol className="how-phone-steps">{how.steps.map(step => <li key={step.picture} className="how-phone-step"><span className="how-phone-picture ht"><HowPicture of={how.key} picture={step.picture} /></span><b data-fit="steps">{step.text}</b></li>)}</ol>
    <p className="visually-hidden">{longText}</p>
    <button type="button" className={`how-phone-ready${mine ? ' is-ready' : ''}`} disabled={disabled || mine} aria-pressed={mine} onClick={onReady}>
      {mine ? <span className="how-phone-tick"><Icon name="check" size={18} /></span> : <Icon name="check" size={24} />}{k(mine ? 'youAreReady' : 'ready')}</button>
    <span className="how-phone-faces" aria-hidden="true">{faces.map(player => <span key={player.id} className={ready.has(player.id) ? undefined : 'is-waiting'}><Avatar look={player.look} size={34} /></span>)}</span>
    <p className="visually-hidden" role="status">{k('readyLinePaused', { count: ready.size, total })}</p>
    {share !== null && <span className="how-line" aria-hidden="true"><TimeFill share={share} left={remaining ?? 0} running={stage.pausedRemainingMs == null} /></span>}
  </div>;
}
