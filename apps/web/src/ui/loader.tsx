import { useEffect, useState } from 'react';
import { useTexts } from '../i18n/texts.js';
import { UI_TEXTS } from './components.text.js';

/**
 * The one loader for anything that waits on the server: the party logo with a soft pulse and three dots.
 * `full`: a whole screen (starting up, connecting to a room), centred on the room's dark background, never a blank
 * page. Otherwise a small inline one for a list or a panel. A quick answer shows nothing: it appears after a moment.
 */
export function Loader({ label, full = false, className }: { label: string; full?: boolean; className?: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setShown(true), 180); return () => clearTimeout(timer); }, []);
  // Still waiting after 6 s (board StSlow): say it is a slow connection, so nobody reloads in the middle of it.
  const [slow, setSlow] = useState(false); const t = useTexts(UI_TEXTS);
  useEffect(() => { if (!full) return; const timer = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(timer); }, [full]);
  // A whole screen (canvas board StLoader): a thin bar along the top, the p. mark in its tile and the words under it.
  const inside = full ? <>
    <span className="page-loader-bar" aria-hidden="true" />
    <span className="page-loader-tile" aria-hidden="true">p.</span>
    <p role="status" className="loader-label">{slow ? t('stillLoading') : label}</p>
  </> : <>
    <p className="page-loader-dots" aria-hidden="true"><i /><i /><i /></p>
    <p role="status" className="loader-label">{label}</p>
  </>;
  return full ? <main className={`page-loader${shown ? ' shown' : ''}${className ? ` ${className}` : ''}`} aria-busy="true">{inside}</main>
    : <div className={`loader-inline${shown ? ' shown' : ''}${className ? ` ${className}` : ''}`} aria-busy="true">{inside}</div>;
}
