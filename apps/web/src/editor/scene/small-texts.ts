import { useEffect, useState, type RefObject } from 'react';
import type { CanvasItem } from './layout-reset.js';
import { runsOffSlide } from './fields/text-measure.js';

/** Below this share of its own size a text counts as small on the screen (owner, 11 Dec 2026: “about 70 %”). */
export const SMALL_FIT = 0.7;

/**
 * The texts the shared-screen canvas had to shrink below SMALL_FIT to fit their boxes (presentation/fit-text.ts sets
 * their `--fit`). Each gets `data-small` on its frame for the amber mark; the answers of a question share one size,
 * so only the longest of them is marked and they are reported once, as `answers`. `off`: the texts with letters past the
 * slide's edge, which the room cuts off (`answers` for any of the answers); they get the same mark, and are not also reported as small.
 */
export function useSmallTexts(root: RefObject<HTMLElement | null>, on: boolean, watch: unknown): { small: (CanvasItem | 'answers')[]; off: (CanvasItem | 'answers')[] } {
  const [small, setSmall] = useState<(CanvasItem | 'answers')[]>([]);
  const [off, setOff] = useState<(CanvasItem | 'answers')[]>([]);
  useEffect(() => {
    const element = root.current;
    if (!on || !element) { setSmall(current => current.length ? [] : current); setOff(current => current.length ? [] : current); return; }
    let frame = 0;
    const measure = () => {
      // Said once it is dropped, not on the way.
      if (element.querySelector('.scene-canvas [data-dragging]')) return;
      const found: (CanvasItem | 'answers')[] = [];
      const outside: (CanvasItem | 'answers')[] = [];
      const marked = new Set<Element>();
      for (const text of element.querySelectorAll<HTMLElement>('.scene-canvas .tv-screen .canvas-box-frame[data-text-box-key]')) {
        if (text.closest('[data-spacer]') || !runsOffSlide(text)) continue;
        outside.push(text.dataset['textBoxKey'] as CanvasItem); marked.add(text);
      }
      for (const answer of element.querySelectorAll<HTMLElement>('.scene-canvas .tv-screen [data-canvas-answer-key]')) {
        if (answer.closest('[data-spacer]') || !runsOffSlide(answer)) continue;
        if (!outside.includes('answers')) outside.push('answers');
        marked.add(answer);
      }
      let longestAnswer: { frame: Element; length: number } | undefined;
      for (const box of element.querySelectorAll<HTMLElement>('.scene-canvas .tv-screen [data-fit-text]')) {
        const fit = Number(box.style.getPropertyValue('--fit') || 1);
        if (!(fit < SMALL_FIT) || !box.clientWidth || box.closest('[data-spacer]')) continue;
        const answer = box.closest<HTMLElement>('[data-canvas-answer-key]');
        if (answer) {
          const length = (answer.textContent ?? '').length;
          if (!longestAnswer || length > longestAnswer.frame.textContent!.length) longestAnswer = { frame: answer, length };
          if (!outside.includes('answers') && !found.includes('answers')) found.push('answers');
          continue;
        }
        const text = box.closest<HTMLElement>('[data-text-box-key]');
        const key = text?.dataset['textBoxKey'] as CanvasItem | undefined;
        if (!key || found.includes(key) || outside.includes(key)) continue;
        found.push(key);
        marked.add(text!.closest('.canvas-box-frame') ?? text!);
      }
      if (longestAnswer) marked.add(longestAnswer.frame);
      for (const frame of element.querySelectorAll('[data-small]')) if (!marked.has(frame)) frame.removeAttribute('data-small');
      for (const frame of marked) frame.setAttribute('data-small', '');
      setSmall(current => current.length === found.length && current.every((item, index) => item === found[index]) ? current : found);
      setOff(current => current.join() === outside.join() ? current : outside);
    };
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    // fit-text writes `--fit` into a box's style: every change of it (and every new box) comes through here.
    const changes = new MutationObserver(later);
    changes.observe(element, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'class', 'data-text', 'data-dragging'] });
    later();
    return () => { cancelAnimationFrame(frame); changes.disconnect(); for (const frame of element.querySelectorAll('[data-small]')) frame.removeAttribute('data-small'); };
  }, [root, on, watch]);
  return { small, off };
}
