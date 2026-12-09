import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import { HOST_ROOM_TEXTS } from './host-room.text.js';

/**
 * The size the frame draws the shared screen at before scaling it to fit: this window's width (the shared screen's
 * sizes follow the window, so they stay true), kept between 960 and 1440 so a phone still shows a TV, 16 : 9.
 */
const drawnWidth = () => Math.round(Math.min(1440, Math.max(960, window.innerWidth)));

/**
 * “Same as the shared screen” (board HostRoom): what the TV shows, drawn at its own size and scaled to the frame.
 * *Show it big* fills this window with it (for a host whose screen is the one the room looks at); Esc goes back.
 */
export function ScreenFrame({ children, className, style }: { children: ReactNode; className: string; style?: CSSProperties | undefined }) {
  const t = useTexts(HOST_ROOM_TEXTS);
  const box = useRef<HTMLDivElement>(null); const [scale, setScale] = useState(0.5); const [big, setBig] = useState(false);
  const [width, setWidth] = useState(drawnWidth); const height = Math.round(width * 9 / 16);
  useEffect(() => { const resize = () => setWidth(drawnWidth()); window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize); }, []);
  useLayoutEffect(() => {
    const element = box.current; if (!element) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      setScale(big ? Math.min(box.width / width, box.height / height) : box.width / width);
    };
    measure(); const observer = new ResizeObserver(measure); observer.observe(element);
    return () => observer.disconnect();
  }, [big, width, height]);
  useEffect(() => {
    if (!big) return;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); setBig(false); } };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, [big]);
  return <div ref={box} className={`hr-screen${big ? ' is-big' : ''}`}>
    <div className="hr-screen-scaler" style={{ width, height, transform: `scale(${scale})`, '--vw': `${width / 100}px`, '--dvw': `${width / 100}px`, '--vh': `${height / 100}px`, '--dvh': `${height / 100}px`, '--vmin': `${Math.min(width, height) / 100}px`, ...(big ? { left: `calc(50% - ${width * scale / 2}px)`, top: `calc(50% - ${height * scale / 2}px)` } : {}) } as CSSProperties}>
      <div className={className} style={style} aria-label={t('sharedNow')} role="region">{children}</div>
    </div>
    <button type="button" className="hr-screen-size" aria-label={t(big ? 'showSmall' : 'showBig')} title={t(big ? 'showSmall' : 'showBig')} onClick={() => setBig(!big)}>
      <Icon name={big ? 'minimize-2' : 'maximize-2'} size={15} /></button>
  </div>;
}
