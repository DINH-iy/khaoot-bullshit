import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useFit } from '../how-it-works/fit.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { at, u } from '../results/parts.js';
import './small-moments.css';

/** One small moment on the shared screen: what it is small at the top left, and its board. */
export function Moment({ icon, name, words, tint, paused = false, className = '', children, ...rest }: { icon: IconName; name: string; /** What its lines say, to fit them again when they change. */ words: string; tint?: string; paused?: boolean; className?: string; children: ReactNode; role?: string; 'aria-label'?: string }) {
  const root = useRef<HTMLDivElement>(null); useFit(root, words);
  return <div ref={root} className={`res be sm${paused ? ' is-paused' : ''}${className ? ` ${className}` : ''}`} style={tint ? { '--how-tint': tint } as CSSProperties : undefined} {...rest}>
    <div className="res-board"><p className="res-name"><Icon name={icon} size={28} /><span>{name}</span></p>{children}</div>
  </div>;
}

/** A line in the letters of the titles, over the whole width: smaller when it would not fit. */
export function Line({ top, size, as: Tag = 'b', id, className = '', children }: { top: number; size: number; as?: 'b' | 'h2' | 'span'; id?: string; className?: string; children: ReactNode }) {
  return <Tag {...(id ? { id } : {})} className={`sm-line sm-in${className ? ` ${className}` : ''}`} data-fit={`line${top}`} style={{ ...at(64, top, 1312), '--size': size } as CSSProperties}>{children}</Tag>;
}
/** The turning rays behind a round, or behind who leads. */
export const Rays = () => <span className="sm-rays" aria-hidden="true" style={at(-80, -395, 1600, 1600)} />;
/** Something that comes in after the title, one after another. */
export const Pop = ({ index = 0, className = '', style, children }: { index?: number; className?: string; style?: CSSProperties; children: ReactNode }) => <span className={`sm-pop${className ? ` ${className}` : ''}`} style={{ '--when': `${.15 + Math.min(index, 20) * .05}s`, ...style } as CSSProperties}>{children}</span>;
export const FullCrown = ({ size, under = 0 }: { size: number; under?: number }) => <svg className="sm-crown" viewBox="0 0 24 24" aria-hidden="true" style={{ width: u(size), height: u(size), marginBottom: u(-under) }}><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.8 10H4.8z" /></svg>;
