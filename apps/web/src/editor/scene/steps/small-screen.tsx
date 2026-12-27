import type { CSSProperties, ReactNode } from 'react';
import './line.css';

/** How wide a real shared screen is drawn before it is made small, so its texts and pictures keep their place. */
const DRAWN = 1280;

/** A real shared screen (ScenePreview or StepPreview) as a small picture, `width` wide. Decoration: what it shows is named beside it. */
export function SmallScreen({ width, children }: { width: number; children: ReactNode }) {
  return <span className="small-screen" aria-hidden="true" inert style={{ width, height: width * 9 / 16, '--small': width / DRAWN } as CSSProperties}><span className="small-screen-full">{children}</span></span>;
}
