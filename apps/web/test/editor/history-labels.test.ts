import { expect, test, vi } from 'vitest';
import type { Snapshot } from '../../src/editor/live/document.js';
import { describeStep } from '../../src/editor/shell/history-labels.js';
import { readEditHistory } from '../../src/editor/shell/history-storage.js';

const before: Snapshot = {
  definition: { title: 'Quiz', formatVersion: 2, startNodeKey: 'card', edges: [], nodes: [{
    key: 'card', stages: [{ key: 'question', kind: 'collect', prompt: 'Name the song', durationMs: 20000,
      scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '10000' } }],
  }] },
  positions: {},
};
const edit = (fields: object): Snapshot => ({
  ...before, definition: { ...before.definition, nodes: [{
    key: 'card', stages: [{ ...before.definition.nodes[0]!.stages[0]!, ...fields }],
  }] },
});

test('labels what changed in a scene while keeping its question as context', () => {
  expect(describeStep(before, edit({ durationMs: 30000 }))).toBe('Changed time limit (20 s → 30 s) in “Name the song”');
  expect(describeStep(before, edit({ scoring: { kind: 'correct-choice', correctChoiceKey: 'b', awardMilli: '10000' } })))
    .toBe('Changed correct answer in “Name the song”');
  const music = { mode: 'play', track: { id: 'track', kind: 'audio' } };
  expect(describeStep(edit({ music }), edit({ music: { ...music, clip: { start: 4, fadeOut: 2 } } })))
    .toBe('Changed song trim and fades in “Name the song”');
});

test('relabels saved generic history entries from their snapshots', () => {
  const after = edit({ hostNotes: 'Wait for applause.' });
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ undo: [{ before, after, label: 'Changed “Name the song”', at: 1 }], redo: [] }) });
  try {
    expect(readEditHistory('owner', 'quiz').undo[0]).toMatchObject({ label: 'Changed host notes in “Name the song”', at: 1 });
  } finally { vi.unstubAllGlobals(); }
});
