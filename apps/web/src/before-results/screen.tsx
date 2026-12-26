import { isStepMinigame, MINIGAMES, type MinigameKey, type RoomSnapshot } from '@party/contracts';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useFit } from '../how-it-works/fit.js';
import { howItWorks, type HowKey } from '../minigames/shared/frame/how-steps.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import { gameName } from '../presentation/game-names.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { formatPoints } from '../room/results.js';
import { withRound } from '../room/question-stage.js';
import type { Stage } from '../results/model.js';
import { at, u, type TitleLook } from '../results/parts.js';
import { ROUNDS, seat, type RoundKind } from '../results/rounds/shared.js';
import { useWalkOut } from '../results/walk.js';
import { GAME_PICTURES } from './games.js';
import type { MinigameLive } from '../minigames/shared/minigame-stage.js';
import { MapLayer } from '../while-playing/map-layer.js';
import { mapIcon } from '../while-playing/maps.js';
import { MapPeople, TogetherPicture } from './maps.js';
import { elapsedOf, type Phase } from './moment.js';
import { People, Pic, type Waiting } from './parts.js';
import { AboutPicture, aboutWho, BallotPicture, ChallengePicture, DuelPicture, LikelyPicture, MadePicture, NumberPicture, OrderPicture, PollPicture, QuizPicture, WrotePicture, type RoundPictureProps } from './rounds.js';
import { beforeText as t, questionFor, stampWords, type Question } from './words.js';
import './before-results.css';

/** What each game asks; the map games per way of playing. */
export const GAME_QUESTIONS: Record<MinigameKey | Extract<HowKey, `where-in-the-world.${string}`>, Question> = {
  reaction: { all: 'quickest', one: 'quickestOne', teams: 'quickestTeams' }, 'clap-beat': { all: 'beat', one: 'beatOne', teams: 'beatTeams' }, 'tap-race': { all: 'tapped', one: 'tappedOne', teams: 'fastestTeams', two: 'fasterTeams' }, 'speed-run': { all: 'first', one: 'firstOne', teams: 'firstTeams' },
  'brick-rally': { all: 'bricks', one: 'bricksOne', teams: 'bricksTeams' }, 'stop-clock': { all: 'closest', one: 'closestOne', teams: 'closestTeams' }, 'lucky-doors': { all: 'door' }, 'perfect-circle': { all: 'roundest', one: 'roundestOne', teams: 'roundestTeams' }, 'cut-the-line': { all: 'cut', one: 'cutOne', teams: 'cutTeams' },
  'match-the-angle': { all: 'eye', one: 'eyeOne', teams: 'eyeTeams' }, 'count-the-dots': { all: 'dots' }, 'draw-the-graph': { all: 'graph', one: 'graphOne' }, 'heads-or-tails': { all: 'coin' }, 'red-or-black-roulette': { all: 'roulette' }, 'relay-drawing': { all: 'drew' }, bus: { all: 'bus', one: 'busOne' },
  majority: { all: 'majority', one: 'majorityOne' }, hangman: { all: 'word', one: 'wordOne' }, undercover: { all: 'undercover' }, 'draw-together': { all: 'together' }, 'where-in-the-world': { all: 'closest', one: 'closestOne', teams: 'closestTeams' },
  'where-in-the-world.street': { all: 'street' }, 'where-in-the-world.flag': { all: 'flag' }, 'where-in-the-world.shape': { all: 'shape' }, 'where-in-the-world.compass': { all: 'compass', one: 'compassOne' }, 'where-in-the-world.neighbours': { all: 'neighbours', one: 'neighboursOne' },
  'where-in-the-world.border': { all: 'border', one: 'borderOne' }, 'where-in-the-world.hot-cold': { all: 'found', one: 'foundOne' }, 'where-in-the-world.paint': { all: 'paint', one: 'paintOne' }, 'where-in-the-world.count': { all: 'count', one: 'countOne' },
};
/** The rounds that are not minigames, each with its question and its picture. */
export const ROUND_SCREENS = {
  quiz: { round: 'quiz', question: { all: 'knew', one: 'knewOne', teams: 'knewTeams' }, picture: QuizPicture }, poll: { round: 'poll', question: { all: 'poll' }, picture: PollPicture }, number: { round: 'number', question: { all: 'closest', one: 'closestOne', teams: 'closestTeams' }, picture: NumberPicture },
  order: { round: 'order', question: { all: 'right', one: 'rightOne', teams: 'rightTeams' }, picture: OrderPicture }, made: { round: 'writing', question: { all: 'best' }, picture: MadePicture }, pictures: { round: 'pictures', question: { all: 'best' }, picture: MadePicture },
  votes: { round: 'votes', question: { all: 'wins' }, picture: BallotPicture }, pictureVotes: { round: 'pictures', question: { all: 'wins' }, picture: BallotPicture }, wrote: { round: 'wrote', question: { all: 'wrote' }, picture: WrotePicture }, about: { round: 'about', question: { all: 'about', one: 'aboutOne' }, picture: AboutPicture },
  likely: { round: 'likely', question: { all: 'likely' }, picture: LikelyPicture }, challenge: { round: 'challenge', question: { all: 'prize', one: 'prizeOne', teams: 'prizeTeams' }, picture: ChallengePicture }, route: { round: 'route', question: { all: 'route' }, picture: PollPicture }, duel: { round: 'duel', question: { all: 'duel' }, picture: DuelPicture },
} satisfies Record<string, { round: RoundKind; question: Question; picture: (props: RoundPictureProps) => ReactNode }>;
export type RoundScreenKey = keyof typeof ROUND_SCREENS;

/** The screen a closed round waits on; null where nothing waits: a duel everybody saw, a draw with its own show, a vote that ended level. */
export function beforeScreen(stage: Stage): { kind: 'game'; game: MinigameKey } | { kind: 'round'; round: RoundScreenKey } | null {
  const round = (key: RoundScreenKey) => ({ kind: 'round', round: key } as const);
  switch (stage.kind) {
    case 'minigame': return stage.minigame ? { kind: 'game', game: stage.minigame.game as MinigameKey } : null;
    case 'collect': switch (stage.input?.kind) { case 'choice': return round(stage.closing?.poll ? 'poll' : 'quiz'); case 'number': return round('number'); case 'order': return round('order'); case 'text': return round('made'); case 'media': case 'drawing': return round('pictures'); default: return null; }
    case 'vote': return stage.ballot?.length ? round(stage.ballot.every(entry => entry.content.kind === 'text') ? 'votes' : 'pictureVotes') : null;
    case 'whowrote': return stage.whoWrote ? round('wrote') : null; case 'aboutplayer': return stage.aboutPlayer ? round('about') : null; case 'mostlikely': return stage.mostLikely ? round('likely') : null; case 'challenge': return round('challenge');
    case 'route': return stage.route && (stage.route.method === 'players' || stage.route.method === 'captains') && !stage.route.pending && !stage.route.decision ? round('route') : null;
    case 'duel': return stage.duel?.contest.kind === 'host' && stage.duel.duelistIds && !stage.duel.winnerId && !stage.duel.tie ? round('duel') : null;
    default: return null;
  }
}

/** Everybody in the round, in the order they joined: the teams when it is played in teams. Who did not answer is grey. */
export function waitingPeople(state: RoomSnapshot, stage: Stage): Waiting[] {
  const game = stage.minigame?.game; const teams = game === 'undercover' || game === 'draw-together' ? [] : (stage.teams?.forming ? [] : stage.teams?.teams ?? []).filter(team => team.teamId && team.memberIds.length);
  // Somebody halfway a game of steps, a relay or a challenge did play, although nothing says so yet.
  const known = stage.kind !== 'challenge' && stage.kind !== 'duel' && !(game && (isStepMinigame(game) || game === 'relay-drawing' || game === 'undercover' || game === 'draw-together')) && stage.closing?.by !== 'all';
  const answered = known ? stage.answeredIds : undefined; const answeredTeams = known ? stage.answeredTeamIds : undefined;
  if (teams.length) return teams.map(team => ({ entrant: seat(state, stage, { playerId: null, teamId: team.teamId }), out: answeredTeams ? !answeredTeams.includes(team.teamId!) : answered ? !team.memberIds.some(id => answered.includes(id)) : false }));
  return state.players.map(player => ({ entrant: seat(state, stage, { playerId: player.id }), out: answered ? !answered.includes(player.id) : false }));
}

interface Props { state: RoomSnapshot; stage: Stage; phase: Phase; offset: number; /** The stamp lands on the page-64 screen, which already has the name and everybody. */ over?: boolean; /** The round's own street, for a map round. */ live?: ReactNode; /** Hot and cold: everybody's last tap. */ probes?: MinigameLive['probes'] }
function useScreen({ state, stage }: Pick<Props, 'state' | 'stage'>): { icon: IconName; name: string; tint: number; question: string; picture: ReactNode; people: Waiting[]; look: TitleLook } | null {
  const screen = beforeScreen(stage); if (!screen) return null; const people = waitingPeople(state, stage); const teams = people[0]?.entrant.team ? people.length : 0; const look = { top: 84, size: 84 }; const own = stage.prompt.trim();
  if (screen.kind === 'game') {
    const { game } = screen; const how = howItWorks(game, stage.minigame?.settings as Record<string, unknown>, false); const map = game === 'where-in-the-world' || game === 'draw-together';
    const best = game === 'lucky-doors' ? Math.max(0, ...((stage.minigame?.settings as { doorsMilli?: string[] }).doorsMilli ?? []).map(Number)) : 0; const question = GAME_QUESTIONS[(how.key in GAME_QUESTIONS ? how.key : game) as MinigameKey];
    const Picture = map ? null : GAME_PICTURES[game as keyof typeof GAME_PICTURES]; const closed = !teams && people.length > 12 && (MINIGAMES[game].better !== 'none' || game === 'brick-rally');
    return { icon: game === 'where-in-the-world' ? mapIcon(stage) : GAME_COVERS[game].icon, name: withRound(stage, own || (map ? how.name : gameName(game))), tint: how.tint, people, look: map ? { top: 84, size: 80 } : closed ? { top: 72, size: 84 } : look, question: questionFor(question, people.length, teams, { points: formatPoints(String(best)) }), picture: Picture ? <Picture stage={stage} people={people} /> : game === 'draw-together' ? <TogetherPicture people={people} of={how.key} picture={how.poster} /> : <MapPeople people={people} /> };
  }
  const { round, question, picture: Picture } = ROUND_SCREENS[screen.round]; const { icon, tint } = ROUNDS[round]; const card = stage.aboutPlayer;
  return { icon: screen.round === 'pictures' && stage.input?.kind === 'drawing' ? 'pencil' : icon, tint, people, look, name: withRound(stage, card?.question || own || stage.mostLikely?.statement || state.view.title), question: questionFor(question, people.length, teams, { name: card ? aboutWho(state, stage).name : '' }), picture: <Picture state={state} stage={stage} people={people} /> };
}

/** The line at the bottom fills until the result comes by itself; without that there is none. It stands still when the count does. */
function RevealLine({ stage, offset }: { stage: Stage; offset: number }) {
  const closing = stage.closing!; if (closing.revealMs === undefined) return null; const held = closing.heldMs !== undefined;
  return <span key={`${closing.at}:${closing.heldMs ?? ''}`} className="be-fill" style={{ animationDuration: `${closing.revealMs}ms`, animationDelay: `${-Math.min(closing.revealMs, elapsedOf(closing, Date.now() + offset))}ms`, ...(held ? { animationPlayState: 'paused' } : {}) }} />;
}

/** Between a game and its results: the stamp over the game, the question, or that nobody played. */
export function BeforeResults({ state, stage, phase, offset, over = false, live, probes }: Props) {
  const screen = useScreen({ state, stage }); const root = useRef<HTMLElement>(null); const paused = state.view.status === 'PAUSED'; const words = !screen ? '' : phase === 'stamp' ? stampWords(stage.closing!, stage.minigame?.game === 'tap-race') : phase === 'nobody' ? t('nobody') : screen.question; useFit(root, words); useWalkOut(root);
  if (!screen) return null; const look = phase === 'nobody' ? { top: 96, size: 92 } : screen.look; const map = !over && phase !== 'nobody' && stage.minigame?.game === 'where-in-the-world';
  return <section ref={root} className={`res be is-${phase}${paused ? ' is-paused' : ''}${map ? ' has-map' : ''}`} style={{ '--how-tint': `var(--a${screen.tint})` } as CSSProperties} aria-label={words}>
    {map && <MapLayer stage={stage} live={live} remaining={0} held={paused} asking players={state.players} probes={probes} />}
    <div className="res-board">
      {!over && <p className="res-name"><Icon name={screen.icon} size={28} /><span>{screen.name}</span></p>}
      {phase === 'stamp' ? <>
        <div className="be-stamp-room"><b className="be-stamp res-head" data-fit="stamp"><span>{words}</span></b></div>
        {!over && <People people={screen.people} box={[64, 540, 1312, 220]} face={130} gap={64} name={26} />}
      </> : <>
        <h2 className="res-title" data-fit="title" style={{ top: u(look.top), '--size': look.size } as CSSProperties}>{words}</h2>
        {phase === 'nobody' ? <><div className="res-middle" style={{ ...at(595, 290, 250, 250), background: 'color-mix(in srgb, var(--t) 10%, transparent)', color: 'var(--m)' }}><Pic name={screen.icon} size={130} /></div><p className="res-sentence" style={{ ...at(320, 640, 800, 60), fontSize: u(32) }}>{t('next')}</p></> : screen.picture}
      </>}
    </div>
    <RevealLine stage={stage} offset={offset} /><p className="visually-hidden" role="status">{words}</p>
  </section>;
}
