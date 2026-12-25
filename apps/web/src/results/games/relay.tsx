import { DrawingAnimation } from '../../minigames/relay-drawing/animation-relay.js';
import { StoredDrawing } from '../../drawing/drawing-view.js';
import { Avatar } from '../../players/avatar.js';
import { Icon } from '../../presentation/icons.js';
import { arrival } from '../measure.js';
import { at, f, Points, u, when } from '../parts.js';
import type { Entrant, Stage } from '../model.js';

interface Box { x: number; y: number; width: number; height: number; line: number; big: boolean }
/** Two teams beside each other, the winner's drawing bigger; with more the winner's big and the others in two columns (from eight in three). */
function boxes(count: number): Box[] {
  const big: Box = { x: 64, y: 196, width: 690, height: 460, line: 670, big: true };
  if (count === 1) return [{ ...big, x: 375 }];
  if (count === 2) return [{ x: 64, y: 202, width: 690, height: 428, line: 650, big: true }, { x: 810, y: 279, width: 566, height: 351, line: 650, big: true }];
  const others = count - 1; const columns = others > 6 ? 3 : 2; const rows = Math.max(3, Math.ceil(others / columns)); const width = (590 - 10 * (columns - 1)) / columns; const step = 570 / rows;
  return [big, ...Array.from({ length: others }, (_, index) => { const y = 196 + Math.floor(index / columns) * step; const height = step - 52; return { x: 786 + index % columns * (width + 10), y, width, height, line: y + height + 8, big: false }; })];
}

/** Pass the pencil: every team's drawing with its votes under it. */
export function RelayResult({ entrants, stage, sessionId, animation }: { entrants: readonly Entrant[]; stage: Stage; sessionId: string; /** The guessing kind: moving drawings, and how many recognised them. */ animation: boolean }) {
  return <>{boxes(entrants.length).map((box, index) => { const entrant = entrants[index]!; const team = entrant.team; const assetIds = stage.minigame?.relay?.teams.find(entry => entry.teamId === team?.id)?.parts.map(part => part.assetId) ?? [];
    const small = !box.big; const pair = entrants.length === 2; const faces = pair ? 60 : 50; const shown = small ? [] : team?.members.slice(0, 8) ?? []; const more = small ? 0 : (team?.members.length ?? 0) - shown.length;
    return <div key={entrant.key}><div className="res-work is-paper res-in" style={{ ...at(box.x, box.y, box.width, box.height), borderRadius: `min(${u(pair ? 24 : 20)}, var(--r))`, ...when(arrival(index, entrants.length)) }}>
      {assetIds.length > 0 && (animation ? <DrawingAnimation sessionId={sessionId} assetIds={assetIds} label={entrant.name} /> : <StoredDrawing sessionId={sessionId} assetIds={assetIds} label={entrant.name} />)}</div>
      <div style={{ ...at(box.x, box.line, box.width, small ? 40 : 80), display: 'flex', alignItems: 'center', gap: u(pair ? 16 : 12) }}>
        <b style={{ display: 'grid', placeItems: 'center', flex: 'none', width: u(small ? 30 : 52), height: u(small ? 30 : 52), borderRadius: '30%', background: team?.color, color: '#fff', fontSize: u(small ? 17 : 29), fontWeight: 800 }}>{team?.mark}</b>
        <b className="res-cut" style={{ fontSize: f(small ? 20 : 34) }}>{entrant.name}</b>
        <span style={{ display: 'flex', flex: 'none' }}>{shown.map((member, place) => <span key={member.id} className="res-face" style={{ width: u(faces), height: u(faces), marginLeft: place && shown.length > 5 ? u(-16) : 0 }}><Avatar look={member.look} size={faces} /></span>)}{more > 0 && <b className="res-value" style={{ alignSelf: 'center', fontSize: f(24) }}>+{more}</b>}</span>
        <span style={{ flex: 1 }} />
        <b className="res-in" style={{ display: 'flex', alignItems: 'center', gap: u(small ? 8 : 10), fontSize: f(small ? 23 : 40), fontWeight: 800, ...when(1.2) }}>{animation ? `${entrant.entry.value ?? 0}%` : <><Icon name="heart" size={38} className="res-heart" />{entrant.entry.value ?? 0}</>}</b>
        <Points milli={entrant.milli} size={small ? 16 : 28} /></div></div>; })}</>;
}
