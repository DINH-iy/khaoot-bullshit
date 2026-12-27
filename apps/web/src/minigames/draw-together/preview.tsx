import { useState } from 'react';
import { DRAW_IDEAS, type DrawTogetherSettings, type RoomSnapshot } from '@party/contracts';
import { PhoneControlsContext, previewControls, TeamMark } from '../../room-extras/phone-line.js';
import { MinigamePhoneHead } from '../shared/frame/phone-frame.js';
import { createTogetherLines } from './live-lines.js';
import { TogetherPhone } from './phone.js';
import { sampleTogether } from './sample-view.js';
import { PlayScreen } from '../../while-playing/screen.js';
import './preview.css';

const nothing = () => undefined;
export type TogetherMoment = 'pick' | 'draw';

/**
 * Draw together in the editor's previews (page 54, boards 26–28): the phone or the shared screen of a made-up round with
 * this scene's own settings, picking an idea or drawing. The paper can be tried; nothing is sent.
 */
export function TogetherPreview({ settings, moment, screen }: { settings: DrawTogetherSettings; moment: TogetherMoment; screen: boolean }) {
  const [sample] = useState(() => { const pool = [...settings.ideas ?? [], ...(settings.fill === false && settings.ideas?.length ? [] : DRAW_IDEAS[settings.wordLanguage ?? 'en'])];
    return sampleTogether({ phase: moment, as: screen ? 'screen' : 'jets', turn: settings.way === 'each' ? 0 : Math.min(1, settings.scenes - 1), settings, players: [4, 4], change: (view, { jets }) => moment !== 'pick' ? { ...view, teams: view.teams.map((team, at) => at ? team : { ...team, parts: team.parts.map(part => ({ ...part, done: false })) }) } : !view.own ? view
      : { ...view, own: { ...view.own, ideas: pool.slice(0, settings.choices), picks: [0, 3, 1].map(at => ({ playerId: jets[at]!, idea: 0 })) } } }); });
  const { state, stage, view } = sample; const room = state as RoomSnapshot;
  const [lines] = useState(() => { const store = createTogetherLines(); const film = Object.values(sample.films)[0]!;
    if (moment === 'draw') for (const part of view.teams[0]!.parts) store.set({ stageRunId: stage.id, turn: view.turn, paper: part.paper, part: part.part }, film[1 % film.length]!.slice(0, settings.moving ? 3 : 1).map(drawing => drawing.strokes.map(stroke => [stroke])));
    return store; });
  const left = moment === 'pick' ? 18_000 : Math.round(settings.drawSeconds * 600); const team = stage.teams!.teams[0]!;
  const body = <div className="room-grid"><div className="room-main"><section className="stage-card kind-minigame"><div className="answers-slot"><div className={screen ? 'results-slot' : undefined}>
    {screen ? <PlayScreen state={room} stage={stage} offset={0} remaining={left} live={null} />
      : <TogetherPhone state={room} stage={stage} view={view} offset={0} remaining={left} disabled={false} act={nothing} live={{ lines, send: nothing, sync: async () => null, connected: true }} />}
  </div></div></section></div></div>;
  return screen ? body : <PhoneControlsContext.Provider value={previewControls(true)}>
    <MinigamePhoneHead stage={stage} moment="play" remaining={left} team={{ mark: <TeamMark team={team} />, sub: team.name, crown: false, color: team.color }} preview />{body}</PhoneControlsContext.Provider>;
}
