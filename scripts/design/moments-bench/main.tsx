import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { RoomSnapshot, Theme } from '../../../packages/contracts/src/index.js';
import { chooseLanguage, setLanguageLoader } from '../../../apps/web/src/i18n/language.js';
import { loadLanguage } from '../../../apps/web/src/i18n/load-language.js';
import { buildLook, LookContext, themeClass, useThemeStyle } from '../../../apps/web/src/presentation/look.js';
import '../../../apps/web/src/room/room-screen.js';
import '../../../apps/web/src/style.css';
import { SceneStepCard } from '../../../apps/web/src/room/scene-step.js';
import { CountMoment } from '../../../apps/web/src/small-moments/count-screen.js';
import { RoundMoment } from '../../../apps/web/src/small-moments/round-screen.js';
import { sample } from '../../../apps/web/src/results/samples/minigames.js';

const params = new URLSearchParams(location.search); const get = (name: string, fallback = '') => params.get(name) ?? fallback;
type Stage = NonNullable<RoomSnapshot['view']['stage']>;

function made(view: string): { state: RoomSnapshot; left: number } {
  const teamed = ['pointst', 'leadteam'].includes(view) ? 2 : Number(get('teams', '0')); const count = Number(get('n', view.endsWith('30') ? '30' : '4'));
  const { state } = sample('circle', Math.max(count, 1), { teams: teamed, kind: '' }); const game = view === 'cg'; const stage = state.view.stage as Stage; const who = state.players;
  if (count === 0) state.players = [];
  state.view.title = 'Friday game night'; const milli = (points: number) => String(points * 1000); const after = /^(right|points|lead)/.test(view);
  const side = view.startsWith('t') ? { tquiz: 4, tdraw: 5, tmusic: 6 }[view] ?? 4 : 4;
  Object.assign(state, { questionNumber: game || after ? undefined : { number: side, count: Number(get('of', '10')) } });
  Object.assign(stage, { prompt: 'Capital of Australia?', revealed: after, status: after ? 'CLOSED' : 'ACTIVE', round: undefined, reveal: null, ...(game ? { prompt: '' } : { kind: 'collect', minigame: null }), input: view === 'tdraw' ? { kind: 'drawing' } : { kind: 'choice', options: ['Canberra', 'Sydney', 'Melbourne', 'Perth'].map((label, index) => ({ key: `k${index}`, label })) }, media: view === 'tmusic' ? { kind: 'audio' } : null });
  if (after) stage.reveal = { at: new Date().toISOString(), answer: { kind: 'choice', correctChoiceKey: 'k0', counts: [] }, awards: [], teamAwards: [] } as never;
  const totals = view === 'leadstill' ? [92, 60, 40, 71] : view === 'leadtie' ? [74, 74, 38, 51] : view === 'points30' || count > 4 ? who.map((_, index) => 120 - index * 3) : [74, 66, 38, 51];
  const given = view === 'leadstill' ? [5, 0, 0, 2] : count > 4 ? who.map((_, index) => [10, 8, 0, 7, 5, 0, 5][index % 7]!) : view === 'lead' ? [10, 0, 0, 8] : [10, 7, 0, 8];
  const ms = [2100, 5000, 0, 3400]; const right = view === 'right0' ? [] : view === 'right30' ? who.slice(0, 21).map((_, index) => index) : view === 'right' ? [0, 3, 1].filter(index => index < count) : who.map((_, index) => index);
  state.view.standings = who.map((player, index) => ({ playerId: player.id, amountMilli: milli(totals[index] ?? 0) }));
  const teams = stage.teams?.teams ?? []; state.view.teamStandings = teams.map((team, index) => ({ teamId: team.teamId!, name: team.name, color: team.color, memberIds: team.memberIds, celebration: null, amountMilli: milli([112, 104, 96, 80, 71, 66][index]!) })) as never;
  const name = view.startsWith('t') ? 'title' : view.startsWith('right') ? 'right' : view.startsWith('points') ? 'points' : 'leader';
  if (after || view.startsWith('t')) stage.step = { side: after ? 'after' : 'before', name, index: 0, scene: { number: side, count: Number(get('of', '10')) }, timed: true, ...(get('heading') ? name === 'title' ? { title: { text: get('heading'), line: get('line') || undefined } } : { own: { heading: get('heading'), line: get('line') || undefined } } : {}),
    ...(after ? { awards: right.map(index => ({ playerId: who[index]!.id, amountMilli: milli(given[index] || (name === 'right' ? 5 : 0)), ms: ms[index] ?? 5000 + index * 100 })).filter(row => row.amountMilli !== '0') } : {}), ...(teamed ? { teamAwards: teams.map((team, index) => ({ teamId: team.teamId!, amountMilli: milli([18, 8, 5, 0, 3, 2][index]!) })), ...(name === 'points' ? { awards: [] } : {}) } : {}) } as never;
  if (get('names') === 'long') who.forEach((player, index) => { player.displayName = index % 2 ? 'Q' : 'Maximiliaan-Alexander van der Waterstraat'; });
  return { state, left: { c3: 2520, c2: 1560, cg: 1560, c1: 380 }[view] ?? 2500 };
}

function Bench() {
  const view = get('view', 'lead').replace(/^moment-/, ''); const look = buildLook({ themes: [{ preset: get('look', 'paper-night'), ...(get('scale') ? { textScale: Number(get('scale')) } : {}) } as Theme] }, get('lang', 'en') as 'en'); const style = useThemeStyle(look.theme); const [ready, setReady] = useState(false);
  useEffect(() => { void document.fonts.ready.then(() => setReady(true)); }, []);
  const { state, left } = made(view); const stage = state.view.stage!; const over = view.startsWith('round') || view.startsWith('c');
  return <LookContext.Provider value={look}><main data-ready={ready} className={`room room-display ${over ? 'q-screen' : 't-screen'} ${themeClass(look.theme)}`} style={style}>
    {over ? <div className="sm-over">{view.startsWith('round') ? <RoundMoment round={{ number: Number(get('number', '2')), ...(view === 'roundlast' ? { final: true as const, name: get('name', 'Double points') } : { name: get('name', 'Music') }) }} game={state.view.title} /> : <CountMoment state={state} stage={stage} left={left} />}</div>
      : <div className="room-grid"><div className="room-main"><SceneStepCard state={state} stage={stage} step={stage.step!} screen /></div></div>}</main></LookContext.Provider>;
}
setLanguageLoader(loadLanguage); if (get('lang')) await chooseLanguage(get('lang') as never);
createRoot(document.getElementById('root')!).render(<Bench />);
