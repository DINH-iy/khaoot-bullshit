import type { NextSceneKey } from '@party/contracts';

/**
 * The twelve animations to the next scene (canvas page 66), as movements of named parts: `old` and `new` are the two
 * screens, the others are drawn in decor.tsx. Times are the boards' (a loop of 100, of which `WINDOWS` says which part
 * is the animation itself); places are shares of the screen, so the same numbers move the room's screen and a small
 * picture. Only transform, translate, opacity and clip-path move.
 */
export const WINDOWS: Record<NextSceneKey, readonly [number, number]> = {
  walk: [36, 64], page: [38, 62], film: [32, 72], soft: [38, 62], closeup: [34, 66], lift: [34, 66], dive: [34, 69], slam: [36, 60], stripes: [38, 67], shapes: [33, 66], paint: [33, 68], bus: [30, 70],
};
/** Where the still pictures of the choices stand (board TA). */
export const STILLS: Record<NextSceneKey, number> = { walk: 50, page: 50.5, film: 50.5, soft: 50.5, closeup: 42, lift: 50.5, dive: 60, slam: 42, stripes: 60, shapes: 42, paint: 42, bus: 50.5 };

export interface Track { part: string; frames: Keyframe[] }
type Point = readonly [at: number, style: Record<string, string | number>];
const pct = (value: number, of: number) => `${Math.round(value / of * 1e5) / 1e3}%`;
const x = (px: number) => pct(px, 1440); const y = (px: number) => pct(px, 810);

/** Points of the boards' loop as keyframes of the animation, held before the first and after the last. */
function track(part: string, window: readonly [number, number], easing: string, points: readonly Point[], late = 0): Track {
  const at = (value: number) => Math.min(1, Math.max(0, (value + late - window[0]) / (window[1] - window[0])));
  const frames: Keyframe[] = points.map(([time, style]) => ({ ...style, offset: at(time), easing }));
  if (frames[0]!.offset! > 0) frames.unshift({ ...points[0]![1], offset: 0, easing });
  if (frames.at(-1)!.offset! < 1) frames.push({ ...points.at(-1)![1], offset: 1, easing });
  return { part, frames };
}
const step = (part: string, window: readonly [number, number], before: number, after: number, at = 50) => track(part, window, 'linear', [[at, { opacity: before }], [at, { opacity: after }]]);
/** What covers the screen hides the change: the old screen gives way to the new one halfway. */
const swap = (window: readonly [number, number]) => [step('old', window, 1, 0), step('new', window, 0, 1)];
/** The players come in quickly at the start and leave at the end, over the last bit of the way. */
const FACES: Track = { part: 'faces', frames: [{ opacity: 0, offset: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.88 }, { opacity: 0, offset: 1 }] };

/** `flip`: the other side, or from above; `focus`: the middle of the face the close-up closes on, in board units. */
export function tracksOf(key: NextSceneKey, { flip = false, focus = [435, 705] }: { flip?: boolean; focus?: readonly [number, number] } = {}): Track[] {
  const window = WINDOWS[key]; const side = flip ? 1 : -1; const move = (part: string, easing: string, points: readonly Point[], late = 0) => track(part, window, easing, points, late);
  switch (key) {
    case 'walk': { const cam = 'cubic-bezier(.6,0,.2,1)'; const go = (part: string, from: number, to: number) => move(part, cam, [[36, { transform: `translateX(${from}%)` }], [64, { transform: `translateX(${to}%)` }]]);
      return [go('old', 0, 100 * side), go('new', -100 * side, 0), go('ground', 0, 50 * side), FACES]; }
    case 'page': return [move('old', 'cubic-bezier(.6,0,.3,1)', [[38, { transform: 'none' }], [62, { transform: 'translateX(-104%) rotate(-7deg)' }]]), FACES];
    case 'film': { const strip = 'cubic-bezier(.6,0,.3,1)'; const far = 1560 / 14.4;
      const go = (part: string, from: number) => move(part, strip, [[32, { transform: `scale(1) translateX(${from}%)` }], [42, { transform: `scale(.62) translateX(${from}%)` }], [46, { transform: `scale(.62) translateX(${from}%)` }],
        [58, { transform: `scale(.62) translateX(${from + far * side}%)` }], [62, { transform: `scale(.62) translateX(${from + far * side}%)` }], [72, { transform: `scale(1) translateX(${from + far * side}%)` }]]);
      return [go('old', 0), go('new', -far * side), go('faces-old', 0), go('faces-new', -far * side), FACES]; }
    case 'soft': return [move('new', 'ease-in-out', [[38, { opacity: 0 }], [62, { opacity: 1 }]]), FACES];
    case 'closeup': { const spot = `${x(focus[0])} ${y(focus[1])}`; const open = `circle(${pct(1500, Math.hypot(1440, 810) / Math.SQRT2)} at ${spot})`; const shut = `circle(0% at ${spot})`;
      const close = (part: string) => move(part, 'ease-in-out', [[34, { clipPath: open }], [47, { clipPath: shut }]]); const grow = (part: string) => move(part, 'ease-in-out', [[53, { clipPath: shut }], [66, { clipPath: open }]]);
      return [close('old'), grow('new'), close('faces-old'), grow('faces-new'), FACES, { ...FACES, part: 'focus' }]; }
    case 'lift': { const door = (part: string, away: number) => move(part, 'cubic-bezier(.6,0,.2,1)', [[34, { transform: `translateX(${away}%)` }], [45, { transform: 'none' }], [55, { transform: 'none' }], [66, { transform: `translateX(${away}%)` }]]);
      return [...swap(window), door('door-left', -101), door('door-right', 101),
        move('number', 'ease-out', [[44, { opacity: 0, transform: 'translateY(60px)' }], [47, { opacity: 1, transform: 'none' }], [54, { opacity: 1, transform: 'none' }], [57, { opacity: 0, transform: 'translateY(-60px)' }]]), FACES]; }
    case 'dive': { const easing = 'cubic-bezier(.6,0,.3,1)'; const lean = -40 * (flip ? -1 : 1);
      return [...swap(window), move('tile', easing, [[34, { transform: `scale(0) rotate(${lean}deg)`, opacity: 1 }], [49, { transform: 'scale(9) rotate(0deg)', opacity: 1 }], [51, { transform: 'scale(9) rotate(0deg)', opacity: 1 }],
        [66, { transform: 'scale(1) rotate(0deg)', opacity: 1 }], [69, { transform: 'scale(1) rotate(0deg)', opacity: 0 }]]), FACES]; }
    case 'slam': { const lean = flip ? -1 : 1; const shake = (part: string) => move(part, 'linear', [[49, { translate: '0 0' }], [51, { translate: `0 ${y(22)}` }], [54, { translate: `0 ${y(-10)}` }], [57, { translate: `0 ${y(5)}` }], [60, { translate: '0 0' }]]);
      return [move('new', 'cubic-bezier(.5,0,.3,1)', [[36, { transform: `translateY(-115%) rotate(${-9 * lean}deg)` }], [50, { transform: `translateY(0) rotate(${2 * lean}deg)` }], [54, { transform: `translateY(${y(-14)}) rotate(${-lean}deg)` }], [58, { transform: 'translateY(0) rotate(0deg)' }]]),
        shake('old'), shake('new'), shake('shaken'), FACES]; }
    case 'stripes': { const axis = flip ? 'translateY' : 'translateX';
      return [...swap(window), ...Array.from({ length: flip ? 6 : 5 }, (_, index) => move(`stripe-${index}`, 'cubic-bezier(.7,0,.2,1)', [[38, { transform: `${axis}(-110%)` }], [46, { transform: `${axis}(0)` }], [54, { transform: `${axis}(0)` }], [62, { transform: `${axis}(110%)` }]],
        // Every bar sets off a little later; six columns share the time of five bars, so the last one is in time too.
        index * (flip ? 1 : 1.25))), FACES]; }
    case 'shapes': return [...swap(window), ...([[33, 44, 51, 66], [36, 46, 51, 63], [39, 48, 51, 60], [42, 50, 51, 57]] as const).map(([from, full, still, to], index) => move(`shape-${index}`, 'cubic-bezier(.6,0,.4,1)',
      [[from, { transform: 'scale(0) rotate(-60deg)' }], [full, { transform: 'scale(1) rotate(0deg)' }], [still, { transform: 'scale(1) rotate(0deg)' }], [to, { transform: 'scale(0) rotate(60deg)' }]])), FACES];
    case 'paint': return [...swap(window), move('paint', 'cubic-bezier(.5,0,.5,1)', [[33, { transform: 'translateY(-1500px)' }], [48, { transform: 'translateY(-250px)' }], [52, { transform: 'translateY(-250px)' }], [68, { transform: 'translateY(1000px)' }]]), FACES];
    case 'bus': return [move('bus', 'linear', [[30, { transform: 'translateX(-1330px)' }], [70, { transform: 'translateX(1480px)' }]]),
      move('new', 'linear', [[30, { clipPath: `inset(0 ${x(2120)} 0 0)` }], [70, { clipPath: `inset(0 ${x(-690)} 0 0)` }]])];
  }
}

/** Plays (or, with `still`, holds at that moment of the boards' loop) the tracks on the parts found by `find`. */
export function animate(key: NextSceneKey, tracks: readonly Track[], find: (part: string) => Iterable<Element | null | undefined>, ms: number, { still, paused = false, repeat = false }: { still?: number; paused?: boolean; repeat?: boolean } = {}): Animation[] {
  const running: Animation[] = []; const window = WINDOWS[key];
  for (const { part, frames } of tracks) for (const element of find(part)) {
    if (!element) continue;
    const animation = element.animate(frames, { duration: ms, fill: 'both', ...(repeat ? { iterations: Infinity } : {}) });
    if (still !== undefined) { animation.pause(); animation.currentTime = Math.min(1, Math.max(0, (still - window[0]) / (window[1] - window[0]))) * ms * .9999; } else if (paused) animation.pause();
    running.push(animation);
  }
  return running;
}
