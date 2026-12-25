import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HEAD_TO_HEAD_KEYS, MINIGAME_KEYS, type ArcadeGame } from '@party/contracts';
import texts from '../../src/i18n/texts.json' with { type: 'json' };
import { MAP_PRESETS, mapPresetSettings } from '../../src/editor/controls/map-presets.js';
import { HOW_KEYS, howItWorks, howKey, howSteps } from '../../src/minigames/shared/frame/how-steps.js';

const all = texts.texts as Record<string, Record<string, string>>; const languages = Object.keys(texts.languages);
const root = join(import.meta.dirname, '../../../..');
const pictures = join(root, 'apps/web/src/how-it-works/pictures');
/** The canvas's own list: names, words and the picture on each poster (and which of the style's answer colours). */
const board = (JSON.parse(readFileSync(join(root, 'docs/design/redesign/assets/how-to/how-to.json'), 'utf8')) as { key: string; name: string; line: string; steps: string[]; poster: number; answerColour: number }[])
  .filter(entry => entry.key !== 'draw-together');
const settingsOf = (key: string) => { const preset = key.split('.')[1]; return preset ? mapPresetSettings(preset as typeof MAP_PRESETS[number]) as unknown as Record<string, unknown> : undefined; };
const describeKey = (key: string) => howItWorks(key.split('.')[0] as ArcadeGame, settingsOf(key));

describe('how it works, one description per game (page 58)', () => {
  it('has one for every minigame, duel game, way to play the map, and Territory', () => {
    const games: ArcadeGame[] = [...MINIGAME_KEYS, ...HEAD_TO_HEAD_KEYS, 'territory'];
    for (const game of games) expect(HOW_KEYS, game).toContain(howKey(game, undefined));
    for (const preset of MAP_PRESETS) expect(howKey('where-in-the-world', mapPresetSettings(preset) as unknown as Record<string, unknown>)).toBe(`where-in-the-world.${preset}`);
    expect([...HOW_KEYS].sort()).toEqual(board.map(entry => entry.key).sort());
  });
  it('has its line and steps in every app language, three different steps, and a drawing for each', () => {
    for (const key of HOW_KEYS) {
      for (const language of languages) {
        const own = [`line.${key}`, ...[1, 2, 3].map(step => `step.${key}.${step}`)].map(id => all[`minigame-kit.${id}`]?.[language]);
        for (const text of own) expect(text, `${key} ${language}`).toBeTruthy();
        expect(new Set(own.slice(1)).size, `${key} ${language}`).toBe(3);
      }
      for (const step of [1, 2, 3]) expect(existsSync(join(pictures, `${key}-${step}.svg`)), `${key}-${step}`).toBe(true);
    }
  });
  it('says what the boards do', () => {
    for (const entry of board) {
      const how = describeKey(entry.key);
      expect({ name: how.name, line: how.line, steps: how.steps.map(step => step.text), poster: how.poster, answerColour: how.tint }, entry.key)
        .toEqual({ name: entry.name, line: entry.line, steps: entry.steps, poster: entry.poster, answerColour: entry.answerColour });
    }
  });
  it('never speaks of a pin in a map game without one', () => {
    for (const preset of ['flag', 'shape', 'compass', 'neighbours', 'hot-cold', 'paint', 'border']) {
      const how = describeKey(`where-in-the-world.${preset}`);
      for (const text of [how.line, ...how.steps.map(step => step.text)]) expect(text, preset).not.toMatch(/\bpin\b/i);
    }
  });
  it('follows the scene’s settings', () => {
    expect(howSteps('stop-clock', { targetMs: 7500 })[2]!.text).toBe('Stop at 7.50');
    expect(howItWorks('stop-clock', { targetMs: 7500 }).line).toBe('Stop at exactly 7.50.');
    expect(howSteps('rps', { firstTo: 4 })[2]!.text).toBe('First to 4 wins');
    expect(howSteps('country-duel', undefined)[2]!.text).toBe('First to 3 wins');
  });
  it('leaves out a step the rules make untrue', () => {
    expect(howSteps('where-in-the-world', { play: 'flag', rules: { near: 0 } }).map(step => step.picture)).toEqual([1, 2]);
    expect(howSteps('where-in-the-world', { play: 'shape', rules: { near: 300 } })).toHaveLength(3);
    expect(howSteps('where-in-the-world', { play: 'neighbours', rules: { wrongMs: 0 } }).map(step => step.picture)).toEqual([1, 2]);
  });
  it('does not send a phone to a shared screen that is not there', () => {
    expect(howSteps('count-the-dots', undefined, true)[0]!.text).toBe('Watch closely');
  });
});
