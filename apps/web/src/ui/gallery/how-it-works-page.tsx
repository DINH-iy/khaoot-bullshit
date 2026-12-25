import type { ReactNode } from 'react';
import { defaultLook, isMinigameKey, MINIGAMES, parseMinigameSettings, resolveTheme, THEME_PRESETS, type RoomSnapshot } from '@party/contracts';
import { ExplainScreen } from '../../how-it-works/explain-screen.js';
import { HowPhone, HowPhoneName, HowPhoneTime } from '../../how-it-works/how-phone.js';
import { howShown } from '../../how-it-works/shown.js';
import { HOW_KEYS } from '../../minigames/shared/frame/how-steps.js';
import { LookContext, themeClass, themeStyle, useBuiltLook } from '../../presentation/look.js';
import { PhoneLine } from '../../room-extras/phone-line.js';
import { ScreenLetterbox } from '../../room/screen-letterbox.js';
import '../../room/room.css';

/*
 * How it works (page 58) without a room, for npm run design:compare and for looking at every game in every style:
 * ?components=how&key=bus&view=poster|steps|phone|own. More: players=40, ready=3, theme=<preset> or a style as JSON,
 * heading=, text=, picture=<address>, points=<number>, screens=0 (no shared screen).
 */
type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const READY_MS = 15_000;
const NAMES = ['Sam', 'Noor', 'Alex', 'Kim', 'Bo', 'Lee', 'Robin', 'Charlie'];
const idOf = (index: number) => `5a1f0c1e-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;

export function HowItWorksPage({ params }: { params: URLSearchParams }) {
  const view = params.get('view') ?? 'poster'; const key = HOW_KEYS.find(known => known === params.get('key')) ?? 'reaction';
  const [game, play] = key.split('.') as [string, string?]; const count = Number(params.get('players') ?? 4); const ready = Number(params.get('ready') ?? 2);
  const style = params.get('theme') ?? 'studio'; const theme = resolveTheme(THEME_PRESETS[style]?.theme ?? (style.startsWith('{') ? JSON.parse(style) : undefined));
  const look = useBuiltLook({ themes: [theme] });
  const players = Array.from({ length: count }, (_, index) => ({ id: idOf(index), displayName: NAMES[index % NAMES.length]!, connected: true, look: defaultLook(`${NAMES[index % NAMES.length]}${index}`) }));
  const own = view === 'own'; const points = params.get('points');
  const settings = isMinigameKey(game) ? { ...(parseMinigameSettings(game, play ? { play } : {}) ?? MINIGAMES[game].defaults), ...(play ? { play } : {}) } : undefined;
  const stage = { id: 'how', kind: isMinigameKey(game) ? 'minigame' : 'duel', prompt: '', input: null, status: 'ACTIVE', revealed: false, reveal: null, timerMs: isMinigameKey(game) ? 30_000 : null, eligibleCount: count,
    explain: { auto: true, readyMs: READY_MS, readyIds: players.slice(0, ready).map(player => player.id), text: own ? params.get('text') ?? '' : null,
      ...(game === 'territory' ? { territory: { who: 'best', battles: true, region: 300 } } : {}),
      ...(params.get('heading') ? { heading: params.get('heading') } : {}), ...(points ? { points: { kind: 'round', milli: `${points}000`, upTo: false } } : {}),
      ...(params.get('picture') ? { picture: { id: 'own', kind: 'image', url: params.get('picture') } } : {}) },
    ...(isMinigameKey(game) ? { minigame: { game, settings, startsAt: null, goAt: null } } : { duel: { contest: { kind: 'game', game, settings: {} } } }) } as unknown as Stage;
  const state = { role: view === 'phone' ? 'player' : 'display', players, selfPlayerId: idOf(Number(params.get('self') ?? count - 1)), displayConnected: params.get('screens') !== '0', screenConnected: true,
    view: { status: 'RUNNING', presentation: { texts: {} }, stage } } as unknown as RoomSnapshot;
  const how = howShown(state, stage); const remaining = view === 'steps' ? READY_MS - 5000 : READY_MS;
  const inLook = (children: ReactNode) => <LookContext.Provider value={look}>{children}</LookContext.Provider>;
  if (view === 'phone') return inLook(<main className={`room room-player q-phone kit-phone how-phone ${themeClass(theme)}`} style={{ ...themeStyle(theme), minHeight: '100dvh' }}>
    <PhoneLine name={<HowPhoneName name={how?.name ?? ''} />} time={<HowPhoneTime stage={stage} />} preview />
    <div className="room-grid"><div className="room-main"><section className="stage-card kind-minigame">
      {how && <HowPhone state={state} stage={stage} how={how} remaining={remaining} longText="" disabled={false} onReady={() => undefined} />}</section></div></div>
  </main>);
  return inLook(<ScreenLetterbox lookClass={themeClass(theme)} lookStyle={themeStyle(theme)}>
    <main className={`room room-display q-screen kit-screen how-on ${themeClass(theme)}`} style={themeStyle(theme)}>
      <ExplainScreen state={state} stage={stage} remaining={remaining} offset={0} /></main></ScreenLetterbox>);
}
