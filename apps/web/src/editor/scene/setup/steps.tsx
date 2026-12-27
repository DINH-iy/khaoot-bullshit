import type { ReactNode } from 'react';
import { TEAM_ONLY_MINIGAMES, type MinigameKey } from '@party/contracts';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { playsInTeams } from '../../model.js';
import type { SettingContext } from '../settings/context.js';
import { WhoPlays } from '../settings/play.js';
import { JudgingRows, scoringOf } from '../settings/points.js';
import { WhoWins } from '../settings/rounds.js';
import type { SettingKind } from '../settings/setting-list.js';
import { winnerOf } from '../settings/who-wins.js';
import type { SetUpButton } from '../../minigame/buttons.js';
import { formOf, GoesOn, RoundEntrance, roundOf, Scores, setFormOf } from '../settings/between.js';
import { Battlers, BoardPoints, canChooseWhoPlays, Categories, gameSettings, GoesBy, WheelSlices } from '../settings/games.js';
import { OrderItems, choicesSetting } from '../settings/rounds.js';
import { MadeRows } from '../settings/team-form.js';
import { boardOf } from '../../quiz-board/preview.js';
import { GuessPointsStep, LikelyStep, NumberStep, ShowStep, SourcesStep, VotePointsStep, VotesStep } from './answer-bodies.js';
import { AnsweringStep, ButtonStep, ContestStep, DrawGamesStep, DuelPointsStep, GamePointsStep, GameStep, GameTime, SpinningStep, AllSettings } from './game-bodies.js';
import { AfterTeamsStep, CaptainsStep, DecideStep, RoundNameStep, RoutesStep, TeamsStep, TextStep } from './other-bodies.js';
import { AnswerStep, DrawStep, JudgedStep, judgedTitle, MediaTiles, RightStep, s, SendRows, Starters, TimeStep, WordsBox } from './bodies.js';

/** One step: its name in the row on top, the question it asks, and what stands under it. */
export interface SetupStep {
  key: string; name: string; title: string; hint?: string | undefined; body: ReactNode;
  /** Leaving it out is as good as filling it in: a Skip next to Next. */ skip?: boolean;
  /** The step is about its words: they are ready to be typed over. */ words?: boolean;
  /** What the screen next to it shows: the round while it is played, what comes after it, or the scene that votes on it. */ screen?: 'play' | 'results' | 'vote';
}
type Maker = (context: SettingContext) => SetupStep[];
const c = (key: TextKeyOf<'scene-calm'>) => translate('scene-calm', key);

const words = (context: SettingContext, name: string, title: string, under?: ReactNode): SetupStep => ({ key: 'words', name, title, words: true, body: <><WordsBox {...context} label={title} />{under}</> });
const time = (context: SettingContext, title: string): SetupStep => ({ key: 'time', name: c('time'), title, body: <TimeStep {...context} /> });
/** Who plays, in a round where that matters: the game has teams, or the round itself has. A challenge always asks. */
const who = (context: SettingContext): SetupStep[] => {
  const { definition, node, stage, kind } = context; if (stage.kind === 'minigame' && (!canChooseWhoPlays(stage) || (stage['play'] === undefined && TEAM_ONLY_MINIGAMES.includes(stage['game'] as MinigameKey) && !playsInTeams(definition, node.key, stage)))) return [];
  if (kind !== 'challenge' && !definition['play'] && !stage['play'] && !playsInTeams(definition, node.key, stage)) return [];
  return [{ key: 'who', name: s('who'), title: s('whoPlays'), body: <WhoPlays {...context} hints={{ follow: s('afterTeams'), game: s('afterTeams'), round: s('specialHint') }} /> }];
};
/** How the host gives the points, and which: the same two steps for a challenge and for a round the host judges. */
const judging = (context: SettingContext): SetupStep[] => [
  { key: 'judging', name: c('judging'), title: s('howJudge'), body: <JudgingRows {...context} hints={{ places: s('placesHint'), criteria: s('categoriesHint'), player: s('playerHint') }} /> },
  { key: 'points', name: c('points'), title: judgedTitle(context.stage), body: <JudgedStep {...context} /> }];
const wins = (context: SettingContext): SetupStep[] => { const winner = winnerOf(context.definition, context.node.key, context.stage);
  return [{ key: 'wins', name: c('whoWins'), title: s('whoWins'), screen: winner === 'vote' ? 'vote' : 'results', body: <WhoWins {...context} titled={false} judging={false} voteHint={s('voteHint')} /> }, ...(winner === 'host' ? judging(context) : [])]; };

/** Time and points together, for the rounds where both fit in one step. */
const timePoints = (context: SettingContext, body: ReactNode): SetupStep => ({ key: 'time', name: s('timePoints'), title: s('longMuch'), body: <><TimeStep {...context} />{body}</> });
const picture = (context: SettingContext): SetupStep => ({ key: 'picture', name: c('picture'), title: s('pictureWith'), skip: true, body: <MediaTiles context={context} /> });
const text = (context: SettingContext): SetupStep => ({ key: 'words', name: s('text'), title: s('whatSay'), words: true, body: <TextStep {...context} /> });
/** What each game asks first, in its own words; a game without them has the name of its button. */
const QUESTIONS = ['doors', 'wait', 'race', 'beat', 'course', 'lives', 'target', 'cut', 'who', 'dots', 'circle', 'graph', 'turn', 'paper', 'coin', 'words', 'undercovers', 'cards', 'places', 'countries', 'areas', 'borders', 'from'] as const;
const asked = (button: SetUpButton) => { const key = QUESTIONS.find(entry => entry === button.key); return key ? s(`g_${key}`) : button.name; };
/** A minigame: which one, the setting that matters most in it, and its points and time where it has them (page 67). */
const minigame: Maker = context => {
  const { open, time, points } = gameSettings(context); const [main] = open; const first: SetupStep = { key: 'game', name: s('game'), title: s('whichGame'), body: <GameStep {...context} /> };
  return [first, ...(main ? [{ key: 'main', name: main.name, title: asked(main), hint: main.key === 'doors' ? s('tapNumber') : undefined, body: <ButtonStep context={context} buttons={open} /> }] : []), ...who(context),
    ...(points && main?.key !== 'who' ? [{ key: 'points', name: c('points'), title: s('placesGet'), body: <><GamePointsStep context={context} points={points} />{!main && <AllSettings {...context} />}</> }] : []),
    ...(time ? [{ key: 'time', name: c('time'), title: s('longGet'), body: <GameTime {...context} /> }] : [])];
};
const mapGame: Maker = context => {
  const { open, more, lines } = gameSettings(context); const [main] = open; const hard = [...lines, ...more].find(view => view.key === 'game-hard') ?? [...lines, ...more].find(view => ['game-map', 'game-outside'].includes(view.key));
  return [{ key: 'game', name: s('game'), title: s('whichMapGame'), body: <GameStep {...context} /> }, ...(main ? [{ key: 'main', name: main.name, title: asked(main), body: <ButtonStep context={context} buttons={open} all={!hard} /> }] : []), ...who(context),
    ...(hard ? [{ key: 'hard', name: s('howHardName'), title: s('howHard'), body: <><div className="walk-game"><div className="calm-game">{hard.body}</div></div><AllSettings {...context} /></> }] : [])];
};

const STEPS: Partial<Record<SettingKind, Maker>> = {
  quiz: context => { const scored = scoringOf(context.stage).kind !== 'none'; return [
    words(context, c('question'), s('whatQuestion')),
    { key: 'answers', name: s('answers'), title: s('whatAnswer'), body: <AnswerStep {...context} /> },
    picture(context),
    ...who(context),
    { key: 'time', name: scored ? s('timePoints') : c('time'), title: s(scored ? 'longMuch' : 'howLong'), body: <><TimeStep {...context} /><RightStep {...context} label={s('forRight')} extra={c('extraFastest')} /></> }]; },
  writing: context => [words(context, c('question'), s('writeAbout'), <Starters {...context} />), ...wins(context), ...who(context), time(context, s('longWrite'))],
  upload: context => [words(context, s('what'), s('whatSend'), <SendRows {...context} />), ...wins(context), ...who(context), time(context, s('longGet'))],
  drawing: context => [words(context, s('what'), s('whatDraw')), { key: 'how', name: s('how'), title: s('howDraw'), skip: true, body: <DrawStep {...context} /> }, ...wins(context), ...who(context), time(context, s('longDraw'))],
  challenge: context => [words(context, s('what'), s('whatDo'), <MediaTiles context={context} kinds={['image', 'video']} withIt />), ...who(context), ...judging(context), time(context, s('longGet'))],
  order: context => [words(context, c('question'), s('putInOrder')), { key: 'order', name: s('order'), title: s('whatOrder'), hint: s('mixedUp'), body: <OrderItems {...context} titled={false} /> }, ...who(context), timePoints(context, <RightStep {...context} label={s('forOrder')} />)],
  number: context => [words(context, c('question'), s('whatGuess')), { key: 'number', name: s('number'), title: s('whatNumber'), body: <NumberStep {...context} /> }, ...who(context), timePoints(context, <RightStep {...context} label={s('forClosest')} note={s('furtherFewer')} extra={s('extraClosest')} />)],
  vote: context => [{ key: 'source', name: s('what'), title: s('whatVote'), body: <SourcesStep {...context} /> }, { key: 'votes', name: s('votes'), title: s('howManyVotes'), body: <VotesStep {...context} /> }, ...who(context), timePoints(context, <VotePointsStep {...context} />)],
  whowrote: context => [{ key: 'source', name: s('answers'), title: s('whichAnswers'), body: <SourcesStep {...context} /> }, timePoints(context, <GuessPointsStep {...context} label={s('forGuess')} other={{ field: 'foolMilli', label: s('forFooling') }} />)],
  aboutplayer: context => [{ key: 'source', name: s('answers'), title: s('whereAnswers'), body: <SourcesStep {...context} /> }, timePoints(context, <><GuessPointsStep {...context} label={s('forRight')} other={{ field: 'knownMilli', label: s('forKnown') }} />{choicesSetting(context)?.body}</>)],
  mostlikely: context => [{ key: 'statements', name: s('who'), title: s('whoLikely'), body: <LikelyStep {...context} /> }, timePoints(context, <GuessPointsStep {...context} label={s('forMost')} />)],
  minigame, map: mapGame,
  // A draw in one scene has nothing more to choose: the host draws, or it starts by itself after a while.
  draw: context => [{ key: 'games', name: s('games'), title: s('whichGames'), hint: s('drawHint'), body: <DrawGamesStep {...context} /> }, ...who(context)],
  'draw-routes': context => [{ key: 'games', name: s('games'), title: s('whichGames'), hint: s('drawRoutesHint'), body: <DrawGamesStep {...context} /> }, { key: 'start', name: s('start'), title: s('whenDraw'), body: <GoesBy label={c('itDraws')} press={c('whenYouPress')} seconds={context.stage.durationMs ? context.stage.durationMs / 1000 : null} readOnly={context.readOnly} onChange={next => context.edit(current => ({ ...current, durationMs: next === null ? null : next * 1000 }), 'timer')} /> }],
  duel: context => [{ key: 'contest', name: s('duel'), title: s('howBattle'), body: <ContestStep {...context} /> }, { key: 'battlers', name: s('who'), title: s('whoBattles'), body: <Battlers {...context} titled={false} /> }, { key: 'points', name: c('points'), title: s('howMany'), body: <DuelPointsStep {...context} /> }],
  wheel: context => [{ key: 'slices', name: s('slices'), title: s('onWheel'), body: <WheelSlices {...context} titled={false} /> }, { key: 'spinning', name: s('spinning'), title: s('afterSpin'), skip: true, body: <SpinningStep {...context} /> }],
  quizboard: context => !boardOf(context.stage) ? [] : [{ key: 'categories', name: s('categories'), title: s('whichCategories'), body: <Categories {...context} titled={false} /> }, { key: 'points', name: c('points'), title: s('perRow'), body: <div className="walk-rows-points"><BoardPoints {...context} /></div> }, ...who(context), { key: 'answering', name: s('answering'), title: s('howAnswer'), body: <AnsweringStep {...context} /> }],
  intro: context => [text(context)],
  info: context => [text(context), picture(context), { key: 'next', name: s('nextName'), title: s('whenOn'), body: <GoesOn {...context} titled={false} /> }],
  round: context => [{ key: 'words', name: s('name'), title: s('roundCalled'), words: true, body: <RoundNameStep {...context} /> }, ...(roundOf(context.stage).style === 'own' ? [] : [{ key: 'entrance', name: s('entrance'), title: s('howIn'), hint: s('tapToSee'), skip: true, body: <div className="walk-entrances"><RoundEntrance {...context} /></div> }])],
  scoreboard: context => [{ key: 'who', name: s('who'), title: s('whoseScores'), body: <Scores {...context} titled={false} /> }],
  answers: context => [{ key: 'source', name: s('answers'), title: s('whichAnswers'), body: <SourcesStep {...context} /> }, { key: 'how', name: s('how'), title: s('howShow'), body: <ShowStep {...context} /> }],
  route: context => [{ key: 'words', name: c('question'), title: s('whatChoose'), words: true, body: <WordsBox {...context} line label={s('whatChoose')} /> }, { key: 'routes', name: s('routes'), title: s('canChoose'), hint: s('canChooseHint'), body: <RoutesStep {...context} /> }, { key: 'decide', name: s('whoDecidesName'), title: s('whoDecides'), body: <DecideStep {...context} /> }],
  teams: context => [{ key: 'teams', name: s('teams'), title: s('whichTeams'), body: <TeamsStep {...context} /> }, { key: 'how', name: s('how'), title: s('howMade'), body: <MadeRows form={formOf(context.stage)} onChange={setFormOf(context.edit)} readOnly={context.readOnly} fairHint={s('fairHint')} /> },
    { key: 'captains', name: s('captains'), title: s('captainEach'), skip: true, body: <CaptainsStep {...context} /> }, { key: 'after', name: s('after'), title: s('andAfter'), body: <AfterTeamsStep {...context} /> }],
};

/** Whether a kind of scene is set up step by step. The ones that are ready by themselves are not. */
export const hasSetup = (kind: SettingKind): boolean => Boolean(STEPS[kind]);
/** The steps of this scene as it is now: what is chosen in one step can add the next ones. */
export const setupSteps = (context: SettingContext): SetupStep[] => STEPS[context.kind]?.(context) ?? [];
