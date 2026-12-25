import { resolveTheme, THEME_PRESETS, type FilesState, type RoomFiles, type RoomSnapshot } from '@party/contracts';
import { NO_SIGNAL, type ReadySignal } from '../../getting-ready/signal.js';
import { sampleRoom } from '../../editor/look/sample-room.js';
import { LookContext, themeClass, themeStyle, useBuiltLook } from '../../presentation/look.js';
import { ConnectionButton, ConnectionSheet } from '../../room/phone-connection.js';
import { HostLobbyScreen } from '../../room/host/host-lobby-screen.js';
import { PlayerLobby } from '../../room/lobby-phone.js';
import { ScreenLetterbox } from '../../room/screen-letterbox.js';
import { TvLobby } from '../../room/tv-lobby.js';
import { currentTheme, schemeStyle } from '../../theme.js';
import '../../room/room.css';

/*
 * Getting ready (page 56) without a room, for npm run design:compare and for looking at every state in every style:
 * ?components=ready&screen=phone|sheet|tv|host&kind=none|start|half|ready|slow|simple|lost&theme=<preset>&players=4.
 * The host: kind=none|four|mix|all|many.
 */
const nothing = () => undefined;
const SIGNALS: Record<string, Partial<ReadySignal>> = { none: {}, start: { kind: 'loading' }, half: { kind: 'loading', share: .55 }, back: { kind: 'loading', share: .62 }, slow: { kind: 'slow', share: .7 },
  ready: { kind: 'ready', share: 1 }, simple: { kind: 'simple' }, lost: { kind: 'loading', share: .55, lost: true } };
const f = (state: FilesState['state'], quarter = 3): FilesState => ({ state, quarter });
const ROOMS: Record<string, FilesState[]> = { four: [f('ready'), f('ready'), f('ready'), f('loading', 2)], mix: [f('ready'), f('slow', 3), f('simple'), f('loading', 1)], all: [f('ready')], open: [f('ready'), f('ready'), f('loading', 0), f('loading', 2)] };

export function GettingReadyPage({ params }: { params: URLSearchParams }) {
  const screen = params.get('screen') ?? 'phone'; const kind = params.get('kind') ?? 'half';
  const theme = resolveTheme(THEME_PRESETS[params.get('theme') ?? 'party']?.theme); const look = useBuiltLook({ themes: [theme] });
  const sample = sampleRoom({ title: 'Friday game night', prompt: '', options: ['A', 'B'], role: screen === 'tv' ? 'display' : 'player', moment: 'lobby' });
  const count = Number(params.get('players') ?? (kind === 'many' ? 40 : 4));
  const players = Array.from({ length: count }, (_, index) => ({ ...sample.players[index % sample.players.length]!, id: `5a1f0c1e-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    displayName: index === 3 ? 'Maximiliaan van den Berg' : sample.players[index % sample.players.length]!.displayName, connected: !(kind === 'mix' && index === 3) }));
  const state = { ...sample, role: screen === 'host' ? 'host' : sample.role, players, selfPlayerId: players[0]!.id, displayConnected: true } as RoomSnapshot;
  const signal: ReadySignal = { ...NO_SIGNAL, ...SIGNALS[kind] };
  const info = { quality: signal.lost ? 'lost' as const : 'good' as const, ms: 32, dropped: 0, savedAt: Date.now(), busy: false, kept: false, onReconnect: nothing, simpleMap: kind === 'simple' ? { retry: nothing } : undefined };
  if (screen === 'host') {
    const list = kind === 'many' ? players.map((_, index) => f([7, 16, 30].includes(index) ? 'loading' : index === 21 ? 'simple' : 'ready', index % 4)) : ROOMS[kind] ?? [];
    const files: RoomFiles = { players: Object.fromEntries(players.flatMap((player, index) => list.length ? [[player.id, list[index % list.length]!]] : [])), screen: null };
    return <LookContext.Provider value={look}><HostLobbyScreen className="room room-host in-lobby hr-app ui-scheme" style={schemeStyle(currentTheme())} state={state} files={files} disabled={false} connection={{ ok: true, slow: false }} menu={[]} send={nothing} onError={nothing}
      start={{ label: 'Start the game', run: nothing } as never} onSettings={nothing} onInvite={nothing} requests={null} benchHref={undefined} music={null} /></LookContext.Provider>;
  }
  if (screen === 'tv') return <LookContext.Provider value={look}><ScreenLetterbox lookClass={themeClass(theme)} lookStyle={themeStyle(theme)}><main className={`room room-display in-lobby ${themeClass(theme)}`} style={themeStyle(theme)}>
    <div className="room-grid"><div className="room-main"><section className="lobby"><TvLobby state={state} signal={signal} /></section></div></div></main></ScreenLetterbox></LookContext.Provider>;
  return <LookContext.Provider value={look}><main className={`room room-player in-lobby ${themeClass(theme)}`} style={{ ...themeStyle(theme), minHeight: '100dvh' }}>
    <header className="room-bar session-bar pc-lobby-line"><div><p className="room-game">{state.view.title}</p><h2 className="room-code">KX7-Q2M</h2></div><ConnectionButton info={info} /></header>
    <div className="room-grid"><div className="room-main"><section className="lobby lobby-phone"><PlayerLobby state={state} me={players[0]!} signal={signal} onChangeLook={nothing} onOpenGames={nothing} /></section></div></div>
    {screen === 'sheet' && <ConnectionSheet info={info} onClose={nothing} />}
  </main></LookContext.Provider>;
}
