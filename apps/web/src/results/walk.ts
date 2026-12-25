import { useLayoutEffect, type RefObject } from 'react';

// Nothing jumps when the result comes (page 63): the faces of the question before it walk to their place in it.

interface Place { x: number; y: number; width: number; out: boolean }
/** A result this long after the question did not grow out of it (a drumroll or a winner's own screen came between). */
const TOGETHER_MS = 1500; const WALK_MS = 600;
let left: { at: number; places: Map<string, Place> } | null = null;

const faces = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-face]')];
/** Remembers where everybody stood when the question goes away. */
export function useWalkOut(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => { const element = root.current; if (!element) return; return () => { const places = new Map<string, Place>(); for (const face of faces(element)) { const { x, y, width } = face.getBoundingClientRect(); if (width) places.set(face.dataset['face']!, { x, y, width, out: face.classList.contains('is-out') }); } left = { at: performance.now(), places }; }; }, [root]);
}
const seconds = (value: string) => Math.max(0, ...value.split(',').map(part => parseFloat(part) * (part.trim().endsWith('ms') ? .001 : 1) || 0));
/** When a face comes in: the latest of everything around it that does. */
function arrives(face: HTMLElement, root: HTMLElement) { let latest = 0; for (let node: HTMLElement | null = face; node && node !== root; node = node.parentElement) if (node.matches('.res-in, .res-fade')) latest = Math.max(latest, seconds(getComputedStyle(node).animationDelay)); return latest * 1000; }
/**
 * A stand-in for each face walks from its old place to its new one, at the moment the result would bring it in, and then
 * gives way to the real one. `on`: the result moves (it was just revealed here, and movement is not turned off).
 */
export function useWalkIn(root: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const element = root.current; const from = left; left = null; if (!element || !on || !from || performance.now() - from.at > TOGETHER_MS) return;
    const all = faces(element).filter(face => from.places.has(face.dataset['face']!)); if (!all.length) return;
    const delays = all.map(face => arrives(face, element)); element.classList.add('is-measured'); const box = element.getBoundingClientRect(); const scale = box.width / (element.offsetWidth || box.width); const spots = all.map(face => face.getBoundingClientRect()); element.classList.remove('is-measured');
    const seen = new Set<string>(); const stops: (() => void)[] = [];
    all.forEach((face, index) => {
      const key = face.dataset['face']!; const to = spots[index]!; const start = from.places.get(key)!; if (seen.has(key) || !to.width) return; seen.add(key);
      const walker = face.cloneNode(true) as HTMLElement; walker.removeAttribute('data-face'); walker.classList.add('res-walker'); walker.setAttribute('aria-hidden', 'true'); Object.assign(walker.style, { left: `${(to.x - box.x) / scale}px`, top: `${(to.y - box.y) / scale}px`, width: `${to.width / scale}px`, height: `${to.height / scale}px`, transformOrigin: '0 0' }); element.append(walker); face.style.visibility = 'hidden';
      // Who lost only turns grey on the way: standing there grey would tell before the answer does.
      walker.classList.remove('is-out'); const grey = (out: boolean) => out ? { filter: 'grayscale(1)', opacity: .45 } : { filter: 'grayscale(0)', opacity: 1 };
      const walk = walker.animate([{ transform: `translate(${(start.x - to.x) / scale}px, ${(start.y - to.y) / scale}px) scale(${start.width / to.width})`, ...grey(start.out) }, { transform: 'none', ...grey(face.classList.contains('is-out')) }], { duration: WALK_MS, delay: delays[index]!, easing: 'cubic-bezier(.3, .8, .3, 1)', fill: 'both' });
      const done = () => { face.style.visibility = ''; walker.remove(); }; walk.onfinish = done; stops.push(() => { walk.onfinish = null; walk.cancel(); done(); });
    });
    return () => stops.forEach(stop => stop());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
