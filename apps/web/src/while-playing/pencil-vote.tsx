import { useMemo } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import type { LiveStrokes } from '../drawing/live-strokes.js';
import { translate } from '../i18n/texts.js';
import { DrawingAnimation } from '../minigames/relay-drawing/animation-relay.js';
import { TeamPicture } from '../minigames/relay-drawing/relay-drawing.js';
import type { Stage } from '../results/model.js';
import { at, u } from '../results/parts.js';
import { captainRound } from '../room/question-stage.js';
import type { Waiting } from '../before-results/parts.js';
import { voteSheets } from './layout.js';
import { membersOf, Still, Tag } from './team-parts.js';

// Pass the pencil after its last turn (canvas page 74): every drawing big on its own sheet with its team under it. Who has
// voted gets a tick at the top; how many votes a drawing has, nobody sees.

/** Who votes, one by one: with captains only they do. */
export function voters(stage: Stage, teams: readonly Waiting[]): Waiting[] {
  const captains = new Set(captainRound(stage) ? stage.teams?.teams.flatMap(team => team.captainId ?? []) : []);
  return teams.flatMap(membersOf).filter(who => !captains.size || captains.has(who.entrant.key));
}
export function PencilVote({ state, stage, people, strokes }: { state: RoomSnapshot; stage: Stage; people: readonly Waiting[]; strokes?: LiveStrokes | undefined }) {
  const { relay, settings } = stage.minigame!; const teams = relay!.teams; const fit = useMemo(() => voteSheets(teams.length), [teams.length]); const { sessionId } = state.view;
  return <>{teams.map((team, index) => { const { x, y, width, height } = fit.sheets[index]!; const who = people.find(entry => entry.entrant.key === team.teamId); const label = translate('controls', 'drawingOf', { name: team.name });
    return <div key={team.teamId}><div className="play-sheet" style={at(x, y, width, height)}>{settings['animation'] ? <DrawingAnimation sessionId={sessionId} assetIds={team.parts.map(part => part.assetId)} label={label} /> : <TeamPicture sessionId={sessionId} stageRunId={stage.id} team={team} strokes={strokes} label={label} />}</div>
      {who && <div className="res-row-in" style={{ ...at(x, y + height, width, fit.under), gap: u(28), justifyContent: fit.left ? 'flex-start' : 'center' }}><Tag who={who} tile={fit.letters * 1.5} name={fit.letters} width={fit.left ? 380 : width} />{fit.left && <Still who={who} size={60} width={240} />}</div>}</div>; })}</>;
}
