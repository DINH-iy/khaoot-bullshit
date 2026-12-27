import { FONTS, type SceneTextStyle } from '@party/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { Pic, type Box } from '../before-results/parts.js';
import type { IconName } from '../presentation/icons.js';
import type { Stage } from '../results/model.js';
import { hidesChip } from '../room/question-stage.js';
import { SceneTextContent } from '../presentation/scene-text.js';
import { at, u } from '../results/parts.js';

/** The maker's own letters for a question: its font, colour and size stay theirs. */
function own(format: SceneTextStyle | undefined): CSSProperties {
  if (!format) return {}; const { font, color, bold, italic, underline, strike, align, marks } = format; const line = [underline && 'underline', strike && 'line-through'].filter(Boolean).join(' ');
  return { ...(font ? { fontFamily: FONTS[font] } : {}), ...(color ? { color } : {}), ...(bold === false ? { fontWeight: 400 } : {}), ...(italic ? { fontStyle: 'italic' } : {}), ...(line && !marks?.length ? { textDecoration: line } : {}), ...(align ? { textAlign: align } : {}) };
}
/** A question as large as it can be in its box: as on the board, smaller when it is long, over three lines at most. */
export const Ask = ({ text, box, size, format, left = false }: { text: string; box: Box; size: number; format?: SceneTextStyle | undefined; left?: boolean }) => <div className={`play-ask${left ? ' is-left' : ''}`} style={at(...box)}>
  <h2 data-fit="ask" data-fit-box="" data-fit-lines="3" data-fit-short="" style={{ '--size': size * (format?.scale ?? 100) / 100, ...own(format) } as CSSProperties}><SceneTextContent text={text} format={format} /></h2></div>;
/** The round thing in the middle of a question that is answered with words, a drawing or a photo. */
/** How far down a screen may go when the points note stands at its bottom, in the middle; without it, to `full`. */
export const floorOf = (stage: Stage, full: number) => stage.scoreChip && !hidesChip(stage, 'points') ? 738 : full;
export const Round = ({ icon, className = 'play-slide', box = [570, 520, 300, 220], size = 180 }: { icon: IconName; className?: string; box?: Box; size?: number }) => <div className="res-middle" style={at(...box)}>
  <span className={`be-prize play-round ${className}`} style={{ width: u(size), height: u(size), borderRadius: '50%' }}><Pic name={icon} size={size * 96 / 180} /></span></div>;
/** Anything in the middle of a box. */
export const Middle = ({ box, children, className = '' }: { box: Box; children: ReactNode; className?: string }) => <div className={`res-middle ${className}`} style={at(...box)}>{children}</div>;
