import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CardsScreenPreview, samplePicture } from '../../src/editor/scene/moment-preview.js';
import { ResultPreview } from '../../src/editor/scene/result-preview.js';

// The owner (26 Dec 2026): pressing Reveal under a drawing scene with one card at a time crashed the editor.
describe('Reveal on the canvas of a round of drawings or uploads', () => {
  for (const kind of ['drawing', 'media']) {
    it(`draws a ${kind} round one card at a time, by hand and on a timer`, () => {
      for (const resultCards of ['manual', 5]) expect(renderToString(createElement(CardsScreenPreview, { stage: { kind: 'collect', prompt: 'Draw', input: { kind }, resultCards }, gameTitle: 'Game' })), String(resultCards)).toContain('so-card');
    });
    it(`draws a ${kind} round all together`, () => {
      expect(renderToString(createElement(ResultPreview, { stage: { kind: 'collect', input: { kind }, scoring: { kind: 'none' } }, prompt: 'Draw', gameTitle: 'Game', picture: samplePicture(kind === 'drawing') }))).toContain('res-');
    });
  }
});
