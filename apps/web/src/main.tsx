import { Fragment, StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GameIdSchema } from '@party/contracts';
import { RoomScreen } from './room/room-screen.js';
import { HostMenu } from './hosting/host-menu.js';
import { FeedbackButton } from './feedback/feedback-button.js';
import { applyTheme } from './theme.js';
import { lazyPage, OnDemand, prefetchLater } from './lazy-page.js';
import { onNavigate, replaceWithHome } from './navigation.js';
import { installDeviceLog } from './diagnostics/capture.js';
import { setLogLobby } from './diagnostics/recorder.js';
import { installTextFitting } from './presentation/fit-text.js';
import { installPreviewSound } from './presentation/preview-sound.js';
import { NotFoundPage } from './ui/not-found.js';
import { adminSection } from './admin/admin-sections.js';
import { AppToasts } from './ui/toasts.js';
import { PopupGuard } from './ui/popups/unsaved-ask.js';
import { languageReady, setLanguageLoader } from './i18n/language.js';
import { loadLanguage } from './i18n/load-language.js';
import './style.css';

// In the editor's Game preview the room's screen and phone start silent, with a Sound button (does nothing elsewhere).
installPreviewSound();
// What happens on this device, kept in memory and sent only when something goes wrong or a game ends.
installDeviceLog();
// Every text marked to fit its box (the question, answer cards…) is kept fitted, in the room and in the editor alike.
installTextFitting();

// The editor and the admin menu load only when opened, so phones never download them.
const EditorShell = lazyPage(() => import('./editor/shell/editor-shell.js').then(module => module.EditorShell));
const GalleryPage = lazyPage(() => import('./game-gallery/gallery-page.js').then(module => module.GalleryPage));
const ArcadePage = lazyPage(() => import('./arcade/arcade-page.js').then(module => module.ArcadePage));
const AdminPage = lazyPage(() => import('./admin/admin-page.js').then(module => module.AdminPage));
const TestBench = lazyPage(() => import('./room/test-bench.js').then(module => module.TestBench));
// The shared components as on canvas page 00 (?components), for checking the redesign; no data, loaded only when opened.
const ComponentsPage = lazyPage(() => import('./ui/gallery/components-page.js').then(module => module.ComponentsPage));
const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
// The organiser's light or dark choice; players' phones follow their device and the game's look.
const start = new URLSearchParams(location.search);
// The test bench's own bar and frames are organiser chrome too (boards Bench_4, Bench_2dark); its host screen and phones keep their own look.
if (start.get('edit') || start.has('admin') || start.has('host') || (start.has('bench') && !start.has('room'))) applyTheme();

/** The screen for the current address. The arcade moves between its lobby and rounds without a page reload. */
function App() {
  const [address, setAddress] = useState(location.search);
  useEffect(() => onNavigate(() => setAddress(location.search)), []);
  const params = new URLSearchParams(address);
  const editing = GameIdSchema.safeParse(params.get('edit')).data;
  const room = params.get('room');
  const bench = params.get('bench');
  const benchId = GameIdSchema.safeParse(bench).data;
  const arcade = params.get('arcade');
  const admin = params.get('admin');
  const gallery = GameIdSchema.safeParse(params.get('gallery')).data;
  const invalid = (params.has('edit') && !editing)
    || (params.has('gallery') && !gallery)
    || (room !== null && !GameIdSchema.safeParse(room).success)
    || (room === null && bench !== null && !benchId)
    || (arcade !== null && arcade !== '' && arcade !== 'leaderboards' && !GameIdSchema.safeParse(arcade).success)
    || (admin !== null && !adminSection(address));
  useEffect(() => { if (invalid) replaceWithHome(); }, [invalid]);
  // An arcade lobby stays the log's place while its rounds are played; elsewhere there is none.
  useEffect(() => { if (arcade && GameIdSchema.safeParse(arcade).success) setLogLobby(arcade); else if (room === null) setLogLobby(null); }, [arcade, room]);
  // Another screen (or another room or lobby) starts fresh, as if the page had loaded there; within the admin
  // menu or one editor the screen stays and reads the address itself.
  const screen = editing ? `edit:${editing}` : gallery ? `gallery:${gallery}` : params.has('components') ? 'components' : params.has('admin') ? 'admin' : params.has('host') ? 'host' : params.has('bench') ? `bench:${params.get('bench')}`
    : params.has('arcade') ? `arcade:${params.get('arcade')}` : `room:${address}`;
  // Parts this person is likely to open next are fetched ahead while idle: the owner's pages fetch the editor and
  // the admin menu; the start page (no room yet) fetches the arcade. A player in a game fetches nothing extra.
  useEffect(() => {
    if (invalid) return;
    if (screen === 'host' || screen === 'admin' || screen.startsWith('edit:')) prefetchLater(() => import('./editor/shell/editor-shell.js'), () => import('./admin/admin-page.js'));
    else if (screen.startsWith('room:') && !params.get('room')) prefetchLater(() => import('./arcade/arcade-page.js'));
  }, [screen, invalid]); // eslint-disable-line react-hooks/exhaustive-deps
  if (invalid) return null;
  // Every page lives at the root with its address in the query: any other path leads nowhere (board StNotFound).
  if (location.pathname !== '/' && location.pathname !== '/index.html') { applyTheme(); return <NotFoundPage />; }
  return <Fragment key={screen}>{editing
    ? <OnDemand what="editor"><EditorShell gameId={editing} /></OnDemand>
    : gallery ? <OnDemand what="gallery"><GalleryPage sessionId={gallery} /></OnDemand>
    : params.has('components') ? <OnDemand what="components"><ComponentsPage /></OnDemand>
    : params.has('admin') ? <OnDemand what="admin menu"><AdminPage /></OnDemand>
    : params.has('host') ? <HostMenu />
    : !room && benchId ? <OnDemand what="test bench"><TestBench sessionId={benchId} /></OnDemand>
    : params.has('arcade') ? <OnDemand what="arcade"><ArcadePage lobbyId={params.get('arcade') || null} /></OnDemand> : <RoomScreen />}</Fragment>;
}
// The first screen waits for the texts of the person's language (English is always there).
setLanguageLoader(loadLanguage);
void languageReady().finally(() => createRoot(root).render(<StrictMode><App /><AppToasts /><PopupGuard /><FeedbackButton /></StrictMode>));
