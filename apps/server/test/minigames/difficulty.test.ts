import { describe, expect, it } from 'vitest';
import {
  CLAP_BEATS_MS, CLAP_END_MS, DIFFICULTIES, HANGMAN_HARD_WORDS, HANGMAN_WORDS, HangmanWordSchema, MINIGAME_KEYS, MINIGAMES, MinigameSettingsSchemas, SPEED_RUN_FINISH, SPEED_RUN_START,
  arcadeSettings, chosenWithDifficulty, clapBeats, clapBeatCount, difficultiesOf, difficultyOf, mazeCourse, parseMinigameSettings, raceOptions, withDifficulty,
  type GeoSettings, type MinigameKey, type MinigameSettings,
} from '@party/contracts';
import { importDefinition } from '../../src/authoring/import.js';
import { startMinigame } from '../../src/minigames/shared/rules.js';
import { speedRun } from '../../src/minigames/speed-run/rules.js';

const random = (max: number) => Math.floor(Math.random() * max);
const geo = (change: Partial<GeoSettings>): GeoSettings => ({ ...MINIGAMES['where-in-the-world'].defaults, ...change });
const PLAYS = ['pin', 'flag', 'shape', 'compass', 'neighbours', 'hot-cold', 'paint'] as const;
const cases: [string, MinigameKey, MinigameSettings][] = [
  ...MINIGAME_KEYS.map((game): [string, MinigameKey, MinigameSettings] => [game, game, MINIGAMES[game].defaults]),
  ...PLAYS.map((play): [string, MinigameKey, MinigameSettings] => [`map: ${play}`, 'where-in-the-world', geo({ ...(play === 'pin' ? {} : { play }), draw: { pack: 'countries', count: 3, live: true } })]),
];

describe('difficulty', () => {
  it('every game\'s own standard is normal, and picking normal changes nothing', () => {
    for (const [name, game, settings] of cases) {
      if (!difficultiesOf(game, settings).length) continue;
      expect(difficultyOf(game, settings), name).toBe('normal');
      expect(withDifficulty(game, settings, 'normal'), name).toEqual(settings);
    }
  });
  it('each difficulty gives settings the game accepts, reads back as itself, and leads back to the standard', () => {
    for (const [name, game, settings] of cases) for (const level of difficultiesOf(game, settings)) {
      const next = withDifficulty(game, settings, level);
      expect(MinigameSettingsSchemas[game].safeParse(next).success, `${name} ${level}`).toBe(true);
      expect(difficultyOf(game, next), `${name} ${level}`).toBe(level);
      expect(withDifficulty(game, next, 'normal'), `${name} ${level}`).toEqual(settings);
    }
  });
  it('is not offered where there is nothing to make easier or harder', () => {
    for (const game of ['heads-or-tails', 'lucky-doors', 'red-or-black-roulette', 'majority', 'tap-race', 'reaction'] as const) expect(difficultiesOf(game, MINIGAMES[game].defaults)).toEqual([]);
    expect(difficultiesOf('speed-run', {})).toEqual(['normal', 'hard']);
    // Places picked by hand stay: only what the map shows changes, so there is no easy one.
    expect(difficultiesOf('where-in-the-world', geo({}))).toEqual(['normal', 'hard']);
  });
  it('a setting changed on its own makes it the author\'s own; the rest of the settings stays', () => {
    const own = { ...withDifficulty('hangman', { lives: 7, wordLanguage: 'nl' as const }, 'hard'), lives: 9 };
    expect(own).toEqual({ lives: 9, wordLanguage: 'nl', hardWords: true });
    expect(difficultyOf('hangman', own)).toBeNull();
    const map = withDifficulty('where-in-the-world', geo({ map: { canSwitch: false } }), 'hard') as GeoSettings;
    expect(map.map).toEqual({ canSwitch: false, see: 'coast' });
  });
  it('in the arcade only what differs from the standard is chosen, and it plays at that difficulty', () => {
    const games: [MinigameKey, Record<string, unknown>][] = [['hangman', { wordLanguage: 'de' }], ['stop-clock', {}], ['speed-run', {}], ['clap-beat', {}], ...PLAYS.map((play): [MinigameKey, Record<string, unknown>] => ['where-in-the-world', play === 'pin' ? {} : { play }])];
    for (const [game, chosen] of games) for (const level of DIFFICULTIES) {
      const now = arcadeSettings(game, { values: chosen as never })!.values as MinigameSettings;
      if (!difficultiesOf(game, now).includes(level)) continue;
      const next = chosenWithDifficulty(game, chosen, now, level); const played = arcadeSettings(game, { values: next as never })!.values as MinigameSettings;
      expect(difficultyOf(game, played), `${game} ${JSON.stringify(chosen)} ${level}`).toBe(level);
      expect(chosenWithDifficulty(game, next, played, 'normal')).toEqual(chosen);
    }
  });
  it('an imported game may say "difficulty"', () => {
    const definition = importDefinition(JSON.stringify({ title: 'T', scenes: [
      { id: 'a', type: 'minigame', question: 'Word', game: 'hangman', difficulty: 'hard', wordLanguage: 'nl', next: 'b' },
      { id: 'b', type: 'minigame', question: 'Coin', game: 'heads-or-tails', difficulty: 'hard' }] }));
    const stages = (definition as unknown as { nodes: { stages: { game?: string; settings?: unknown }[] }[] }).nodes.flatMap(node => node.stages);
    expect(parseMinigameSettings('hangman', stages.find(stage => stage.game === 'hangman')!.settings)).toEqual({ lives: 6, hardWords: true, wordLanguage: 'nl' });
    expect(stages.find(stage => stage.game === 'heads-or-tails')!.settings).toBeUndefined();
  });
});

describe('what hard adds', () => {
  it('Clap the beat: beats never overlap, end in time and, when hard, differ per round but not per screen', () => {
    for (const pace of ['easy', undefined, 'hard'] as const) for (let round = 0; round < 200; round++) {
      const beats = clapBeats(pace, 1_790_000_000_000 + round * 7919);
      expect(beats.at).toHaveLength(clapBeatCount(pace ? { pace } : {}));
      beats.at.forEach((at, index) => expect(at + beats.windowMs).toBeLessThan(beats.at[index + 1] ?? CLAP_END_MS + 1));
    }
    expect(clapBeats(undefined, 5).at).toEqual(CLAP_BEATS_MS);
    expect(clapBeats('hard', 1_790_000_000_000)).toEqual(clapBeats('hard', 1_790_000_000_000));
    expect(clapBeats('hard', 1_790_000_000_000).at).not.toEqual(clapBeats('hard', 1_790_000_060_000).at);
  });
  it('Speed run: every maze is a valid course with one way through, and the round is played on it', () => {
    for (let round = 0; round < 200; round++) {
      const course = mazeCourse(random);
      expect(MinigameSettingsSchemas['speed-run'].safeParse({ course }).success).toBe(true);
      // A tree: one opening fewer than there are open tiles, so no loops.
      const open = [...course.join('')].flatMap((tile, cell) => tile === '#' ? [] : [cell]);
      expect(open.reduce((sum, cell) => sum + raceOptions(course, cell).length, 0) / 2).toBe(open.length - 1);
    }
    const settings = { maze: true }; const run = startMinigame('speed-run', settings, new Date(), random);
    expect(run.course).toBeDefined(); expect(startMinigame('speed-run', {}, new Date(), random).course).toBeUndefined();
    expect(speedRun.options({ cell: SPEED_RUN_START, moves: 0 }, settings, run)).toEqual(raceOptions(run.course!, SPEED_RUN_START).map(move => move.direction));
    expect(speedRun.options({ cell: SPEED_RUN_FINISH, moves: 9 }, settings, run)).toBeNull();
  });
  it('Hangman: the harder words are playable as written, twice none, and drawn from their own list', () => {
    for (const [language, words] of Object.entries(HANGMAN_HARD_WORDS)) {
      expect(new Set(words).size, language).toBe(words.length);
      for (const word of words) { expect(HangmanWordSchema.parse(word)).toBe(word); expect(HANGMAN_WORDS[language as 'en']).not.toContain(word); }
      expect(words).toContain(startMinigame('hangman', { lives: 6, hardWords: true, wordLanguage: language as 'en' }, new Date(), random).hangmanWord);
    }
  });
});
