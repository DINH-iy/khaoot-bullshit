import { describe, expect, it } from 'vitest';
import { gameOutline } from '../../src/editor/shell/game-outline.js';
import type { Definition } from '../../src/editor/model.js';

const quiz = (key: string, prompt: string, right: string) => ({ key, kind: 'collect', prompt, durationMs: 20_000,
  input: { kind: 'choice', options: [{ key: 'rome', label: 'Rome' }, { key: 'paris', label: 'Paris' }] },
  scoring: { kind: 'correct-choice', correctChoiceKey: right, awardMilli: '10000' } });
const game: Definition = { formatVersion: 2, title: 'Friday Night Chaos', startNodeKey: 'welcome', nodes: [
  { key: 'welcome', stages: [{ key: 'main', kind: 'info', title: 'Welcome!', prompt: 'Grab a phone.', durationMs: null }] },
  { key: 'warmup', stages: [quiz('one', 'Capital of France?', 'paris'), quiz('two', 'Capital of Italy?', 'rome')] },
  { key: 'choose', stages: [{ key: 'main', kind: 'route', prompt: 'Where next?', durationMs: null, decide: { method: 'random' },
    options: [{ key: 'music', label: 'Music' }, { key: 'sport', label: 'Sport' }] }] },
], edges: [{ key: 'a', from: 'welcome', to: 'warmup' }, { key: 'b', from: 'warmup', to: 'choose' }, { key: 'c', from: 'choose', to: 'welcome', option: 'music' }] };

describe('the game as a readable outline (Download .txt)', () => {
  it('lists every scene with its questions, the right answer, time, points, how a route is decided and where it goes', () => {
    expect(gameOutline(game)).toBe([
      'GAME “Friday Night Chaos”', 'starts at: welcome', '',
      'SCENE welcome · Info', '  title: Welcome!', '    text: Grab a phone.', '  next: warmup', '',
      'SCENE warmup · Quiz (2 questions)', '  Q1 Capital of France?', '     A Rome · B Paris ✓', '     time 20 s · points 10',
      '  Q2 Capital of Italy?', '     A Rome ✓ · B Paris', '     time 20 s · points 10', '  next: choose', '',
      'SCENE choose · Party choice', '  Where next?', '    decided by: picked at random', '  route “Music” → welcome', '',
    ].join('\n'));
  });
  it('says where the game ends', () => {
    expect(gameOutline({ ...game, edges: [] })).toContain('SCENE choose · Party choice\n  Where next?\n    decided by: picked at random\n  next: (end of the game)');
  });
});
