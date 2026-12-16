import type { ReactNode, Ref } from 'react';
import type { ScenePrimaryTextPlacement } from '@party/contracts';
import { slideObjectStyle } from './slide-object.js';

export function SlideTimer({ placement, children, timerRef }: {
  placement: ScenePrimaryTextPlacement; children: ReactNode; timerRef?: Ref<HTMLDivElement>;
}) {
  return <div className="scene-positioned-timer" ref={timerRef}
    style={{ ...slideObjectStyle(placement), rotate: placement.rotation ? `${placement.rotation}deg` : undefined }}>
    {children}
  </div>;
}

/** Where the score chip sits by itself: at the bottom middle of the screen, always on it (owner, 16 Dec 2026). */
export const DEFAULT_CHIP_PLACEMENT: ScenePrimaryTextPlacement = { x: 50, y: 93, width: 60 };

/** The score chip on the shared screen, where the author put it (or at the bottom middle), over the scene. */
export function SlideChip({ placement, children }: { placement: ScenePrimaryTextPlacement | undefined; children: ReactNode }) {
  const at = placement ?? DEFAULT_CHIP_PLACEMENT;
  return <div className="scene-positioned-chip" style={{ ...slideObjectStyle(at), rotate: at.rotation ? `${at.rotation}deg` : undefined }}>{children}</div>;
}
