import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { NEXT_SCENES, NEXT_SCENE_SLACK_MS, nextSceneMs, resolveTheme, THEME_PRESETS, type NextSceneChoice, type NextSceneKey, type NextSceneView, type RoomSnapshot } from '@party/contracts';
import { sampleRoom } from '../../editor/look/sample-room.js';
import { LookContext, themeClass, themeStyle, useBuiltLook } from '../../presentation/look.js';
import { NextScenePanel } from '../../next-scene/choose-panel.js';
import { NextSceneLayer } from '../../next-scene/layer.js';
import { NextScenePicture } from '../../next-scene/small-picture.js';
import { HostRoom } from '../../room/host/host-room.js';
import { ScreenLetterbox } from '../../room/screen-letterbox.js';
import { currentTheme, schemeStyle } from '../../theme.js';
import '../../room/room.css';

/*
 * To the next scene (page 66) without a room, for npm run design:compare and for looking at every animation in every style:
 * ?components=next-scene&view=walk-1|…|bus-3 (the boards' names and moments) &theme=<preset>&players=4&flip=1&color=0..6
 * view=live&name=walk: the room's own layer over a screen that changes (window.nextScene() plays it again)
 * view=choose | host | on-the-way: the choices, the host's line on a result, and while it plays.
 */
const BOARDS: Record<string, NextSceneKey> = { zoom: 'film', fade: 'soft', iris: 'closeup', sweep: 'stripes' };
const TIMES: Record<string, number> = { 1: 1.68, 2: 2.02, 3: 2.4 };
const nothing = () => undefined;

export function NextScenePage({ params }: { params: URLSearchParams }) {
  const theme = resolveTheme(THEME_PRESETS[params.get('theme') ?? 'paper-night']?.theme); const look = useBuiltLook({ themes: [theme] }); const style = themeStyle(theme);
  const view = params.get('view') ?? 'walk-2'; const [word, moment] = view.split('-') as [string, string | undefined]; const name = BOARDS[word] ?? (NEXT_SCENES as readonly string[]).find(key => key === (params.get('name') ?? word)) as NextSceneKey | undefined ?? 'walk';
  const sample = sampleRoom({ title: 'Friday game night', prompt: 'Capital of Australia?', options: ['Canberra', 'Sydney', 'Melbourne', 'Perth'], role: 'display', moment: 'results' });
  const players = Array.from({ length: Number(params.get('players') ?? 4) }, (_, index) => ({ ...sample.players[index % sample.players.length]!, id: `5a1f0c1e-0000-4000-8000-${String(index + 1).padStart(12, '0')}` }));
  const state = { ...sample, players } as RoomSnapshot; const flip = params.has('flip'); const color = Number(params.get('color') ?? 0);
  const [choice, setChoice] = useState<NextSceneChoice | undefined>(params.has('empty') ? undefined : { use: 'surprise', ...(params.has('two') ? { from: NEXT_SCENES.filter(key => key !== 'soft' && key !== 'slam') } : {}) });
  if (view === 'choose') return <main className="ui-scheme" style={{ ...schemeStyle(currentTheme()), minHeight: '100vh', padding: 20, background: 'var(--ui-bg)' } as CSSProperties}><div style={{ maxWidth: Number(params.get('width') ?? 980) }}><NextScenePanel choice={choice} onChange={setChoice} lookStyle={style} {...(params.has('scene') ? { game: null } : {})} /></div></main>;
  if (view === 'live') return <Live name={name} players={players} flip={flip} color={color} look={look} theme={theme} />;
  if (view === 'host' || view === 'on-the-way') {
    const now = Date.now(); const rows = (['Make teams', 'Tap race', 'Capital of Australia?', 'Draw your neighbour’s cat', 'Largest ocean on Earth?'] as const).map((title, index) => ({ key: `n${index}`, title, parts: 1, kind: index === 0 ? 'teams' : index === 3 ? 'drawing' : 'quiz',
      state: index < (view === 'host' ? 2 : 3) ? 'done' : index === (view === 'host' ? 2 : 3) ? 'now' : 'next' }));
    const full = { ...state, role: 'host', runningOrder: rows, ...(view === 'host' ? { nextUp: { nodeKey: 'n3', key: name === 'walk' && !params.get('name') ? 'paint' : name, color, flip, fit: 'drawing', another: true } } : {}),
      view: { ...state.view, ...(view === 'host' ? {} : { nextScene: { key: 'paint', ms: 900, at: new Date(now - 5000).toISOString(), until: new Date(now + 3000).toISOString(), color, flip, playerIds: [], fit: 'drawing', number: 4 } }) } } as unknown as RoomSnapshot;
    return <LookContext.Provider value={look}><HostRoom className="room room-host hr-app ui-scheme" style={schemeStyle(currentTheme())} state={full} stage={full.view.stage} remaining={null} disabled={false} unconfirmed={null} onSaved={nothing} connection={{ ok: true, slow: false }}
      send={nothing} onTimer={nothing} step={view === 'host' ? { kind: 'next', label: 'Next', run: nothing } : { kind: 'skip', label: 'Skip', run: nothing }} skip={null} skipRoundCard={null} onReopen={null} onBreak={nothing} onLobby={null} onScores={null}
      screen={<NextScenePicture name={name} players={players} still={42} lookStyle={style} />} screenClass={`room room-display ${themeClass(theme)}`} screenStyle={style} panels={null} requests={null} toasts={null} music={null} onError={nothing} onSettings={nothing} onInvite={nothing} menu={[]} /></LookContext.Provider>;
  }
  return <LookContext.Provider value={look}><main style={{ position: 'fixed', left: 0, top: 0, width: 1440, maxWidth: 'none', margin: 0, padding: 0 }}><NextScenePicture name={name} players={players} flip={flip} color={color} still={((name === 'bus' ? { 1: 1.58, 2: 2.02, 3: 2.46 } as Record<string, number> : TIMES)[moment ?? '2'] ?? 2.02) / 4 * 100} lookStyle={style} className="is-board" /><style>{'.ns-picture.is-board { height: 810px; aspect-ratio: auto; }'}</style></main></LookContext.Provider>;
}

/** The room's own layer: two pages of a screen that take turns, as the room does it. */
function Live({ name, players, flip, color, look, theme }: { name: NextSceneKey; players: RoomSnapshot['players']; flip: boolean; color: number; look: ReturnType<typeof useBuiltLook>; theme: ReturnType<typeof resolveTheme> }) {
  const root = useRef<HTMLElement>(null); const [turn, setTurn] = useState(0); const [view, setView] = useState<NextSceneView>();
  const params = new URLSearchParams(location.search); const slow = Number(params.get('slow') ?? 1);
  useEffect(() => { Object.assign(window, { nextScene: () => { const now = Date.now(); const ms = nextSceneMs(name) * slow; setTurn(value => value + 1);
    setView({ key: name, ms, at: new Date(now).toISOString(), until: new Date(now + ms + NEXT_SCENE_SLACK_MS + 1000).toISOString(), color, flip, playerIds: players.map(player => player.id), fit: 'drawing', number: turn + 2, ...(players[1] ? { focusId: players[1].id } : {}) }); },
  skipNextScene: () => setView(value => value && { ...value, skipped: true }) }); });
  const lookClass = themeClass(theme); const lookStyle = themeStyle(theme);
  return <LookContext.Provider value={look}><ScreenLetterbox lookClass={lookClass} lookStyle={lookStyle}><main ref={root} className={`room room-display ${lookClass}`} style={lookStyle} data-turn={turn}>
    <div className="room-grid"><div className="room-main"><section className="stage-card kind-info"><h1 id="live-title">Scene {turn + 1}</h1><p>{turn % 2 ? 'This one came in.' : 'This one goes.'}</p><canvas width={200} height={60} ref={canvas => { const pen = canvas?.getContext('2d'); if (pen) { pen.fillStyle = turn % 2 ? '#2c7a43' : '#c2372a'; pen.fillRect(0, 0, 200, 60); } }} /></section></div></div>
  </main></ScreenLetterbox><NextSceneLayer view={view} offset={0} players={players} root={root} on="screen" lookClass={lookClass} lookStyle={lookStyle} /></LookContext.Provider>;
}
