import { useRef, type CSSProperties, type ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { translate } from '../i18n/texts.js';
import { useMinigameCovers } from '../presentation/minigame-covers.js';
import type { HowItWorks, HowKey } from '../minigames/shared/frame/how-steps.js';
import { HowFoot, howTime } from './foot.js';
import { HowPicture } from './picture.js';
import { howTint, howElapsed, howSeconds } from './shown.js';
import { useFit } from './fit.js';
import { useHowTimeline, useReducedMotion } from './timeline.js';
import './how-it-works.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** Where a poster's picture goes: beside the words, or filling the right side and fading to them (maps, streets, borders). */
const WIDE: Partial<Record<HowKey, 'world' | 'map'>> = { 'where-in-the-world': 'world', 'where-in-the-world.street': 'map', 'where-in-the-world.compass': 'map', 'where-in-the-world.neighbours': 'map',
  'where-in-the-world.paint': 'map', 'where-in-the-world.border': 'map', territory: 'map' };
/** Names the boards set smaller than 128 px (1440 wide), and the one name of three lines. */
const NAME_SIZE: Partial<Record<HowKey, number>> = { undercover: 112, 'where-in-the-world': 116, 'where-in-the-world.neighbours': 116, 'where-in-the-world.count': 116, rps: 116, tictactoe: 100 };

/**
 * How it works on the shared screen (page 58): a poster with the name, one line and one moving picture for three seconds,
 * then the three steps, which stay until play starts. The style decides the look: its background shows through, with its
 * letters, corners and tiles; the game has one of its answer colours. The background, the faces, the time and the line at the bottom are one layer that never moves.
 */
export function HowScreen({ state, stage, how, remaining, offset, longText, points }: { state: RoomSnapshot; stage: Stage; how: HowItWorks; remaining: number | null; offset: number;
  /** The whole explanation, for screen readers; the host reads it out loud. */ longText: string;
  /** The points at stake, when the maker switched them on. */ points?: ReactNode }) {
  const paused = state.view.status === 'PAUSED'; const reduced = useReducedMotion(); const root = useRef<HTMLDivElement>(null);
  const elapsed = useRef<number>(undefined); elapsed.current ??= howElapsed(stage, remaining, Date.now() + offset);
  const { phase, late } = useHowTimeline(elapsed.current, stage.explain?.auto ? stage.explain.readyMs : undefined, paused);
  const cover = useMinigameCovers()[how.key.split('.')[0] as keyof ReturnType<typeof useMinigameCovers>];
  const seconds = howSeconds(stage); const wide = cover ? undefined : WIDE[how.key];
  // Without movement the poster changes to the steps at once.
  const on = reduced && phase === 'change' ? 'steps' : phase; const steps = on !== 'poster';
  useFit(root, `${how.name}|${how.line}|${how.steps.map(step => step.text).join('|')}|${on}`);
  return <div ref={root} className={`how-screen is-${on}${late || reduced ? '' : ' is-moving'}${paused ? ' is-paused' : ''}`} style={howTint(how)}>
    {on !== 'steps' && <div className="how-poster">
      {cover ? <img className="how-poster-cover" src={`/api/media/${cover.mediaId}`} alt="" style={{ objectPosition: `${cover.x}% ${cover.y}%` }} />
        : <div className={`how-poster-picture ht${wide ? ` is-${wide}` : ''}`}><HowPicture of={how.key} picture={how.poster} /></div>}
      <div className={`how-poster-words${wide === 'world' ? ' is-wide' : ''}`}>
        <p className="how-poster-name" data-fit="name" data-fit-lines={how.key === 'rps' ? 3 : 2} style={{ '--name': NAME_SIZE[how.key] ?? 128 } as CSSProperties}>{how.name}</p>
        <p className="how-poster-line" data-fit="line">{how.line}</p>
      </div>
    </div>}
    {/* The steps wait behind the poster, still and unseen, so their pictures are there the moment they come up. */}
    <div className={`how-steps-layer${steps ? '' : ' is-waiting'}`}>
      <p className="how-name" data-fit="small-name">{how.name}</p>
      <ol className="how-steps" style={{ '--count': how.steps.length } as CSSProperties}>{how.steps.map((step, index) => <li key={step.picture} className="how-step">
        <span className="how-step-picture ht"><HowPicture of={how.key} picture={step.picture} /></span>
        <span className="how-step-caption"><span className="how-step-number" aria-hidden="true">{index + 1}</span><b data-fit="steps">{step.text}</b></span></li>)}</ol>
    </div>
    <p className="visually-hidden">{longText}</p>
    <HowFoot state={state} stage={stage} remaining={remaining} right={<span className="how-right">
      {points}
      {seconds !== null && <span className="how-time"><Icon name="timer" size={44} /><span className="visually-hidden">{translate('minigame-kit', 'seconds', { count: seconds })}</span><span aria-hidden="true">{howTime(seconds)}</span></span>}</span>} />
  </div>;
}
