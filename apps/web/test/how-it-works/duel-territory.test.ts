import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import data from '../../src/i18n/texts.json' with { type: 'json' };
import { chooseLanguage, setLanguageLoader, type Language } from '../../src/i18n/language.js';
import { addTranslations } from '../../src/i18n/texts.js';
import { longText } from '../../src/how-it-works/long-text.js';
import { explainedGame, howSeconds, howShown } from '../../src/how-it-works/shown.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const all = data.texts as Record<string, Record<string, string>>;
const speak = async (language: Language) => { addTranslations(language, Object.fromEntries(Object.entries(all).flatMap(([key, own]) => own[language] ? [[key, own[language]!]] : []))); await chooseLanguage(language); };
setLanguageLoader(() => Promise.resolve());
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
afterEach(async () => { await chooseLanguage('en'); });

const explain = { text: null, readyIds: [], auto: true, readyMs: 15_000 };
const duel = (contest: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ explain, minigame: null, timerMs: 20_000,
  duel: { duelistIds: null, pick: 'random', betMilli: '500000', placesMilli: ['1000000', '250000'], contest: { kind: 'game', view: null, ...contest }, ...extra } }) as unknown as Stage;
const territory = (settings: Record<string, unknown> = {}) => ({ explain: { ...explain, territory: { who: 'best', battles: true, region: 200, ...settings } }, duel: null, timerMs: 10_000,
  minigame: { game: 'tap-race', settings: {} } }) as unknown as Stage;
const room = (texts?: Record<string, string>) => ({ displayConnected: true, view: { presentation: { texts } } }) as unknown as RoomSnapshot;
const t = (key: string) => key;

describe('how a duel works', () => {
  it('explains the duel’s own game with the scene’s first-to, and no seconds of play', () => {
    const stage = duel({ game: 'rps', firstTo: 3 });
    expect(explainedGame(stage)).toEqual({ game: 'rps', settings: { firstTo: 3 } });
    expect(howShown(room(), stage)).not.toBeNull(); expect(howSeconds(stage)).toBeNull();
    expect(explainedGame(duel({ kind: 'host', game: undefined }))).toBeNull();
  });
  it('says in words who bets and what everything pays, and leaves out what pays nothing', () => {
    const text = longText(t, duel({ game: 'rps', firstTo: 3 }));
    expect(text).toContain('everyone else bets'); expect(text).toMatch(/winner: 1,?000/); expect(text).toContain('250'); expect(text).toContain('500'); expect(text).toContain('3');
    expect(longText(t, duel({ game: 'chess' }, { betMilli: '0', placesMilli: ['1000000'] }))).not.toMatch(/250|500/);
    expect(longText(t, duel({ game: 'eight-ball' }, { pick: 'teams', betMilli: '0' }))).not.toContain('bets on');
  });
  it('names the country duel’s own number of points in every app language', async () => {
    for (const language of Object.keys(data.languages) as Language[]) {
      await speak(language); const three = longText(t, duel({ game: 'country-duel', firstTo: 3 })); const five = longText(t, duel({ game: 'country-duel', firstTo: 5 }));
      expect(three, language).not.toBe(five); expect(five, language).toMatch(/\b5\b/); expect(five, language).not.toMatch(/\{\w+\}/);
    }
  });
});

describe('how Territory works', () => {
  it('comes instead of the round’s own game, also when the maker wrote that game’s how to play', () => {
    expect(explainedGame(territory())).toMatchObject({ game: 'territory' }); expect(howSeconds(territory())).toBeNull();
    expect(howShown(room({ 'howToPlay.tap-race': 'Mine' }), territory())!.steps).toHaveLength(3);
    // With every team in turn nobody has to win a round first.
    expect(howShown(room(), territory({ who: 'turns' }))!.steps).toHaveLength(2);
  });
  it('tells the game’s own rules, in every app language', async () => {
    for (const language of Object.keys(data.languages) as Language[]) {
      await speak(language); const texts = [territory(), territory({ who: 'turns' }), territory({ battles: false }), territory({ region: 0 })].map(stage => longText(t, stage));
      expect(new Set(texts).size, language).toBe(4); expect(texts[0], language).toContain('200'); expect(texts[3], language).not.toMatch(/\d|\{/);
    }
  });
});
