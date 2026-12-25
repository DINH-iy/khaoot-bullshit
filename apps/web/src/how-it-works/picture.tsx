import { useEffect, useState } from 'react';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import type { HowKey } from '../minigames/shared/frame/how-steps.js';
import './pictures.css';

// The moving pictures of How it works (page 58): one drawing per step, in pictures/<key>-<n>.svg, each its own small file
// that a screen only fetches when that game is explained.
const FILES = import.meta.glob<string>('./pictures/*.svg', { query: '?raw', import: 'default' });
const loaded = new Map<string, string>();

/** The words drawn in a picture, in the app's language: the word in the file and its text (minigame-kit.picture.*). */
type Word = Extract<TextKeyOf<'minigame-kit'>, `picture.${string}`>;
const WORDS: Partial<Record<string, Record<string, Word>>> = {
  'reaction-1': { Wait: 'picture.wait' }, 'reaction-3': { Wait: 'picture.wait' }, 'tap-race-1': { TAP: 'picture.tap' },
  'bus-1': { Red: 'picture.red', Black: 'picture.black' }, 'draw-together-3': { 'House!': 'picture.house' }, 'undercover-1': { Tea: 'picture.tea' }, 'undercover-2': { Hot: 'picture.hot', Drink: 'picture.drink' },
  'heads-or-tails-1': { H: 'picture.heads', T: 'picture.tails' }, 'heads-or-tails-3': { H: 'picture.heads' },
  'where-in-the-world.border-1': { Germany: 'picture.germany', Poland: 'picture.poland' }, 'where-in-the-world.neighbours-1': { Germany: 'picture.germany' },
  'where-in-the-world.hot-cold-2': { Cold: 'picture.cold', Warm: 'picture.warm', 'Hot!': 'picture.hotNow' },
};
const inLanguage = (id: string, svg: string) => {
  const words = WORDS[id]; if (!words) return svg;
  // The drawn labels are as wide as the English word: a longer one gets smaller letters.
  return svg.replace(/(\d+)(px[^<>]*)>([^<>]+)<\/text>/g, (whole, size: string, rest: string, word: string) => {
    if (!words[word]) return whole;
    const own = translate('minigame-kit', words[word]);
    return `${Math.round(Number(size) * Math.min(1, word.length / own.length))}${rest}>${own}</text>`;
  });
};

const load = async (id: string) => {
  const known = loaded.get(id); if (known) return known;
  const svg = await FILES[`./pictures/${id}.svg`]?.() ?? ''; loaded.set(id, svg); return svg;
};

/**
 * One picture, filling its box. Decorative: the words next to it say the same. The files are the app's own, so their
 * markup can go straight into the page (the movement needs the parts inside: pictures.css).
 */
export function HowPicture({ of, picture }: { of: HowKey; picture: 1 | 2 | 3 }) {
  const id = `${of}-${picture}`; const [svg, setSvg] = useState(() => loaded.get(id) ?? '');
  useEffect(() => {
    let on = true; setSvg(loaded.get(id) ?? '');
    // Without its picture (a phone that lost its connection just now) the words still say it.
    load(id).then(next => { if (on) setSvg(next); }, () => undefined);
    return () => { on = false; };
  }, [id]);
  return <span className="how-picture" aria-hidden="true" dangerouslySetInnerHTML={{ __html: inLanguage(id, svg) }} />;
}
