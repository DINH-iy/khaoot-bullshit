import { isMapGameName, type MinigameKey, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { People, Pic, type Waiting } from '../before-results/parts.js';
import { useFit } from '../how-it-works/fit.js';
import type { MinigameLive } from '../minigames/shared/minigame-stage.js';
import { roundQuestion } from '../minigames/bus/cards.js';
import { howItWorks } from '../minigames/shared/frame/how-steps.js';
import { translate } from '../i18n/texts.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import { gameName } from '../presentation/game-names.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { useLook, useText } from '../presentation/look.js';
import { at, u } from '../results/parts.js';
import type { Stage } from '../results/model.js';
import { captainRound, hidesChip, progressText, ScoreChips, withRound } from '../room/question-stage.js';
import { busStep, FEW, gamePlay, minigameVotes, type PlayProps } from './games.js';
import { PlayClock, PlayersTop, topEnd, topWidth } from './head.js';
import { isMapRound, MapLayer } from './map-layer.js';
import { useNumberStep } from '../minigames/where-in-the-world/number-moment.js';
import { mapIcon, mapQuestion, TogetherPlay } from './maps.js';
import { OneBus, turnedCards } from './one-bus.js';
import { Ask } from './parts.js';
import { PencilVote, voters } from './pencil-vote.js';
import { besideOf, roundKind, RoundPicture } from './rounds.js';
import { namesDone, playingPeople } from './status.js';
import { togetherShow } from './together.js';
import { playText as t } from './words.js';
import './while-playing.css';

// The shared screen while people play (canvas page 64): the game's name, everybody busy or done, the time, and one big thing.

interface Props { state: RoomSnapshot; stage: Stage; offset: number; remaining: number | null; timerRef?: RefObject<HTMLDivElement | null> | undefined;
  goAt?: string | null; taps?: PlayProps['taps']; /** The round's own live map, street or shape. */ live?: ReactNode; probes?: MinigameLive['probes']; /** What a team is still drawing (Pass the pencil). */ strokes?: MinigameLive['strokes']; /** The scene has its own place for the time or the points. */ captains?: boolean; /** The host's own buttons in this round, on the host's screen only. */ tools?: ReactNode }
interface Shown { icon: IconName; name: string; tint: number; words: string; clock: boolean; /** Small at the top. */ top: boolean; body: ReactNode; under?: ReactNode; many?: boolean; /** Who stands at the top, when it is not everybody in the round. */ people?: Waiting[] }

/** The time of games where knowing it is the game is not shown. */
const NO_CLOCK: readonly MinigameKey[] = ['reaction', 'stop-clock'];
const CENTRE = [64, 84, 1312, 101] as const;
const Title = ({ text, top, size }: { text: string; top: number; size: number }) => <h2 className="res-title" data-fit="title" style={{ top: u(top), '--size': size } as CSSProperties}>{text}</h2>;

function useShown({ state, stage, offset, goAt = null, taps = [], strokes }: Props, people: Waiting[]): Shown | null {
  const text = useText(); const { minigame } = stage; const number = useNumberStep(stage, offset);
  // A map scene that still has its game's name as the question has none of its own.
  const own = isMapRound(stage) && isMapGameName(stage.prompt) ? '' : stage.prompt.trim();
  if (minigame) {
    const game = minigame.game as MinigameKey; const { tint, name } = howItWorks(game, minigame.settings as Record<string, unknown>, false); const icon = GAME_COVERS[game].icon; const map = game === 'where-in-the-world'; const clock = !NO_CLOCK.includes(game);
    const title = map ? name : gameName(game); const asks = own && own.toLocaleLowerCase() !== title.toLocaleLowerCase() ? own : '';
    const base = { icon, tint, name: withRound(stage, asks || title) };
    const show = minigame.together && togetherShow({ state, stage, view: minigame.together, offset }); if (show) return { ...base, clock: show.clock, top: false, words: show.words, body: <>{show.title && <Title text={show.title} top={92} size={72} />}{show.body}</> };
    if (minigame.relay && people[0]?.entrant.team && minigameVotes(stage, offset)) { const words = (minigame.settings as { animation?: boolean }).animation ? translate('animation-relay', 'guess') : text('minigame.voteBest');
      return { ...base, clock, top: true, words, people: voters(stage, people), body: <><Title text={words} top={110} size={68} /><PencilVote state={state} stage={stage} people={people} strokes={strokes} /></> }; }
    if (game === 'bus' && (minigame.settings as Partial<MinigameSettings<'bus'>>).oneBus) { const now = minigame.steps?.sides.some(side => side.options) ? busStep(stage) : 4; const words = roundQuestion(now, turnedCards(stage), minigame.settings as MinigameSettings<'bus'>);
      return { ...base, clock, top: false, words, body: <><Title text={words} top={92} size={72} /><OneBus state={state} stage={stage} now={now} /></> }; }
    if (map || (game === 'draw-together' && minigame.together)) { const words = map ? mapQuestion(stage, state, number) : t('drawPart'); const line = map && words === own ? title : asks || title;
      return { icon: map ? mapIcon(stage) : icon, tint, clock, top: true, name: withRound(stage, line), words, body: <><Ask text={words} box={[64, map ? 100 : 104, 1312, 96]} size={60} />{!map && <TogetherPlay view={minigame.together!} people={people} />}</> }; }
    const play = gamePlay({ state, stage, people, offset, goAt, taps }, asks); if (!play) return null; const usesOwn = play.title === asks; const stand = play.people; const many = Boolean(stand && !people[0]?.entrant.team && people.length > FEW); const aside = game === 'red-or-black-roulette'; const size = many && !aside ? 70 : play.size ?? 84;
    const team = Boolean(people[0]?.entrant.team); const solo = people.length === 1 && !team; const box = solo && stand && !aside ? { ...stand, face: 150 } : stand;
    return { icon, tint, clock, top: false, many: many && !aside, name: withRound(stage, usesOwn ? title : asks || title), words: play.title ?? '',
      body: <>{play.title !== null && <h2 className="res-title" data-fit="title" style={{ top: u(CENTRE[1]), '--size': size } as CSSProperties}>{play.title}</h2>}<div className="play-middle">{play.middle}</div></>,
      under: box && people.length > 0 && <People people={people} {...(many && !aside ? { box: [64, 420, 1312, 340] as const, face: 76, gap: 32, name: 16 } : { box: box.box, face: box.face, gap: box.gap ?? 76, name: box.name ?? 26 })} /> };
  }
  const kind = roundKind(stage); const { questionNumber } = state; const question = stage.kind === 'collect' && stage.input?.kind === 'choice';
  const count = questionNumber && question && !hidesChip(stage, 'count') ? questionNumber.count ? t('questionOf', { number: questionNumber.number, count: questionNumber.count }) : t('questionN', { number: questionNumber.number }) : null;
  const alone = stage.kind === 'challenge';
  return { ...kind, name: count ?? (hidesChip(stage, 'label') ? '' : withRound(stage, kind.name)), words: stage.prompt, clock: true, top: !alone, body: <RoundPicture state={state} stage={stage} /> };
}

export function PlayScreen(props: Props) {
  const { state, stage, remaining, timerRef, captains, tools } = props; const root = useRef<HTMLElement>(null); const { theme } = useLook(); const text = useText();
  const known = playingPeople(state, stage); const round = namesDone(stage) ? known : known.map(({ entrant, out }) => ({ entrant, out })); const shown = useShown(props, round); const people = shown?.people ?? round; const paused = state.view.status === 'PAUSED';
  useFit(root, `${stage.id}|${shown?.words ?? ''}|${shown?.name ?? ''}|${people.length}|${theme.font ?? ''}`);
  if (!shown) return null;
  const clock = shown.clock && !stage.timerPlacement && stage.status === 'ACTIVE' && (remaining !== null || Boolean(stage.clockWaitMs)); const right = topEnd(shown.clock && Boolean(stage.timerMs || clock));
  // Who has bet is not said by name here: only how many, like Who wrote this?.
  const counted = !namesDone(stage) ? { done: stage.submittedCount, total: stage.eligibleCount } : null; const hidden = hidesChip(stage, 'teams') && Boolean(people[0]?.entrant.team); const top = shown.top && !hidden;
  const bettors = stage.duel?.duelistIds ? people.filter(who => !stage.duel!.duelistIds!.includes(who.entrant.key)) : people;
  const chip = stage.kind !== 'challenge' && stage.scoreChip && !stage.chipPlacement; const beside = besideOf(stage); const map = isMapRound(stage);
  return <section ref={root} className={`res be play is-${stage.kind}${paused ? ' is-paused' : ''}${shown.many ? ' is-many' : ''}${beside === 'none' ? '' : ` has-${beside}`}${map ? ' has-map' : ''}`} style={{ '--how-tint': `var(--a${shown.tint})` } as CSSProperties} aria-label={shown.words || shown.name}>
    {map && <MapLayer stage={stage} live={props.live} remaining={remaining} held={paused} players={state.players} probes={props.probes} />}
    <div className="res-board">
      {shown.name && <p className="res-name" style={{ maxWidth: u(right - (top ? topWidth(bettors, counted) : 0) - 64 - 24) }}><Icon name={shown.icon} size={28} /><span>{shown.name}</span></p>}
      <div className="play-all">
        {top && <PlayersTop people={bettors} right={right} counted={counted} />}
        {clock && <PlayClock stage={stage} remaining={remaining ?? stage.clockWaitMs ?? null} timerRef={timerRef} />}
        {shown.body}{shown.under && <div className="play-under">{shown.under}</div>}
        {(chip || captains || tools) && <div className="res-row-in play-foot" style={{ ...at(64, 750, 1312, 36), gap: u(18), justifyContent: 'center' }}>{chip && <ScoreChips chip={stage.scoreChip!} />}{captains && <p className="q-captains-hint"><Icon name="crown" size={16} />{text('answer.captainsOnly')}</p>}{tools}</div>}
      </div>
      {paused && <div className="res-column play-paused" style={at(420, 270, 600, 270)} role="status"><span className="be-prize" style={{ width: u(150), height: u(150), borderRadius: '50%' }}><Pic name="pause" size={80} /></span><b className="res-head" style={{ marginTop: u(22), fontSize: u(84) }}>{t('moment')}</b></div>}
    </div>
    <p className="visually-hidden" role="status">{captainRound(stage) || stage.kind === 'duel' ? progressText(stage, text) : stage.minigame || stage.kind === 'challenge' ? '' : translate('while-playing', 'countDone', { count: stage.submittedCount, total: stage.eligibleCount })}</p>
  </section>;
}
