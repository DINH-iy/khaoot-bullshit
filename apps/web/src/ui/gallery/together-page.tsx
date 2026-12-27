import { useState } from 'react';
import { resolveTheme, THEME_PRESETS, type DrawPhase, type DrawTogetherSettings, type DrawTogetherView, type RoomSnapshot } from '@party/contracts';
import { LookContext, themeClass, themeStyle, useBuiltLook } from '../../presentation/look.js';
import { PhoneControlsContext, previewControls, TeamMark } from '../../room-extras/phone-line.js';
import { MinigamePhoneHead } from '../../minigames/shared/frame/phone-frame.js';
import { TogetherPhone } from '../../minigames/draw-together/phone.js';
import { TogetherEnd } from '../../minigames/draw-together/screen.js';
import { PlayScreen } from '../../while-playing/screen.js';
import { createTogetherLines } from '../../minigames/draw-together/live-lines.js';
import { sampleTogether, type SampleOptions } from '../../minigames/draw-together/sample-view.js';
import { ScreenLetterbox } from '../../room/screen-letterbox.js';
import '../../room/room.css';
import '../../room/question-stage.css';

/*
 * Draw together (page 54) without a room, for npm run design:compare and for looking at every step in every style:
 * ?components=together&view=<see VIEWS>&theme=<preset>&jets=4&sharks=4&way=each&sees=edge&still=1. The phone is Sam's, in the Jets.
 */
type Entry = { phase: DrawPhase; as?: SampleOptions['as']; left?: number; show?: number; turn?: number; settings?: Partial<DrawTogetherSettings>; draw?: 'mine'; change?: SampleOptions['change'] };
const own = (view: DrawTogetherView, next: Partial<NonNullable<DrawTogetherView['own']>>): DrawTogetherView => ({ ...view, own: { ...view.own!, ...next } });
const some = (parts: DrawTogetherView['teams'][number]['parts'], busy: number[]) => parts.map((part, at) => ({ ...part, done: !busy.includes(at) }));
const mates = (view: DrawTogetherView, busy: number[]): DrawTogetherView => ({ ...view, teams: view.teams.map((team, at) => at ? team : { ...team, parts: some(team.parts, busy) }) });
const VIEWS: Record<string, Entry> = {
  pick: { phase: 'pick', left: 18000, change: (view, { jets }) => own(view, { picks: [{ playerId: jets[0]!, idea: 0 }, { playerId: jets[3] ?? jets[0]!, idea: 0 }, { playerId: jets[1]!, idea: 0 }] }) },
  piece: { phase: 'ready', turn: 0, left: 5000 }, draw: { phase: 'draw', left: 27000, draw: 'mine', change: view => mates(view, [0, 1, 2, 3]) }, still: { phase: 'draw', left: 27000, draw: 'mine', settings: { moving: false, scenes: 1 }, turn: 0, change: view => mates(view, [0, 1, 2, 3]) },
  done: { phase: 'draw', left: 12000, change: view => mates(view, [2]) }, next: { phase: 'scene' }, fit: { phase: 'scene', settings: { sees: 'edge' } }, gone: { phase: 'draw', left: 24000, change: (view, { jets }) => own(mates(view, [1, 2]), { offers: [{ paper: 1, part: 2, playerId: jets[2]! }] }) },
  bet: { phase: 'guess', left: 38000, change: view => own(view, { bet: true }) }, guess: { phase: 'guess', show: 1, left: 41000 },
  vote: { phase: 'guess', show: 1, left: 11000, change: (view, { jets }) => own(view, { guesses: [[1, 'Grandma wins the lottery'], [0, 'Grandma is very rich'], [2, 'A lottery ticket'], [3, 'Granny buys a TV']].map(([at, text]) => ({ playerId: jets[Number(at)]!, text: String(text) })),
    votes: [{ playerId: jets[2]!, forId: jets[1]! }, { playerId: jets[1]!, forId: jets[1]! }, { playerId: jets[0]!, forId: jets[0]! }] }) },
  sent: { phase: 'judge', show: 1 }, got: { phase: 'answer', show: 1 }, close: { phase: 'answer', show: 1, change: view => ({ ...view, answers: view.answers.map(answer => ({ ...answer, guesses: answer.guesses.map(guess => ({ ...guess, text: 'Grandma is very rich', verdict: 'close' as const, points: 5 })) })) }) },
  not: { phase: 'answer', show: 1, change: view => ({ ...view, answers: view.answers.map(answer => ({ ...answer, guesses: answer.guesses.map(guess => ({ ...guess, text: 'A shopping trip', verdict: 'no' as const, points: 0 })) })) }) },
  drew: { phase: 'answer' }, judge: { phase: 'judge', left: 12000, settings: { decides: 'drawers' }, change: (view, { jets }) => own({ ...view, phaseMs: 20000 }, { verdicts: [[0, 'close'], [1, 'close'], [2, 'no']].map(([at, verdict]) => ({ playerId: jets[Number(at)]!, teamId: view.teams[1]!.teamId, verdict: verdict as 'close' })) }) },
  tvPick: { phase: 'pick', as: 'screen', left: 18000, change: view => ({ ...view, teams: view.teams.map((team, at) => at ? { ...team, picked: team.members.slice(0, 1), chosen: false } : team) }) }, tvDraw: { phase: 'draw', as: 'screen', left: 27000 }, tvFilm: { phase: 'guess', as: 'screen', left: 38000 },
  tvStill: { phase: 'guess', as: 'screen', left: 38000, settings: { moving: false, scenes: 1 }, turn: 0 }, tvDecide: { phase: 'judge', as: 'screen' }, tvReveal: { phase: 'answer', as: 'screen' },
  tvEnd: { phase: 'end', as: 'screen', change: view => ({ ...view, teams: view.teams.map((team, at) => ({ ...team, earned: at ? 10 : 12 })) }) },
};
const nothing = () => undefined;

export function TogetherPage({ params }: { params: URLSearchParams }) {
  const entry = VIEWS[params.get('view') ?? 'draw'] ?? VIEWS['draw']!; const theme = resolveTheme(THEME_PRESETS[params.get('theme') ?? 'party']?.theme); const look = useBuiltLook({ themes: [theme] });
  const extra: Partial<DrawTogetherSettings> = { ...entry.settings, ...(params.get('way') === 'each' ? { way: 'each' } : {}), ...(params.get('sees') ? { sees: params.get('sees') as 'edge' } : {}), ...(params.get('still') ? { moving: false, scenes: 1 } : {}) };
  const sample = sampleTogether({ phase: entry.phase, as: entry.as ?? 'jets', turn: extra.scenes === 1 ? 0 : entry.turn ?? 1, show: entry.show ?? 0, settings: extra, players: [Number(params.get('jets') ?? 4), Number(params.get('sharks') ?? (entry.as === 'screen' ? 3 : 4))], change: entry.change });
  const { state, stage, view } = sample;
  // The lines on the paper: everyone's part of the sample drawing, this phone's own as if it was drawn here.
  const [lines] = useState(() => { const store = createTogetherLines(); const film = Object.values(sample.films)[0]!;
    if (entry.draw) for (const part of view.teams[0]!.parts) { const me = part.playerId === state.selfPlayerId; if (me && params.get('empty')) continue;
      store.set({ stageRunId: stage.id, turn: view.turn, paper: part.paper, part: part.part }, film[1]!.slice(0, sample.settings.moving ? 3 : 1).map(drawing => drawing.strokes.map(stroke => [stroke]))); }
    return store; });
  const left = entry.left ?? null; const team = stage.teams!.teams[0]!;
  if (entry.as === 'screen') return <LookContext.Provider value={look}><ScreenLetterbox lookClass={themeClass(theme)} lookStyle={themeStyle(theme)}><main className={`room room-display q-screen kit-screen ${entry.phase === 'end' ? '' : 'res-on play-on beside-none '}${themeClass(theme)}`} style={themeStyle(theme)}>
    <div className="room-grid"><div className="room-main"><section className="stage-card kind-minigame"><div className="answers-slot"><div className={entry.phase === 'end' ? undefined : 'results-slot'}>{entry.phase === 'end' ? <TogetherEnd state={state as RoomSnapshot} stage={stage} view={view} /> : <PlayScreen state={state as RoomSnapshot} stage={stage} offset={0} remaining={left} live={null} />}</div></div></section></div></div></main></ScreenLetterbox></LookContext.Provider>;
  return <LookContext.Provider value={look}><PhoneControlsContext.Provider value={previewControls(true)}><main className={`room room-player q-phone kit-phone ${themeClass(theme)}`} style={themeStyle(theme)}>
    <MinigamePhoneHead stage={stage} moment="play" remaining={left} team={{ mark: <TeamMark team={team} />, sub: team.name, crown: false, color: team.color }} preview />
    <div className="room-grid"><div className="room-main"><section className="stage-card kind-minigame"><div className="answers-slot"><div>
      <TogetherPhone state={state as RoomSnapshot} stage={stage} view={view} offset={0} remaining={left} disabled={false} act={nothing} live={{ lines, send: nothing, sync: async () => null, connected: true }} /></div></div></section></div></div>
  </main></PhoneControlsContext.Provider></LookContext.Provider>;
}
