import { useEffect, useState, type RefObject } from 'react';
import type { CanvasItem } from './layout-reset.js';

/** Below this share of its own size a text counts as small on the screen (owner, 11 Dec 2026: “about 70 %”). */
export const SMALL_FIT = 0.7;

/**
 * The texts the shared-screen canvas had to shrink below SMALL_FIT to fit their boxes (presentation/fit-text.ts sets
 * their `--fit`). Each gets `data-small` on its frame for the amber mark; the answers of a question share one size,
 * so only the longest of them is marked and they are reported once, as `answers`.
 */
export function useSmallTexts(root: RefObject<HTMLElement | null>, on: boolean, watch: unknown): (CanvasItem | 'answers')[] {
  const [small, setSmall] = useState<(CanvasItem | 'answers')[]>([]);
  useEffect(() => {
    const element = root.current;
    if (!on || !element) { setSmall(current => current.length ? [] : current); return; }
    let frame = 0;
    const measure = () => {
      const found: (CanvasItem | 'answers')[] = [];
      const marked = new Set<Element>();
      let longestAnswer: { frame: Element; length: number } | undefined;
      for (const box of element.querySelectorAll<HTMLElement>('.scene-canvas .tv-screen [data-fit-text]')) {
        const fit = Number(box.style.getPropertyValue('--fit') || 1);
        if (!(fit < SMALL_FIT) || !box.clientWidth || box.closest('[data-spacer]')) continue;
        const answer = box.closest<HTMLElement>('[data-canvas-answer-key]');
        if (answer) {
          const length = (answer.textContent ?? '').length;
          if (!longestAnswer || length > longestAnswer.frame.textContent!.length) longestAnswer = { frame: answer, length };
          if (!found.includes('answers')) found.push('answers');
          continue;
        }
        const text = box.closest<HTMLElement>('[data-text-box-key]');
        const key = text?.dataset['textBoxKey'] as CanvasItem | undefined;
        if (!key || found.includes(key)) continue;
        found.push(key);
        marked.add(text!.closest('.canvas-box-frame') ?? text!);
      }
      if (longestAnswer) marked.add(longestAnswer.frame);
      for (const frame of element.querySelectorAll('[data-small]')) if (!marked.has(frame)) frame.removeAttribute('data-small');
      for (const frame of marked) frame.setAttribute('data-small', '');
      setSmall(current => current.length === found.length && current.every((item, index) => item === found[index]) ? current : found);
    };
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    // fit-text writes `--fit` into a box's style: every change of it (and every new box) comes through here.
    const changes = new MutationObserver(later);
    changes.observe(element, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
    later();
    return () => { cancelAnimationFrame(frame); changes.disconnect(); for (const frame of element.querySelectorAll('[data-small]')) frame.removeAttribute('data-small'); };
  }, [root, on, watch]);
  return small;
}
