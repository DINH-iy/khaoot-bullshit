import { describe, expect, it } from 'vitest';
import { hostPhoneMay } from '@party/contracts';

describe('a player’s phone with the host controls', () => {
  it('may go on in Draw together, but never judge, swap ideas or act as another player through it', () => {
    for (const action of ['next', 'answer']) expect(hostPhoneMay({ type: 'together.act', action })).toBe(true);
    for (const action of ['verdict', 'ideas', 'replay', 'pick', 'guess', undefined]) expect(hostPhoneMay({ type: 'together.act', action })).toBe(false);
  });
  it('keeps what it could do before, and nothing outside the list', () => {
    expect(hostPhoneMay({ type: 'stage.advance' })).toBe(true); expect(hostPhoneMay({ type: 'submission.submit' })).toBe(false); expect(hostPhoneMay({})).toBe(false);
  });
});
