import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { QUIZ_BOARD_POWERS, NEXT_SCENES, NEXT_SCENE_SPEEDS, NextSceneChoiceSchema, TerritorySettingsSchema, TerritoryStepSchema, TERRITORY_MAPS, AFTER_STEPS, BEFORE_STEPS, TitleStepSchema, LeaderStepSchema, StepOwnSchema, RightStepSchema, ROUND_GRAPHICS, SHOWN_ANSWER_LAYOUTS, SHOWN_ANSWER_NAMES, CHAIN_OUTCOMES, CHAIN_COMPARISONS, CHAIN_FILTERS, CHAIN_OPERATORS, PLACEHOLDERS, PHONE_SHOWS, BUILTIN_SOUNDS, EVENT_CUE_MOMENTS, ANIMATION_PRESETS, AWARD_RULES, GameRoomSettingsSchema, HEAD_TO_HEAD_KEYS, MINIGAME_KEYS, MINIGAME_SCORING_KINDS, MINIGAME_TIEBREAKS, MinigameSettingsSchemas, MOMENTS, PHONE_MENU_ACTIONS, PHONE_MENU_GLYPHS, RevealEasingSchema, THEME_PRESETS, ThemeSchema, LEGACY_THEME_FIELDS } from '@party/contracts';

// The instructions the app copies for an AI ("Copy instructions for an AI") must know every
// feature an author can use, or AI-made games silently miss them. When a feature is added,
// this test names what the instructions do not mention yet.
const guide = readFileSync(new URL('../../../../docs/guides/importing-games.md', import.meta.url), 'utf8');
const instructions = guide.slice(guide.indexOf('<!-- ai-instructions:start -->'), guide.indexOf('<!-- ai-instructions:end -->'));
// A word counts as mentioned as a JSON value ("word") or as code (`word`).
const missing = (words: readonly string[]) => words.filter(word => !instructions.includes(`"${word}"`) && !instructions.includes(`\`${word}\``));
const quoted = (words: readonly string[]) => words;
const optionsOf = (field: unknown): string[] => {
  // An optional enum field of the theme: its values (zod keeps them on the inner enum).
  const inner = (field as { unwrap?: () => unknown }).unwrap?.() ?? field;
  const options = (inner as { options?: unknown }).options;
  return Array.isArray(options) ? options.filter((value): value is string => typeof value === 'string') : [];
};

describe('the instructions for an AI know every feature', () => {
  it('every scene type', () => {
    expect(missing(quoted(['cutscene', 'quiz', 'poll', 'order', 'number', 'writing', 'upload', 'vote', 'challenge', 'duel', 'party-choice', 'scoreboard', 'drawing', 'minigame', 'minigame-draw', 'pick-teams', 'quiz-board']))).toEqual([]);
  });
  it('the quiz board: its text form, points for wrong and the time to answer', () => {
    expect(missing(['quiz-board', 'board', 'categories', 'questions', 'wrongPoints', 'answerSeconds', 'answering', 'everybody', 'lastQuestion', 'wrong', 'media', 'youtube', 'surprise', 'power', 'count', 'kinds', ...QUIZ_BOARD_POWERS])).toEqual([]);
    expect(instructions).toContain('100 question = answer'); expect(instructions).toContain('= Avocado | Mango | Kiwi | Lime');
  });
  it('Guess the number and its fields', () => {
    expect(missing(['number', 'answer', 'min', 'max', 'step', 'unit'])).toEqual([]);
  });
  it('every minigame and every head-to-head game', () => {
    expect(missing(quoted([...MINIGAME_KEYS, ...HEAD_TO_HEAD_KEYS]))).toEqual([]);
  });
  it('every minigame settings field and reveal easing option', () => {
    for (const game of MINIGAME_KEYS) {
      expect(missing(Object.keys(MinigameSettingsSchemas[game].shape)), game).toEqual([]);
    }
    expect(missing(RevealEasingSchema.options)).toEqual([]);
  });
  it('the tie rule of minigames, closeness scoring and their choices', () => {
    expect(missing(['tiebreak', ...MINIGAME_TIEBREAKS])).toEqual([]);
    expect(missing(['scoring', ...MINIGAME_SCORING_KINDS, 'distance'])).toEqual([]);
  });
  it('the phone menu icon setting, actions and icon choices', () => {
    expect(missing(['phoneMenuIcons', ...PHONE_MENU_ACTIONS, ...PHONE_MENU_GLYPHS])).toEqual([]);
  });
  it('the game-wide extras: wheels, awards (every rule), side games, places and teams', () => {
    expect(missing(quoted(['wheels', 'spin', 'wheelNote', 'wheelClear', 'awards', 'awardsAuto', 'awardSeconds', 'sideGames', 'chips', 'openInvites', 'quickTime', 'getReady', 'zoomOut', 'idleCloseMinutes', 'autoRevealSeconds', 'birthdayVote', 'voteMode', 'voteLimit', 'resultCards', 'countdownSeconds', 'matchSeconds', 'ballBehavior', 'rollingResistance', 'railBounce', 'stopSpeed', 'start', 'side', 'percent', 'felt', 'shotSeconds', 'explain', 'places', 'inTeams', 'look', 'media', 'music', 'slideImages']))).toEqual([]);
    expect(missing(quoted([...AWARD_RULES]))).toEqual([]);
  });
  it('every look: style presets, every theme setting and its choices, and every animation', () => {
    expect(missing(quoted(Object.keys(THEME_PRESETS)))).toEqual([]);
    const fields = Object.keys(ThemeSchema.shape).filter(field => !(LEGACY_THEME_FIELDS as readonly string[]).includes(field));
    expect(missing(quoted(fields))).toEqual([]);
    expect(missing(quoted(fields.flatMap(field => optionsOf(ThemeSchema.shape[field as keyof typeof ThemeSchema.shape]))))).toEqual([]);
    expect(missing(quoted([...Object.keys(ANIMATION_PRESETS), ...Object.keys(MOMENTS)]))).toEqual([]);
  });
  it('the animation to the next scene: every one, and every setting', () => {
    expect(missing(['nextScene', 'surprise', ...NEXT_SCENES, ...NEXT_SCENE_SPEEDS, ...Object.keys(NextSceneChoiceSchema.shape)])).toEqual([]);
  });
  it('host points on writing, upload and drawing rounds', () => {
    expect(instructions).toMatch(/Points on `"writing"`, `"upload"` and `"drawing"`: add `"maxPoints"/);
  });
  it('the intro before a round: its points, picture and shared-screen-only setting', () => {
    expect(missing(['explain', 'showPoints', 'screenOnly', 'picture', 'wait'])).toEqual([]);
  });
  it('the steps before a scene and after its reveal', () => {
    expect(missing(['before', 'after', ...BEFORE_STEPS, ...AFTER_STEPS])).toEqual([]);
    // Each step's own settings (board ST_editor): a new one fails here until the instructions name it.
    expect(missing([...Object.keys(TitleStepSchema.shape), ...Object.keys(RightStepSchema.shape), ...Object.keys(LeaderStepSchema.shape), ...Object.keys(StepOwnSchema.shape)])).toEqual([]);
    expect(instructions).toContain('"leader": { "when": "new" }');
  });
  it('Territory: its settings, maps and step', () => {
    expect(missing(['territory', ...Object.keys(TerritorySettingsSchema.shape), ...TERRITORY_MAPS, ...Object.keys(TerritoryStepSchema.shape)])).toEqual([]);
  });
  it('a scene\'s own intro and results screens', () => {
    expect(missing(['screens', 'intro', 'results', 'graphic', 'background2', 'beams', ...ROUND_GRAPHICS])).toEqual([]);
  });
  it('what a scene\'s phones show and its own button texts', () => {
    expect(missing(['phone', 'question', 'scale', 'color', 'answer.submit', 'vote.submit', 'drawing.submit', 'wait.challenge', 'explain.ok'])).toEqual([]);
  });
  it('the break screen\'s own picture', () => {
    expect(missing(['breakPicture'])).toEqual([]);
  });
  it('the end screen and its own look', () => {
    expect(missing(['endScreen', 'title', 'confetti', 'picture'])).toEqual([]);
  });
  it('moment sounds: every moment, a scene\'s own and a random one from a folder', () => {
    expect(missing([...EVENT_CUE_MOMENTS, 'eventCues', 'cues', 'folder'])).toEqual([]);
  });
  it('the game\'s own reactions and its soundboard with every built-in sound', () => {
    expect(missing(['ownReactions', 'soundboard', ...BUILTIN_SOUNDS])).toEqual([]);
  });
  it('the mixer: mutes, background volume points and sound tracks', () => {
    expect(missing(['backgroundMuted', 'sceneMuted', 'backgroundEnvelope', 'sounds', 'at', 'muted', 'gain', 'curve'])).toEqual([]);
  });
  it('what phones show of a scene', () => {
    expect(missing(['phones', 'everything', ...PHONE_SHOWS])).toEqual([]);
  });
  it('how team captains are picked', () => {
    expect(missing(['captains', 'elected'])).toEqual([]);
    expect(missing(['naming'])).toEqual([]);
  });
  it('rounds', () => {
    expect(missing(['newRound', 'round', 'final', 'auto', 'style', 'own', 'chip', 'graphic', 'spotlight', 'slam', 'neon', 'film', 'christmas', 'newyear', 'birthday', 'parts', 'backdrop'])).toEqual([]);
  });
  it('every placeholder in texts and wheel entries', () => {
    expect([...PLACEHOLDERS.map(name => `{${name}}`), '{number:', '{pick:', '{place:', '{teamPlace:', '{player:', '{everyone:', '{players |'].filter(token => !instructions.includes(`\`${token}`))).toEqual([]);
  });
  it('Show answers and each of its settings', () => {
    expect(missing(['answers', 'from', 'layout', 'names', ...SHOWN_ANSWER_LAYOUTS, ...SHOWN_ANSWER_NAMES])).toEqual([]);
  });
  it('Most likely to… and each of its settings', () => {
    expect(missing(['most-likely-to', 'statements', 'shuffle'])).toEqual([]);
  });
  it('a quiz about a player and each of its settings', () => {
    expect(missing(['quiz-about-players', 'choices', 'knownPoints'])).toEqual([]);
  });
  it('Who wrote this? and each of its settings', () => {
    expect(missing(['who-wrote-this', 'from', 'beforeGame', 'foolPoints'])).toEqual([]);
  });
  it('judging criteria', () => {
    expect(missing(['criteria'])).toEqual([]);
  });
  it('the game\'s own fields and every step of a chain', () => {
    expect(missing(['fields', ...CHAIN_FILTERS, ...CHAIN_COMPARISONS, ...CHAIN_OPERATORS, ...CHAIN_OUTCOMES, 'pick', 'list', 'count'])).toEqual([]);
  });
  it('a challenge clock the host starts', () => {
    expect(missing(['clockStart'])).toEqual([]);
  });
  it('the game\'s starting room settings and each of them', () => {
    expect(missing(['room', ...Object.keys(GameRoomSettingsSchema.shape)])).toEqual([]);
  });
  it('asks the user its questions before writing the game', () => {
    expect(instructions).toMatch(/ask/i);
    expect(instructions).toMatch(/wait for (the|their) answers/i);
  });
});
