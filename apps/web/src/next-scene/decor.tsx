import type { CSSProperties, ReactNode } from 'react';
import type { NextSceneKey, PlayerLook } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { facePlaces } from './faces.js';
import type { ScenePicture } from './scene-pictures.js';
import './next-scene.css';

// What the animations draw next to the two screens, in board units (1440 × 810) and the style's own colours. The parts
// tracks.ts moves carry their name in `data-ns`.
export interface Player { id: string; look: PlayerLook }
export interface Drawn { name: NextSceneKey; players: readonly Player[]; color: number; flip: boolean; picture: ScenePicture; number?: number | undefined }

const PAINT = 'M-20 0V1250Q18 1500 55 1290T130 1250Q168 1390 205 1260T280 1250Q318 1460 355 1300T430 1250Q468 1360 505 1250T580 1250Q618 1490 655 1280T730 1250Q768 1400 805 1270T880 1250Q918 1470 955 1300T1030 1250Q1068 1380 1105 1260T1180 1250Q1218 1500 1255 1290T1330 1250Q1368 1420 1405 1270T1480 1250V0Q1442 -90 1405 0T1330 0Q1292 60 1255 0T1180 0Q1142 -60 1105 0T1030 0Q992 80 955 0T880 0Q842 -100 805 0T730 0Q692 50 655 0T580 0Q542 -70 505 0T430 0Q392 70 355 0T280 0Q242 -90 205 0T130 0Q92 40 55 0T-20 0z';
const SHAPES = ['M0 -1150L1250 950H-1250z', 'M0 -1500L1500 0L0 1500L-1500 0z', 'M0 -1050A1050 1050 0 1 0 0.1 -1050z', 'M-1000 -1000H1000V1000H-1000z'];
const answer = (index: number) => `var(--a${index + 1})`;
/** The accent, or one of the answer colours with its own ink. */
const paintOf = (color: number) => ({ '--ns-c': color ? answer(color - 1) : 'var(--ac)', '--ns-i': color ? 'var(--at)' : 'var(--ai)' }) as CSSProperties;
const box = (left: number, top: number, width: number, height: number): CSSProperties => ({ left, top, width, height });

export function Faces({ players, still = false, part }: { players: readonly Player[]; still?: boolean; part?: string }) {
  const places = facePlaces(players.length);
  return <div className="ns-board" data-ns={part}><div className="ns-fill" data-ns="faces">{players.map((player, index) => { const { left, top, size } = places[index]!;
    return <span key={player.id} className={`ns-face${still ? '' : ' is-walking'}`} style={{ left, top, '--w': `${index % 6 * -.2}s` } as CSSProperties}><Avatar look={player.look} size={size} /></span>; })}</div></div>;
}

/** Behind the two screens. */
export const Under = ({ name, color }: Pick<Drawn, 'name' | 'color'>) => name === 'film' ? <div className="ns-fill ns-wall" /> : name === 'closeup' ? <div className="ns-fill ns-accent" style={paintOf(color)} /> : null;

/** In front of them. */
export function Over(drawn: Drawn): ReactNode {
  const { name, players, color, flip, picture, number } = drawn; const faces = <Faces players={players} still={name === 'page' || name === 'soft'} />;
  switch (name) {
    case 'walk': return <><div className={`ns-ground${flip ? ' is-back' : ''}`} data-ns="ground" />{faces}</>;
    case 'film': return <><Faces players={players} still part="faces-old" /><Faces players={players} still part="faces-new" /></>;
    case 'closeup': { const focus = players[0]; const place = facePlaces(players.length)[0];
      return <><Faces players={players} part="faces-old" /><Faces players={players} part="faces-new" />{focus && place && <span className="ns-face is-walking" data-ns="focus" style={{ left: place.left, top: place.top }}><Avatar look={focus.look} size={place.size} /></span>}</>; }
    case 'lift': return <><div className="ns-door" data-ns="door-left" style={box(0, 0, 720, 810)} /><div className="ns-door" data-ns="door-right" style={box(720, 0, 720, 810)} />
      <div className="ns-number" data-ns="number"><b>{number ?? <Icon name={picture.icon} size={150} />}</b></div>{faces}</>;
    case 'dive': return <><div className="ns-tile" data-ns="tile" style={paintOf(picture.color)}><Icon name={picture.icon} size={170} /></div>{faces}</>;
    case 'slam': return <div className="ns-fill" data-ns="shaken">{faces}</div>;
    case 'stripes': return <>{Array.from({ length: flip ? 6 : 5 }, (_, index) => <div key={index} className="ns-stripe" data-ns={`stripe-${index}`} style={flip ? { ...box(index * 240, -20, 242, 850), background: answer((index + 2 + color) % 6) } : { ...box(-20, index * 162, 1480, 164), background: answer((index + color) % 6) }} />)}{faces}</>;
    case 'shapes': return <><svg className="ns-fill" viewBox="-720 -405 1440 810" aria-hidden="true">{SHAPES.map((path, index) => <path key={index} className="ns-shape" data-ns={`shape-${index}`} d={path} fill={answer((index + color) % 6)} />)}</svg>{faces}</>;
    case 'paint': return <><svg className="ns-paint" data-ns="paint" viewBox="0 0 1440 1500" width={1440} height={1500} style={paintOf(color)} aria-hidden="true"><path d={PAINT} /></svg>{faces}</>;
    case 'bus': return <Bus players={players} color={color} />;
    default: return faces;
  }
}

/** Everybody on the bus: up to four large windows, more on two floors; nobody: an empty bus. */
function Bus({ players, color }: { players: readonly Player[]; color: number }) {
  const count = players.length; const high = count > 4; const seats = high ? 8 : count || 4; const wide = 1000 / seats;
  const windows = Array.from({ length: seats }, (_, index) => high ? { x: 80 + index % 4 * 250, y: index < 4 ? 76 : 248, width: 218, height: 150, face: 100 }
    : seats === 4 ? { x: 90 + index * 250, y: 110, width: 210, height: 210, face: 160 } : { x: 80 + index * wide, y: 110, width: wide - 32, height: 210, face: 160 });
  return <div className="ns-bus" data-ns="bus" style={paintOf(color)}><div>
    <svg viewBox="0 0 1200 700" width={1200} height={700} aria-hidden="true"><rect x={10} y={30} width={1180} height={560} rx={70} fill="var(--ns-c)" /><rect x={10} y={high ? 430 : 400} width={1180} height={46} fill="var(--ns-i)" opacity={.85} />
      {windows.map((window, index) => <rect key={index} x={window.x} y={window.y} width={window.width} height={window.height} rx={seats === 4 ? 28 : 26} fill="var(--bg1)" />)}
      <rect x={1090} y={110} width={100} height={240} rx={20} fill="var(--bg1)" /><circle cx={1150} cy={seats === 4 ? 520 : 530} r={seats === 4 ? 26 : 24} fill="#FFF2B0" />
      {[270, 930].map(at => <g key={at}><circle cx={at} cy={590} r={92} fill="#17141f" /><circle cx={at} cy={590} r={40} fill="#cfcad8" /></g>)}</svg>
    {players.slice(0, 8).map((player, index) => { const window = windows[index]!;
      return <span key={player.id} className="ns-face is-walking" style={{ left: window.x + (window.width - window.face) / 2, top: window.y + (window.height - window.face) / 2 + (high ? 4 : 2), '--w': `${index * -.1}s` } as CSSProperties}><Avatar look={player.look} size={window.face} /></span>; })}
  </div></div>;
}
