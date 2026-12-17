import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import './screen-letterbox.css';

/** The largest 16:9 box that fits this window. */
const fit = () => { const width = Math.min(window.innerWidth, window.innerHeight * 16 / 9); return { width: Math.round(width), height: Math.round(width * 9 / 16) }; };

/**
 * The shared screen is always a 16:9 picture, as the editor's canvas draws it (owner, 17 Dec 2026: on a window of
 * another shape a placed chip landed on the title). The picture is the largest that fits, centred; the game's own
 * background fills the rest of the window, so there are no black bars. The screen's units (--vw, --dvh…) are the
 * picture's, as in the host's preview (host/screen-frame.tsx), so every size follows the picture.
 */
export function ScreenLetterbox({ lookClass, lookStyle, children }: { lookClass: string; lookStyle: CSSProperties | undefined; children: ReactNode }) {
  const [size, setSize] = useState(fit);
  useEffect(() => { const resize = () => setSize(fit()); window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize); }, []);
  const { width, height } = size;
  return <div className={`room screen-letterbox ${lookClass}`} style={lookStyle}>
    <div className="screen-letterbox-stage" style={{ width, height, '--vw': `${width / 100}px`, '--dvw': `${width / 100}px`, '--vh': `${height / 100}px`,
      '--dvh': `${height / 100}px`, '--vmin': `${Math.min(width, height) / 100}px` } as CSSProperties}>{children}</div>
  </div>;
}
