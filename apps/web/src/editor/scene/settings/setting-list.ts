// Where every setting of every kind of scene stands (step 11.11, pages 71 and 73): open on top of the scene's panel, a line
// under it, or behind More. The panel and the steps read this list, and apps/server/test/authoring/scene-settings.test.ts
// compares it with the fields a scene can have, so a new field without a place fails there.
import { isDrawScene, isEndTeamsScene, isRoundScene, isSharedDraw, isWheelScene, type SceneType, type Stage } from '../../model.js';

/** The kinds the list knows: the kinds one can add, with a map game apart from the other minigames. */
export type SettingKind = SceneType | 'map';
export type SettingPlace = 'top' | 'line' | 'more';
/** One setting: its fields in the scene (`form.names` is a field inside `form`). A setting without fields says why in `note`. */
export interface Setting { key: string; place: SettingPlace; fields: readonly string[]; note?: string }

const top = (key: string, ...fields: string[]): Setting => ({ key, place: 'top', fields });
const line = (key: string, ...fields: string[]): Setting => ({ key, place: 'line', fields });
const more = (key: string, ...fields: string[]): Setting => ({ key, place: 'more', fields });
const without = (place: SettingPlace, key: string, note: string): Setting => ({ key, place, fields: [], note });

const MEDIA = ['media', 'youtube', 'mediaLayout', 'slideImages'] as const;
const WHO = ['play', 'teamAnswers'] as const;
const picture = { line: line('picture', ...MEDIA), more: more('picture', ...MEDIA), /** Only pictures on the slide, no picture, video or song of the scene itself. */ slide: more('picture', 'slideImages') };
const who = more('play', ...WHO);
const music = more('music', 'music');
const phones = more('phones', 'phoneShows', 'phone');
const texts = more('texts', 'textBoxes', 'textBoxPhoneColumns');
const countdown = more('countdown', 'countdownSeconds');
const time = line('time', 'durationMs');
const wins = top('wins', 'scoring.kind', 'scoring.maxAwardMilli', 'scoring.places', 'criteria');
const judging = without('line', 'judging', 'which of the three ways the host gives the points: it decides what stands in the points');
/** At the end of More in every scene. */
const last = [more('wheel', 'spin.wheel', 'spin.note', 'wheelClear'), more('notes', 'hostNotes'), more('languages', 'translations'), without('more', 'next', 'the scenes after this one are arrows of the game, not fields of the scene'), without('more', 'part', 'adds a part of the scene that plays after this one')];
/** A scene that is not a Round scene but starts a round itself, from before Round scenes: it can only be switched off. */
const oldRound = more('oldRound', 'newRound');
const plain = [music, phones, texts];

export const SETTINGS: Record<SettingKind, readonly Setting[]> = {
  quiz: [top('question', 'prompt'), top('answers', 'input.options', 'scoring.correctChoiceKey'), picture.line, time, line('points', 'scoring.kind', 'scoring.awardMilli', 'scoring.places'),
    who, more('looks', 'input.layout', 'hideChips'), ...plain, countdown, ...last, oldRound],
  writing: [top('question', 'prompt'), wins, judging, picture.line, time, without('more', 'ideas', 'first lines for a writing round; choosing one fills in the question'), who, more('length', 'input.maxLength'), more('looks', 'hideChips'), ...plain, countdown, ...last, oldRound],
  upload: [top('question', 'prompt'), top('sends', 'input.accept'), wins, judging, time, picture.more, who, more('looks', 'resultCards', 'hideChips'), ...plain, countdown, ...last, oldRound],
  drawing: [top('question', 'prompt'), wins, judging, line('how', 'input.blind', 'input.start'), time, picture.more, who, more('strokes', 'input.maxStrokes'), more('looks', 'resultCards', 'hideChips'), ...plain, countdown, ...last, oldRound],
  order: [top('question', 'prompt'), top('order', 'input.items', 'scoring.correctOrder'), picture.line, time, line('points', 'scoring.awardMilli', 'scoring.places'), who, more('looks', 'hideChips'), ...plain, countdown, ...last, oldRound],
  number: [top('question', 'prompt'), top('number', 'scoring.answer', 'input.min', 'input.max'), picture.line, time, line('points', 'scoring.kind', 'scoring.awardMilli'),
    more('slider', 'input.step', 'input.unit'), more('places', 'scoring.places'), who, more('looks', 'hideChips'), ...plain, countdown, ...last, oldRound],
  challenge: [top('question', 'prompt'), top('points', 'maxAwardMilli', 'places', 'criteria'), judging, line('play', ...WHO), line('time', 'durationMs', 'clockStart'), picture.more, more('looks', 'hideChips'), ...plain, ...last, oldRound],
  vote: [top('source', 'source'), top('votes', 'voteMode', 'voteLimit'), time, line('points', 'awardPerVoteMilli', 'places'), more('question', 'prompt'), picture.slide, who, more('looks', 'resultCards', 'hideChips'), ...plain, ...last, oldRound],
  whowrote: [top('sources', 'sources', 'beforeGame'), time, line('points', 'awardMilli', 'foolMilli'), more('question', 'prompt'), more('file', 'answersFile'), picture.slide, music, texts, ...last, oldRound],
  aboutplayer: [top('sources', 'sources', 'beforeGame'), top('choices', 'choices'), time, line('points', 'awardMilli', 'knownMilli'), more('question', 'prompt'), more('file', 'answersFile'), picture.slide, music, texts, ...last, oldRound],
  mostlikely: [top('statements', 'statements'), top('shuffle', 'shuffle'), time, line('points', 'awardMilli'), more('question', 'prompt'), more('fromPlayers', 'sources'), picture.slide, music, texts, ...last, oldRound],
  minigame: [top('game', 'game'), top('gameSettings', 'settings'), line('time', 'durationMs'), line('points', 'places', 'placementMilli', 'scoring', 'tiebreak', 'teamResult'), line('play', ...WHO),
    more('title', 'prompt'), picture.slide, more('decide', 'decide', 'voteSeconds'), music, texts, more('countdown', 'countdownSeconds', 'ready'), ...last, oldRound],
  map: [top('game', 'game'), top('gameSettings', 'settings'), line('time', 'durationMs'), line('points', 'places', 'placementMilli', 'scoring', 'tiebreak', 'teamResult'),
    more('title', 'prompt'), who, picture.slide, more('decide', 'decide', 'voteSeconds'), music, texts, more('countdown', 'countdownSeconds', 'ready'), ...last, oldRound],
  draw: [top('games', 'draw', 'game', 'settings', 'durationMs'), without('line', 'draws', 'the host draws, or the draw starts by itself after a while: there is nothing to choose'),
    line('points', 'places', 'placementMilli', 'scoring', 'tiebreak', 'teamResult'), more('title', 'prompt'), who, more('decide', 'decide', 'voteSeconds'), picture.slide, music, texts, more('countdown', 'countdownSeconds', 'ready'), ...last, oldRound],
  'draw-routes': [top('games', 'options'), line('draws', 'durationMs'), more('title', 'prompt'), picture.slide, music, texts, ...last, oldRound],
  duel: [top('contest', 'contest.kind', 'contest.game'), top('battlers', 'pick'), time, line('points', 'places', 'betMilli'), more('question', 'prompt'), more('contestSettings', 'contest.settings', 'matchSeconds', 'ready'), picture.slide, music, texts, ...last, oldRound],
  wheel: [top('slices', 'spin.wheel'), line('afterSpin', 'spin.note'), more('title', 'title'), more('text', 'prompt'), without('more', 'wheelLook', 'how long it spins and its colours belong to the wheel of the game'), picture.more, ...plain,
    ...last.filter(setting => setting.key !== 'wheel')],
  quizboard: [top('fill', 'board.categories'), line('rowPoints', 'board.rows'), line('answering', 'board.answering'), line('play', ...WHO), line('answerTime', 'board.answerSeconds'), line('powers', 'board.surprise'), line('lastQuestion', 'board.last'),
    more('title', 'prompt'), music, ...last, oldRound],
  intro: [top('title', 'title'), top('text', 'prompt'), picture.line, line('music', 'music'), more('goesOn', 'durationMs'), more('looks', 'graphic'), phones, texts, ...last],
  info: [top('title', 'title'), top('text', 'prompt'), top('picture', ...MEDIA), top('goesOn', 'durationMs'), line('music', 'music'), more('looks', 'graphic'), phones, texts, ...last],
  round: [top('name', 'newRound.name'), top('roundShows', 'newRound.number', 'newRound.final'), line('entrance', 'newRound.graphic'), line('goesOn', 'durationMs', 'newRound.auto'),
    more('title', 'title'), more('text', 'prompt'), more('ownDesign', 'newRound.style', 'newRound.backdrop'), more('roundChip', 'newRound.chip'), picture.more, ...plain, ...last],
  scoreboard: [top('scores', 'show'), line('title', 'prompt'), more('scorePoints', 'round'), picture.slide, music, texts, ...last, oldRound],
  points: [without('top', 'nothing', 'it shows what everybody just won'), more('title', 'prompt'), more('scorePoints', 'round', 'show'), picture.slide, music, texts, ...last, oldRound],
  answers: [top('sources', 'sources'), top('layout', 'layout'), top('names', 'names'), more('title', 'prompt'), picture.slide, music, texts, ...last, oldRound],
  route: [top('question', 'prompt'), top('options', 'options'), line('decides', 'decide.method'), time, line('tie', 'decide.tie', 'defaultOptionKey'), more('noVotes', 'decide.noVotes'), more('counts', 'decide.counts'), picture.slide, music, texts, ...last, oldRound],
  teams: [top('teams', 'form.names'), top('made', 'form.formation'), top('follow', 'follow'), line('captains', 'captains', 'form.captainPick'), more('sizes', 'form.split'), more('title', 'prompt'), more('teamsChoose', 'form.colors', 'form.naming'),
    more('carryover', 'carryover'), more('teamWords', 'teamScreen'), picture.slide, music, texts, ...last, oldRound],
  'end-teams': [without('top', 'nothing', 'from here everybody plays alone again'), more('title', 'title'), more('text', 'prompt'), more('goesOn', 'durationMs'), more('looks', 'graphic'), picture.more, ...plain, ...last],
};

/** Fields of every scene that are not set in its panel, and where they are. */
export const ELSEWHERE: Record<string, 'app' | 'canvas' | 'line under the scene' | 'Look'> = {
  key: 'app', kind: 'app',
  promptStyle: 'canvas', promptPlacement: 'canvas', titleStyle: 'canvas', titlePlacement: 'canvas', timerPlacement: 'canvas', chipPlacement: 'canvas', captainsPlacement: 'canvas', mediaDrop: 'canvas', sharedTimerStyle: 'canvas',
  explain: 'line under the scene', screens: 'line under the scene', before: 'line under the scene', after: 'line under the scene',
  // The words of a scene's phone buttons are here too; On the phones changes those.
  presentation: 'Look',
};

const COLLECT: Record<string, SettingKind> = { choice: 'quiz', text: 'writing', media: 'upload', drawing: 'drawing', order: 'order', number: 'number' };
/** Which list a scene has. The game's first scene is its intro; a text scene later on is a cutscene. */
export function settingKind(stage: Stage, start = false): SettingKind {
  if (stage.kind === 'collect') return COLLECT[(stage['input'] as { kind?: string } | undefined)?.kind ?? ''] ?? 'quiz';
  if (stage.kind === 'info') return isRoundScene(stage) ? 'round' : isEndTeamsScene(stage) ? 'end-teams' : isWheelScene(stage) ? 'wheel' : start ? 'intro' : 'info';
  if (stage.kind === 'minigame') return isSharedDraw(stage) ? 'draw' : stage['game'] === 'where-in-the-world' ? 'map' : 'minigame';
  if (stage.kind === 'route') return isDrawScene(stage) ? 'draw-routes' : 'route';
  if (stage.kind === 'scoreboard') return stage['round'] === true ? 'points' : 'scoreboard';
  return stage.kind as SettingKind;
}

/** What a scene has at a field of the list. */
export const fieldValue = (stage: Stage, field: string): unknown =>
  field.split('.').reduce<unknown>((value, part) => value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined, stage);
