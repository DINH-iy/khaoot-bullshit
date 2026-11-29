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
