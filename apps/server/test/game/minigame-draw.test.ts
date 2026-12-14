import { describe, expect, it } from 'vitest';
import { parseDefinition } from '../../src/game/definition.js';
import { routeGames } from '../../src/game/minigame-draw.js';

describe('a route draw’s cards', () => {
  it('show the minigame each route starts with, and a plain card for anything else', () => {
    const definition = parseDefinition({ formatVersion: 2, title: 'Draw', startNodeKey: 'draw',
      nodes: [
        { key: 'draw', stages: [{ key: 'main', kind: 'route', prompt: 'Which one?', durationMs: null, decide: { method: 'draw' }, options: [{ key: 'tap', label: 'Tap race' }, { key: 'chat', label: 'A chat' }, { key: 'mix', label: 'Mixed' }] }] },
        { key: 'tap', stages: [{ key: 'main', kind: 'minigame', prompt: 'Tap!', game: 'tap-race', durationMs: 10_000 }] },
        { key: 'chat', stages: [{ key: 'main', kind: 'info', title: 'Chat', prompt: 'Talk', durationMs: null }] },
        { key: 'mix', stages: [{ key: 'main', kind: 'minigame', prompt: 'One of two', game: 'reaction', durationMs: 10_000, draw: [{ game: 'reaction' }, { game: 'stop-clock' }] }] },
      ],
      edges: [{ key: 'a', from: 'draw', to: 'tap', option: 'tap' }, { key: 'b', from: 'draw', to: 'chat', option: 'chat' }, { key: 'c', from: 'draw', to: 'mix', option: 'mix' }],
    });
    expect(routeGames(definition, 'draw', [{ key: 'tap' }, { key: 'chat' }, { key: 'mix' }])).toEqual(['tap-race', null, null]);
  });
});
