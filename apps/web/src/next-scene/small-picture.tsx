import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { nextSceneMs, type NextSceneFit, type NextSceneKey } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { reducedMotion } from './motion.js';
import { Over, Under, type Player } from './decor.js';
import { dress } from './layer.js';
import { facePlaces, middle } from './faces.js';
import { scenePicture } from './scene-pictures.js';
import { animate, STILLS, tracksOf } from './tracks.js';
import { nextSceneText } from './words.js';

/**
 * One animation small: two sample screens and who is in it. It stands still halfway (board TA) and moves while someone
 * points at it, tabs to it or taps it. `still`: another moment of the boards' loop (the comparison with the boards).
 */
export function NextScenePicture({ name, players, fit = 'drawing', game, color = 0, flip = false, moving = false, still, number = 5, lookStyle, className = '' }: {
  name: NextSceneKey; players: readonly Player[]; fit?: NextSceneFit; game?: string | undefined; color?: number; flip?: boolean; moving?: boolean; still?: number; number?: number; lookStyle?: CSSProperties | undefined; className?: string }) {
  const root = useRef<HTMLSpanElement>(null); const old = useRef<HTMLDivElement>(null); const next = useRef<HTMLDivElement>(null); const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = root.current!; const measure = () => setWidth(element.clientWidth);
    measure(); const observer = new ResizeObserver(measure); observer.observe(element); return () => observer.disconnect();
  }, []);
  const moves = moving && !reducedMotion(); const count = players.length;
  useEffect(() => {
    if (!old.current || !next.current) return;
    dress(name, old.current, next.current, 1);
    const find = (part: string): Iterable<Element> => part === 'old' ? [old.current!] : part === 'new' ? [next.current!] : root.current!.querySelectorAll(`[data-ns="${part}"]`);
    const tracks = tracksOf(name, { flip, focus: middle(facePlaces(count)[0]) });
    // Moving: a moment's rest between two times, so it can be followed.
    const playing = animate(name, moves ? tracks.map(track => ({ ...track, frames: rested(track.frames) })) : tracks, find, moves ? nextSceneMs(name) * 1.6 : 1000, moves ? { repeat: true } : { still: still ?? STILLS[name] });
    // Held at a moment of the loop, the players hold their step of that moment too.
    if (still !== undefined) for (const walk of root.current!.getAnimations({ subtree: true })) if (!playing.includes(walk)) { walk.pause(); walk.currentTime = still * 40; }
    return () => { for (const animation of playing) animation.cancel(); };
  }, [name, flip, count, moves, still]);
  const picture = scenePicture(fit, game); const layer = (zIndex: number): CSSProperties => ({ transform: `scale(${width / 1440})`, zIndex });
  // The two screens and what is drawn around them share one stage, so a page can lie over the next one.
  return <span ref={root} className={`ns-picture ${className}`} style={lookStyle} aria-hidden="true"><span className={`ns-layer${moves || still !== undefined ? '' : ' is-still'}`} style={{ ...layer(0), isolation: 'isolate' }}>
    <Under name={name} color={color} />
    <span ref={old as never} className="ns-screen"><OldScreen /></span>
    <span ref={next as never} className="ns-screen" style={{ zIndex: 2 }}><span className="ns-tile" style={{ '--ns-c': `var(--a${picture.color})`, '--ns-i': 'var(--at)' } as CSSProperties}><Icon name={picture.icon} size={170} /></span>
      <b className="ns-next-name">{nextSceneText('sampleNext')}</b></span>
    <span className="ns-fill" style={{ zIndex: 4 }}><Over name={name} players={players} color={color} flip={flip} picture={picture} number={number} /></span>
  </span></span>;
}
const rested = (frames: Keyframe[]) => [...frames.map(frame => ({ ...frame, offset: .12 + (frame.offset ?? 0) * .7 }))].flatMap((frame, index, all) => [...(index === 0 ? [{ ...frame, offset: 0 }] : []), frame, ...(index === all.length - 1 ? [{ ...frame, offset: 1 }] : [])]);
const MARKS = ['▲', '◆', '●', '■'];
function OldScreen() {
  return <><b className="ns-old-title">{nextSceneText('sampleTitle')}</b><span className="ns-old-answers">{nextSceneText('sampleAnswers').split(', ').slice(0, 4).map((answer, index) =>
    <span key={index} style={{ background: `var(--a${index + 1})` }}><i>{MARKS[index]}</i>{answer}</span>)}</span></>;
}
