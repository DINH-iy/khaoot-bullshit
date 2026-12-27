import type { DefinitionIssue } from '@party/contracts';
import { newStage, playsInTeams, type SceneType, type Stage } from '../../model.js';
import * as between from './between.js';
import type { SettingContext, SettingMaker, SettingView } from './context.js';
import * as games from './games.js';
import * as more from './more.js';
import * as play from './play.js';
import * as points from './points.js';
import * as rounds from './rounds.js';
import { fieldValue, SETTINGS, type Setting, type SettingKind } from './setting-list.js';

// What each setting of the list (setting-list.ts) looks like: its line, and what opens behind it.
const whoPlays = (context: SettingContext) => <play.WhoPlays {...context} />;
const SHARED: Record<string, SettingMaker> = {
  question: rounds.questionSetting, ideas: rounds.startersSetting, answers: rounds.answersSetting, order: rounds.orderSetting, number: rounds.numberSetting, slider: rounds.sliderSetting, fromPlayers: rounds.fromPlayersSetting, sends: rounds.sendsSetting, wins: rounds.winsSetting, how: rounds.howSetting,
  strokes: rounds.strokesSetting, length: rounds.lengthSetting, source: rounds.sourceSetting, votes: rounds.votesSetting, sources: rounds.sourcesSetting, file: rounds.fileSetting, choices: rounds.choicesSetting, statements: rounds.statementsSetting,
  shuffle: rounds.shuffleSetting, layout: rounds.answersLayout, names: rounds.answersNames,
  points: points.pointsSetting, judging: points.judgingSetting, places: points.closestPlaces,
  time: play.timeSetting, countdown: play.countdownSetting, play: play.playSetting,
  game: games.gameSetting, gameSettings: games.gameSettingsSetting, decide: games.decideSetting, games: games.drawGamesSetting, draws: games.drawsSetting, contest: games.contestSetting, battlers: games.battlersSetting, contestSettings: games.contestRules,
  slices: games.slicesSetting, afterSpin: games.afterSpinSetting, wheelLook: games.wheelLookSetting, wheel: games.sceneWheel, fill: games.fillSetting(whoPlays), rowPoints: games.rowPointsSetting, answering: games.answeringSetting, answerTime: games.answerTimeSetting,
  powers: games.powersSetting, lastQuestion: games.lastQuestionSetting(whoPlays),
  options: between.optionsSetting, decides: between.decidesSetting, tie: between.tieSetting, noVotes: between.noVotesSetting, counts: between.countsSetting, teams: between.teamsSetting, sizes: between.sizesSetting, made: between.madeSetting, follow: between.followSetting,
  captains: between.captainsSetting, teamsChoose: between.teamsChooseSetting, carryover: between.carryoverSetting, teamWords: between.teamWordsSetting, name: between.roundName, roundShows: between.roundShows, entrance: between.entranceSetting, ownDesign: between.ownDesignSetting,
  roundChip: between.roundChipSetting, goesOn: between.goesOnSetting, title: between.titleSetting, text: between.textSetting, nothing: between.nothingSetting, scores: between.scoresSetting, scorePoints: between.scorePoints,
  picture: more.pictureSetting, looks: more.looksSetting, music: more.musicSetting, phones: more.phonesSetting, texts: more.textsSetting, notes: more.notesSetting, languages: more.languagesSetting, next: more.nextSetting, part: more.partSetting, oldRound: more.oldRoundSetting,
};
const GAME: Record<string, SettingMaker> = { points: games.gamePoints, title: games.gameTitle, countdown: games.gameCountdown };
const OWN: Partial<Record<SettingKind, Record<string, SettingMaker>>> = { minigame: GAME, map: GAME, draw: GAME, challenge: { points: points.challengePoints } };
export const makerOf = (kind: SettingKind, key: string): SettingMaker | undefined => OWN[kind]?.[key] ?? SHARED[key];

/** The same kind of scene as it is when it has just been added. */
export function standardStage({ definition, stage, kind }: Pick<SettingContext, 'definition' | 'stage' | 'kind'>): Stage {
  const contest = stage['contest'] as { game?: string } | undefined; const type: SceneType = kind === 'map' ? 'minigame' : kind;
  return newStage(type, definition, type === 'minigame' ? String(stage['game']) : contest?.game);
}
/** Not set is the same as switched off or empty. */
const same = (a: unknown, b: unknown) => JSON.stringify(a || null) === JSON.stringify(b || null);

export interface SceneSettings { top: SettingView[]; lines: SettingView[]; more: SettingView[] }
/** Every setting this scene has now, where it stands. */
export function sceneSettings(context: SettingContext): SceneSettings {
  const { kind, stage, definition, node } = context; const settings: SceneSettings = { top: [], lines: [], more: [] }; const standard = standardStage(context); const game = kind === 'minigame' || kind === 'map' ? games.gameSettings(context) : null;
  const inTeams = playsInTeams(definition, node.key, stage);
  for (const setting of SETTINGS[kind]) {
    const made = makerOf(kind, setting.key)?.(context); if (!made) continue;
    const view: SettingView = { key: setting.key, ...made, own: made.words ? false : made.own ?? setting.fields.some(field => !same(fieldValue(stage, field), fieldValue(standard, field))) };
    // Who plays comes out of More as soon as this scene is played in teams.
    const place = setting.key === 'play' && setting.place === 'more' && inTeams ? 'line' : setting.place;
    settings[place === 'top' ? 'top' : place === 'line' ? 'lines' : 'more'].push(view);
  }
  // A game's own buttons (the set-up window's): in front of the settings every game has.
  if (game) { settings.lines.unshift(...game.lines); settings.more.unshift(...game.more); }
  return settings;
}

/** Problems of a rule about the scene as a whole belong to its main setting. */
const MAIN: Partial<Record<SettingKind, string>> = { vote: 'source', whowrote: 'sources', aboutplayer: 'sources', answers: 'sources', mostlikely: 'statements', route: 'options', 'draw-routes': 'games', draw: 'games', minigame: 'game', map: 'gameSettings', duel: 'contest', quizboard: 'fill', teams: 'teams' };
/** The setting a problem is about, or `null` for one about something else. */
export function settingOfIssue(issue: DefinitionIssue, kind: SettingKind): string | null {
  if (issue.code === 'text.small' || issue.code === 'text.off') return null; const field = issue.path.replace(/^nodes\.\d+\.?/, '').replace(/^stages\.\d+\.?/, '');
  if (!field) return issue.path.includes('stages') ? MAIN[kind] ?? null : null;
  const about = (setting: Setting) => setting.fields.some(entry => field === entry || field.startsWith(`${entry}.`) || entry.startsWith(`${field}.`));
  return SETTINGS[kind].find(about)?.key ?? null;
}
