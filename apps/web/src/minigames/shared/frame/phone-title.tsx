import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useFit } from '../../../how-it-works/fit.js';
import './phone-play.css';

/** What to do now, big above the game (canvas page 68): two lines at most, smaller when the words are long. `size` in the board's pixels. */
export function PhoneTitle({ text, size = 40, className = '', children }: { text: string; size?: number; className?: string; /** Anything besides the words (a card's sign as an icon). */ children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null); useFit(root, text);
  return <div ref={root} className={`play-title-box ${className}`}><p className="play-title" data-fit="title" data-fit-lines="2" data-fit-short="" style={{ '--size': size } as CSSProperties}>{children ?? text}</p></div>;
}

/** The word on a coloured tile (Left, Higher, Heads): never broken, smaller when it is long. */
export const TileWord = ({ text }: { text: string }) => <span className="play-word is-fitted" style={{ '--letters': Math.max(4, Math.max(...text.split(/\s+/).map(word => word.length))) } as CSSProperties}>{text}</span>;
