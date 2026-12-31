import { describe, expect, it } from 'vitest';
import { FINALE_STATS } from '@party/contracts';
import { endScreenEdits } from '../../src/editor/end-screen/edits.js';
import { sampleEnd } from '../../src/editor/end-screen/preview.js';
import type { Definition } from '../../src/editor/model.js';

const game = (finale?: object) => ({ formatVersion: 2, title: 'Friday', startNodeKey: 'a', nodes: [], edges: [], ...(finale ? { finale } : {}) }) as unknown as Definition;
/** What the game keeps after an edit. */
const after = (finale: object | undefined, edit: (edits: ReturnType<typeof endScreenEdits>) => void) => { let next = game(finale); edit(endScreenEdits(next, changed => { next = changed; })); return next['finale']; };

describe('the end screen of a game', () => {
  it('stores only what is not the standard', () => {
    expect(after({ title: 'Heroes' }, edits => edits.setLook({ title: undefined }))).toBeUndefined();
    expect(after(undefined, edits => edits.setLook({ confetti: false }))).toEqual({ confetti: false });
    expect(after({ confetti: false, dip: false }, edits => edits.setLook({ confetti: undefined }))).toEqual({ dip: false });
    expect(after({ auto: false, seconds: 9 }, edits => edits.setPace({ auto: true, seconds: 6 }))).toEqual({});
  });
  it('keeps the title, picture, music and pace when the awards change, and the awards when the pace does', () => {
    const own = { title: 'Heroes', picture: { id: 'p', kind: 'image' }, music: 'quiet', dip: false, auto: false, seconds: 9 };
    expect(after(own, edits => edits.setAwards([{ rule: 'winner' }]))).toEqual({ ...own, awards: [{ rule: 'winner' }] });
    expect(after({ ...own, stats: ['winner', 'fastest'] }, edits => edits.setPace({ seconds: 12 }))).toEqual({ ...own, seconds: 12, stats: ['winner', 'fastest'] });
  });
  it('shows an old list of statistics, and the standard one, as awards', () => {
    expect(endScreenEdits(game({ stats: ['fastest'] }), () => {}).awards).toEqual([{ rule: 'fastest' }]);
    expect(endScreenEdits(game(), () => {}).awards.map(award => award.rule)).toEqual([...FINALE_STATS]);
  });
  it('fills the made-up room with this game\'s awards and look, on the chosen award', () => {
    const definition = game({ title: 'Heroes', confetti: false, awards: [{ rule: 'winner' }, { rule: 'fastest', title: 'Quick Nick' }] });
    const state = sampleEnd(definition, endScreenEdits(definition, () => {}), 1, 'display');
    expect(state.view.awards?.map(slide => slide.title ?? slide.stat)).toEqual(['winner', 'Quick Nick']);
    expect(state.view.finaleLook).toEqual({ title: 'Heroes', confetti: false }); expect(state.settings.awardStep?.at).toBe(1);
  });
});
