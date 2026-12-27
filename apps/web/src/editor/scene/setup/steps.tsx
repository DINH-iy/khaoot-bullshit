import type { ReactNode } from 'react';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { playsInTeams } from '../../model.js';
import type { SettingContext } from '../settings/context.js';
import { WhoPlays } from '../settings/play.js';
import { JudgingRows, scoringOf } from '../settings/points.js';
import { WhoWins } from '../settings/rounds.js';
import type { SettingKind } from '../settings/setting-list.js';
import { winnerOf } from '../settings/who-wins.js';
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
  const { definition, node, stage, kind } = context; if (kind !== 'challenge' && !definition['play'] && !stage['play'] && !playsInTeams(definition, node.key, stage)) return [];
  return [{ key: 'who', name: s('who'), title: s('whoPlays'), body: <WhoPlays {...context} hints={{ follow: s('afterTeams'), game: s('afterTeams'), round: s('specialHint') }} /> }];
};
/** How the host gives the points, and which: the same two steps for a challenge and for a round the host judges. */
const judging = (context: SettingContext): SetupStep[] => [
  { key: 'judging', name: c('judging'), title: s('howJudge'), body: <JudgingRows {...context} hints={{ places: s('placesHint'), criteria: s('categoriesHint'), player: s('playerHint') }} /> },
  { key: 'points', name: c('points'), title: judgedTitle(context.stage), body: <JudgedStep {...context} /> }];
const wins = (context: SettingContext): SetupStep[] => { const winner = winnerOf(context.definition, context.node.key, context.stage);
  return [{ key: 'wins', name: c('whoWins'), title: s('whoWins'), screen: winner === 'vote' ? 'vote' : 'results', body: <WhoWins {...context} titled={false} judging={false} voteHint={s('voteHint')} /> }, ...(winner === 'host' ? judging(context) : [])]; };

const STEPS: Partial<Record<SettingKind, Maker>> = {
  quiz: context => { const scored = scoringOf(context.stage).kind !== 'none'; return [
    words(context, c('question'), s('whatQuestion')),
    { key: 'answers', name: s('answers'), title: s('whatAnswer'), body: <AnswerStep {...context} /> },
    { key: 'picture', name: c('picture'), title: s('pictureWith'), skip: true, body: <MediaTiles context={context} /> },
    ...who(context),
    { key: 'time', name: scored ? s('timePoints') : c('time'), title: s(scored ? 'longMuch' : 'howLong'), body: <><TimeStep {...context} /><RightStep {...context} label={s('forRight')} extra={c('extraFastest')} /></> }]; },
  writing: context => [words(context, c('question'), s('writeAbout'), <Starters {...context} />), ...wins(context), ...who(context), time(context, s('longWrite'))],
  upload: context => [words(context, s('what'), s('whatSend'), <SendRows {...context} />), ...wins(context), ...who(context), time(context, s('longGet'))],
  drawing: context => [words(context, s('what'), s('whatDraw')), { key: 'how', name: s('how'), title: s('howDraw'), skip: true, body: <DrawStep {...context} /> }, ...wins(context), ...who(context), time(context, s('longDraw'))],
  challenge: context => [words(context, s('what'), s('whatDo'), <MediaTiles context={context} kinds={['image', 'video']} withIt />), ...who(context), ...judging(context), time(context, s('longGet'))],
};

/** Whether a kind of scene is set up step by step. The ones that are ready by themselves are not. */
export const hasSetup = (kind: SettingKind): boolean => Boolean(STEPS[kind]);
/** The steps of this scene as it is now: what is chosen in one step can add the next ones. */
export const setupSteps = (context: SettingContext): SetupStep[] => STEPS[context.kind]?.(context) ?? [];
