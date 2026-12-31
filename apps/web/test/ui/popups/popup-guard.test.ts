import { describe, expect, it, vi } from 'vitest';
import { popupGuard } from '../../../src/ui/popups/popup-guard.js';

type Selector = { tag?: string; classes?: string[]; attrs?: Record<string, string>; box?: [number, number, number, number]; children?: Node[] };
/** Just enough of an element for the guard (there is no DOM in these tests): the selectors it uses, a box and its place in the page. */
class Node extends EventTarget {
  parent: Node | null = null; children: Node[]; click = vi.fn(); close = vi.fn();
  constructor(readonly is: Selector) { super(); this.children = is.children ?? []; for (const child of this.children) child.parent = this; }
  matches(list: string): boolean {
    return list.split(', ').some(selector => {
      if (selector === 'dialog' || selector === 'dialog:modal') return this.is.tag === 'dialog';
      if (selector.startsWith('.')) return this.is.classes?.includes(selector.slice(1)) ?? false;
      const [, name, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector) ?? []; if (!name) throw new Error(`Unknown selector ${selector}`);
      const own = this.is.attrs?.[name]; return own !== undefined && (value === undefined || own === value);
    });
  }
  querySelectorAll(list: string): Node[] { return this.children.flatMap(child => [...(child.matches(list) ? [child] : []), ...child.querySelectorAll(list)]); }
  querySelector(list: string): Node | null { return this.querySelectorAll(list)[0] ?? null; }
  closest(list: string): Node | null { return this.matches(list) ? this : this.parent?.closest(list) ?? null; }
  get nextElementSibling(): Node | null { const all = this.parent?.children ?? []; return all[all.indexOf(this) + 1] ?? null; }
  getBoundingClientRect() { const [left, top, right, bottom] = this.is.box ?? [100, 100, 200, 200]; return { left, top, right, bottom }; }
}
const node = (is: Selector = {}) => new Node(is);
const OUT = [10, 10] as const; const IN = [150, 150] as const;

function setup(...children: Node[]) {
  const page = node({ children }); const ask = vi.fn(); const guard = popupGuard(page as never, ask);
  const event = (target: Node, [clientX, clientY]: readonly [number, number], detail = 1) => ({ target, clientX, clientY, detail, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() });
  const down = (target: Node, at: readonly [number, number]) => { const sent = event(target, at); guard.pointerdown(sent as never); return sent; };
  const click = (target: Node, at: readonly [number, number], detail = 1) => { const sent = event(target, at, detail); guard.click(sent as never); return sent; };
  const key = (target: Node, name = 'Escape') => { const sent = { target, key: name, defaultPrevented: false, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() }; guard.keydown(sent as never); return sent; };
  return { ask, guard, down, click, key };
}
const dialog = (is: Selector = {}) => { const made = node({ tag: 'dialog', ...is }); const cancelled = vi.fn((event: Event) => event.preventDefault()); made.addEventListener('cancel', cancelled); return { made, cancelled }; };
const card = (is: Selector = {}) => node({ ...is, attrs: { 'aria-modal': 'true', ...is.attrs } });

describe('a press outside a popup', () => {
  it('asks a browser dialog to close, and the press goes no further', () => {
    const { made, cancelled } = dialog(); const { down, click, ask } = setup(made);
    expect(down(made, OUT).stopImmediatePropagation).toHaveBeenCalled(); expect(cancelled).not.toHaveBeenCalled();
    expect(click(made, OUT).stopImmediatePropagation).toHaveBeenCalled();
    expect(cancelled).toHaveBeenCalledTimes(1); expect(made.close).not.toHaveBeenCalled(); expect(ask).not.toHaveBeenCalled();
  });

  it('closes a dialog that does not answer the request itself', () => {
    const made = node({ tag: 'dialog' }); const { down, click } = setup(made);
    down(made, OUT); click(made, OUT); expect(made.close).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the press started inside, as when selecting text', () => {
    const field = node(); const { made, cancelled } = dialog({ attrs: { 'data-unsaved': '' }, children: [field] }); const { down, click, ask } = setup(made);
    down(field, IN); click(made, OUT); expect(cancelled).not.toHaveBeenCalled(); expect(ask).not.toHaveBeenCalled();
  });

  it('leaves a scrim to its own handler, and swallows the click that lands on the app once the press has closed it', () => {
    const scrim = node({ children: [card()] }); const app = node(); const { down, click } = setup(app, scrim);
    expect(down(scrim, OUT).stopImmediatePropagation).not.toHaveBeenCalled();
    expect(click(app, OUT).stopImmediatePropagation).toHaveBeenCalled();
    // The next press on the app is an ordinary one again.
    down(app, OUT); expect(click(app, OUT).stopImmediatePropagation).not.toHaveBeenCalled();
  });

  it('never blocks a button pressed from the keyboard after a press that gave no click', () => {
    const scrim = node({ children: [card()] }); const app = node(); const { down, click } = setup(app, scrim);
    down(scrim, OUT); expect(click(app, [0, 0], 0).stopImmediatePropagation).not.toHaveBeenCalled();
  });

  it('leaves what fills the screen alone: a break, the pool table', () => {
    const overlay = card({ box: [0, 0, 1000, 800] }); const { made, cancelled } = dialog({ box: [0, 0, 1000, 800] }); const { down, click } = setup(overlay, made);
    for (const target of [overlay, made]) { down(target, OUT); expect(click(target, OUT).stopImmediatePropagation).not.toHaveBeenCalled(); }
    expect(cancelled).not.toHaveBeenCalled();
  });

  it('closes a full-screen picture on its own empty space', () => {
    const close = node({ attrs: { 'data-popup-close': '' } }); const viewer = card({ box: [0, 0, 1000, 800], children: [close] }); viewer.is.attrs!['data-popup-backdrop'] = '';
    // It has no outside, but its own background counts as one.
    const { down, click } = setup(viewer); down(viewer, OUT); click(viewer, OUT); expect(close.click).toHaveBeenCalledTimes(1);
  });
});

describe('a popup with unsaved work', () => {
  it('asks instead of closing, whichever way it is dimmed', () => {
    const { made, cancelled } = dialog({ children: [node({ attrs: { 'data-unsaved': '' } })] });
    const dirty = card({ attrs: { 'data-unsaved': '' } }); const scrim = node({ children: [dirty] });
    const layer = node({ classes: ['panel-outside'] }); const panel = node({ attrs: { 'data-popup': '', 'data-unsaved': '' } });
    const { down, click, ask } = setup(made, scrim, layer, panel);
    for (const [target, popup] of [[made, made], [scrim, dirty], [layer, panel]] as const) {
      expect(down(target, OUT).stopImmediatePropagation).toHaveBeenCalled(); expect(click(target, OUT).stopImmediatePropagation).toHaveBeenCalled(); expect(ask).toHaveBeenLastCalledWith(popup);
    }
    expect(cancelled).not.toHaveBeenCalled();
  });

  it('first shuts the part that is open in it', () => {
    const { made, cancelled } = dialog({ attrs: { 'data-unsaved': '' }, children: [node({ attrs: { 'data-popup-step': '' } })] }); const { down, click, ask } = setup(made);
    down(made, OUT); click(made, OUT); expect(cancelled).toHaveBeenCalledTimes(1); expect(ask).not.toHaveBeenCalled();
  });

  it('asks on Escape, for the popup on top only', () => {
    const field = node(); const clean = card({ children: [field] }); const under = card({ attrs: { 'data-unsaved': '' } }); const { key, ask } = setup(under, clean);
    expect(key(field).stopImmediatePropagation).not.toHaveBeenCalled(); expect(ask).not.toHaveBeenCalled();
    expect(key(under).preventDefault).toHaveBeenCalled(); expect(ask).toHaveBeenCalledWith(under);
  });

  it('lets an open list in it have its Escape', () => {
    const list = node({ attrs: { 'aria-expanded': 'true' } }); const { key, ask } = setup(card({ attrs: { 'data-unsaved': '' }, children: [list] }));
    key(list); expect(ask).not.toHaveBeenCalled();
  });

  it('asks when the browser wants to close it (Back on a phone), but not for a file field’s own cancel', () => {
    const file = node(); const { made } = dialog({ attrs: { 'data-unsaved': '' }, children: [file] }); const { guard, ask } = setup(made);
    const cancel = (target: Node) => { const sent = { target, isTrusted: true, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() }; guard.cancel(sent as never); return sent; };
    cancel(file); expect(ask).not.toHaveBeenCalled(); expect(cancel(made).preventDefault).toHaveBeenCalled(); expect(ask).toHaveBeenCalledWith(made);
  });

  it('closes without asking again once “Don’t save” is chosen', () => {
    const { made, cancelled } = dialog({ attrs: { 'data-unsaved': '' } }); const close = node({ attrs: { 'data-popup-close': '' } }); const panel = card({ attrs: { 'data-unsaved': '' }, children: [close] });
    const { guard, ask } = setup(made, panel); guard.leave(made as never); guard.leave(panel as never);
    expect(cancelled).toHaveBeenCalledTimes(1); expect(close.click).toHaveBeenCalledTimes(1); expect(ask).not.toHaveBeenCalled();
  });

  it('keeps keys from the popup and the shortcuts while it asks; Escape goes back to editing', () => {
    const { made: question, cancelled } = dialog({ classes: ['unsaved-ask'] }); const dirty = card({ attrs: { 'data-unsaved': '' } }); const { key, ask } = setup(dirty, question);
    expect(key(question, 'Delete').stopImmediatePropagation).toHaveBeenCalled(); expect(cancelled).not.toHaveBeenCalled();
    key(question); expect(cancelled).toHaveBeenCalledTimes(1); expect(ask).not.toHaveBeenCalled();
  });
});

it('stands aside while the feedback form points at something', () => {
  const { made, cancelled } = dialog(); const { down, click } = setup(made, node({ classes: ['feedback-picker-bar'] }));
  down(made, OUT); click(made, OUT); expect(cancelled).not.toHaveBeenCalled();
});
