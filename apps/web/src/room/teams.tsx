import { useEffect, useRef, useState } from 'react';
import { contrast, defaultLook, TEAM_SWATCHES, type RoomSnapshot } from '@party/contracts';
import { ColorPicker } from '../ui/color-picker.js';
import { Avatar } from '../players/avatar.js';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { CelebrationPicker } from './celebration.js';
const p = (key: TextKeyOf<'play'>, values?: Record<string, string | number>) => translate('play', key, values);
import { formatPoints } from './results.js';
import { Icon } from '../presentation/icons.js';
import { useText } from '../presentation/look.js';
import './social-stages.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Teams = NonNullable<Stage['teams']>;
type Send = (type: string, extra: Record<string, unknown>) => void;
const nameOf = (state: RoomSnapshot, playerId: string) => state.players.find(player => player.id === playerId)?.displayName ?? p('formerPlayer');
const list = (state: RoomSnapshot, ids: string[]) => ids.length ? ids.map(id => nameOf(state, id)).join(', ') : p('nobodyYet');
const how = { random: 'tRandom', skill: 'tSkill', host: 'tHost', players: 'tPlayers' } as const satisfies Record<Teams['formation'], TextKeyOf<'play'>>;
const pointsText = { team: 'pTeam', members: 'pMembers', both: 'pBoth' } as const satisfies Record<Teams['points'], TextKeyOf<'play'>>;

export const captainAnswers = (teams: Teams | null) => Boolean(teams && !teams.forming && teams.answers === 'captain');
export const ownTeam = (teams: Teams | null) => teams?.teams.find(team => team.index === teams.ownTeamIndex);

/** The names of the team colours players pick from (the drawing palette's names). */
const SWATCH_NAMES: Record<string, TextKeyOf<'drawing'>> = { '#e8505b': 'red', '#36a2eb': 'blue', '#5fb84a': 'green', '#e6b422': 'yellow', '#8e5be8': 'purple', '#f28c28': 'orange', '#f07aa8': 'pink', '#2bb3a3': 'teal', '#8d6e63': 'brown', '#9aa0ad': 'grey', '#4f6ae0': 'indigo', '#c2185b': 'wine' };
const swatchName = (color: string) => SWATCH_NAMES[color] ? translate('drawing', SWATCH_NAMES[color]!) : color.toUpperCase();
/** A solid lower-case #rrggbb (the picker may give a see-through colour; teams stay solid). */
const solid = (hex: string) => hex.slice(0, 7).toLowerCase();
const lookOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);

/**
 * Forming: every team as a coloured column with its players, for everyone. The host taps a player and then a
 * team (or drags with a mouse), makes captains, adds and removes teams and shuffles; starting the round is the
 * big button in the host controls. Players who choose tap their team's big button.
 */
export function TeamForming({ state, stage, disabled, send, asScreen = false }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send; asScreen?: boolean }) {
  const [picked, setPicked] = useState<string | null>(null); const [celebrating, setCelebrating] = useState(false); const c = useTexts('celebration');
  const teams = stage.teams; if (!teams) return null;
  const host = state.role === 'host';
  // Once the host confirmed the teams, the team scene shows them as they are (read-only) until the next scene; the host's own tools are done.
  if (!teams.forming && (stage.kind !== 'teams' || (host && !asScreen))) return null;
  const chooser = state.role === 'player' && teams.forming && teams.formation === 'players' && stage.status === 'ACTIVE';
  const captains = teams.answers === 'captain';
  // Elected captains: a player taps a teammate to vote; everyone sees the votes so far.
  const elected = captains && teams.captainPick === 'elected';
  const voter = elected && teams.forming && state.role === 'player' && stage.status === 'ACTIVE';
  const pickedTeam = picked === null ? undefined : teams.teams.find(team => team.memberIds.includes(picked));
  const assign = (playerId: string, teamIndex: number | null) => { send('teams.assign', { stageRunId: stage.id, playerId, teamIndex }); setPicked(null); };
  // A player chip: for the host a button to pick that player (and drag with a mouse); for everyone else a picture and a name.
  const chip = (id: string, team?: Teams['teams'][number]) => {
    const votes = team?.captainVotes?.find(entry => entry.playerId === id)?.count;
    const label = <><Avatar look={lookOf(state, id)} size={host ? 40 : 48} /><span>{nameOf(state, id)}{id === state.selfPlayerId ? ' (you)' : ''}</span>
      {team?.captainId === id && captains && <span className="team-crown"><Icon name="crown" size={16} label="captain" /></span>}
      {votes ? <span className="team-votes" aria-label={p('voteCount', { count: votes })}><span aria-hidden="true"><Icon name="vote" size={14} /> {votes}</span></span> : null}</>;
    // A teammate in an elected team: tap to vote for them as captain.
    if (voter && team && team.index === teams.ownTeamIndex && id !== state.selfPlayerId) return <li key={id}><button type="button" className="team-chip team-vote" aria-pressed={teams.ownCaptainVote === id}
      aria-label={p('voteFor', { name: nameOf(state, id) })} disabled={disabled} onClick={() => send('teams.vote', { stageRunId: stage.id, playerId: id })}>{label}</button></li>;
    return <li key={id}>{host ? <button type="button" className="team-chip" aria-pressed={picked === id} disabled={disabled} draggable={!disabled}
      onDragStart={event => { event.dataTransfer.setData('text/plain', id); event.dataTransfer.effectAllowed = 'move'; }}
      onClick={() => setPicked(picked === id ? null : id)}>{label}</button> : <span className="team-chip">{label}</span>}</li>;
  };
  const dropTo = (teamIndex: number | null) => host ? {
    onDragOver: (event: React.DragEvent) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; },
    onDrop: (event: React.DragEvent) => { event.preventDefault(); const id = event.dataTransfer.getData('text/plain'); if (id) assign(id, teamIndex); },
  } : {};
  // Players and the shared screen: the teams as cards (boards SPhone_teams, STv_teams). The host keeps every tool below.
  // The host's preview of the shared screen shows what the room sees; the host's tools are next to it.
  if (!host || asScreen) return <TeamBoard state={state} stage={stage} teams={teams} disabled={disabled} send={send} chip={chip} onCelebrate={() => setCelebrating(true)}
    celebrating={celebrating} onCloseCelebrate={() => setCelebrating(false)} preview={host} />;
  return <div role="region" aria-label={p('teamForming')} className="team-forming">
    <div className="team-forming-head">
      <h3>{p(teams.scope === 'game' ? 'forGame' : 'forRound')}</h3>
      <p>{host ? (picked ? p(captains && pickedTeam ? 'tapTeamOrCaptain' : 'tapTeamFor', { name: nameOf(state, picked) }) : p('tapPlayer')) : state.arcade && teams.formation === 'random' ? p('leaderShuffle') : p(how[teams.formation])}
        {' '}{p(captains ? 'captainsAnswer' : 'everyoneAnswers')} {p(pointsText[teams.points])}{host && elected ? ` ${p('electHint')}` : ''}
        {teams.carryover === 'redistribute' ? ` ${p('carryShare')}` : teams.carryover === 'manual' ? ` ${p(host ? 'carryManualHost' : 'carryManual')}` : ''}</p>
      {/* The host chooses how captains are picked: assigned (the host, else at random) or elected by each team. */}
      {host && captains && <div className="team-captain-pick"><span id={`captain-pick-${stage.id}`}>{p('captainsBy')}</span>
        <div className="team-segments" role="group" aria-labelledby={`captain-pick-${stage.id}`}>{(['assigned', 'elected'] as const).map(pick =>
          <button key={pick} type="button" aria-pressed={(teams.captainPick ?? 'assigned') === pick} disabled={disabled}
            onClick={() => { if ((teams.captainPick ?? 'assigned') !== pick) send('teams.captainPick', { stageRunId: stage.id, pick }); }}>{p(pick === 'assigned' ? 'captainsAssigned' : 'captainsElected')}</button>)}</div></div>}
      {voter && teams.ownTeamIndex !== null && (() => { const mine = teams.teams.find(team => team.index === teams.ownTeamIndex);
        return mine && mine.memberIds.length > 1 ? <p className="team-vote-note" role="status">{teams.ownCaptainVote ? p('votedFor', { name: nameOf(state, teams.ownCaptainVote) }) : p('voteCaptain')}</p> : null; })()}
    </div>
    <ul className="team-columns">{teams.teams.map(team => {
      const color = team.color; const mine = teams.ownTeamIndex === team.index;
      const taken = new Set(teams.teams.filter(other => other.index !== team.index).map(other => other.color));
      const full = team.targetSize !== null && team.memberIds.length >= team.targetSize;
      return <li key={team.index} className={`team-column${mine ? ' mine' : ''}${picked && !team.memberIds.includes(picked) ? ' target' : ''}`} style={{ '--team': color } as React.CSSProperties} {...dropTo(team.index)}>
        <div className="team-column-head">{host && <ColorPicker className="team-color-pick" value={color} label={p('teamColour', { team: team.name })} title={p('teamColour', { team: team.name })}
            suggestions={TEAM_SWATCHES.filter(swatch => !taken.has(swatch))} onChange={hex => { const next = solid(hex); if (!taken.has(next) && next !== color) send('teams.color', { stageRunId: stage.id, teamIndex: team.index, color: next }); }} />}
          {host ? <TeamName key={team.name} name={team.name} label={p('teamNameOf', { team: team.name })} disabled={disabled} className="team-name-edit"
            onSave={name => send('teams.name', { stageRunId: stage.id, teamIndex: team.index, name })} /> : <strong>{team.name}</strong>}<span className="team-count">{team.targetSize !== null ? p('ofTarget', { count: team.memberIds.length, target: team.targetSize }) : ` · ${team.memberIds.length}`}</span>
          {host && teams.teams.length > 1 && <button type="button" className="team-remove danger" disabled={disabled} aria-label={p('removeTeam', { team: team.name })} onClick={() => send('teams.remove', { stageRunId: stage.id, teamIndex: team.index })}>×</button>}</div>
        {/* What the team starts with when old scores are shared out or the host types them (hidden while scores are secret). */}
        {team.startMilli !== undefined && (host && teams.carryover === 'manual'
          ? <StartTotal key={team.startMilli} team={team.name} milli={team.startMilli} disabled={disabled} onSave={amountMilli => send('teams.startTotal', { stageRunId: stage.id, teamIndex: team.index, amountMilli })} />
          : <p className="team-start">{p('startsWith', { points: formatPoints(team.startMilli) })}</p>)}
        {captains && team.captainId && <p className="visually-hidden">{p('captainOf', { name: nameOf(state, team.captainId) })}</p>}
        {/* A team picks its own colour from the swatches, when the scene lets teams choose. */}
        {state.role === 'player' && mine && teams.colorsBy === 'teams' && <div className="team-swatches" role="radiogroup" aria-label={p('ourColour')}>{TEAM_SWATCHES.map(swatch =>
          <button key={swatch} type="button" role="radio" aria-checked={swatch === color} disabled={disabled || taken.has(swatch)} style={{ background: swatch }}
            aria-label={taken.has(swatch) ? p('colourTaken', { colour: swatchName(swatch) }) : swatchName(swatch)} title={swatchName(swatch)}
            onClick={() => { if (swatch !== color) send('teams.color', { stageRunId: stage.id, teamIndex: team.index, color: swatch }); }} />)}</div>}
        {/* The team's celebration: its emoji and cheer for everyone; a member taps to pick or change it. */}
        {team.celebration && <p className="team-celebration-summary">{team.celebration.emoji} {team.celebration.text}</p>}
        {state.role === 'player' && mine && stage.status === 'ACTIVE' && <button type="button" className="ghost team-celebrate" disabled={disabled} onClick={() => setCelebrating(true)}><Icon name="party-popper" size={16} /> {c('ours')}</button>}
        {chooser && <button type="button" className="team-join" disabled={disabled || mine || full} onClick={() => send('teams.choose', { stageRunId: stage.id, teamIndex: team.index })}>
          {p(mine ? 'youAreIn' : full ? 'isFull' : 'join', { team: team.name })}</button>}
        {team.memberIds.length ? <ul className="team-members">{team.memberIds.map(id => chip(id, team))}</ul> : <p className="team-empty">{p(host ? 'nobodyTap' : 'nobody')}</p>}
        {host && picked && !team.memberIds.includes(picked) && <button type="button" className="team-put" disabled={disabled || full} onClick={() => assign(picked, team.index)}>Put {nameOf(state, picked)} in {team.name}</button>}
      </li>;
    })}
      {host && teams.teams.length < 12 && <li className="team-column add"><button type="button" className="team-add" disabled={disabled} onClick={() => send('teams.add', { stageRunId: stage.id })}>+ Add team</button></li>}
    </ul>
    {(teams.unassignedIds.length > 0 || (host && pickedTeam)) && <div className="team-bench" {...dropTo(null)}>
      <p>{p('notInTeam')}</p>
      {teams.unassignedIds.length > 0 && <ul className="team-members">{teams.unassignedIds.map(id => chip(id))}</ul>}
      {host && picked && pickedTeam && <button type="button" className="team-put" disabled={disabled} onClick={() => assign(picked, null)}>Take {nameOf(state, picked)} out of the teams</button>}
    </div>}
    {host && <div className="actions team-actions">
      {picked && pickedTeam && captains && pickedTeam.captainId !== picked && <button type="button" disabled={disabled} onClick={() => { send('teams.captain', { stageRunId: stage.id, playerId: picked }); setPicked(null); }}>Make {nameOf(state, picked)} captain</button>}
      <button type="button" className="ghost" disabled={disabled} onClick={() => { send('teams.shuffle', { stageRunId: stage.id }); setPicked(null); }}>{p('shuffle')}</button>
      <button type="button" className="ghost" disabled={disabled} onClick={() => { send('teams.shuffle', { stageRunId: stage.id, method: 'skill' }); setPicked(null); }}>{p('balanceSkill')}</button>
    </div>}
    {host && teams.teams.every(team => team.memberIds.length === 0) && <p className="wait-note">{p('putOne')}</p>}
    {celebrating && teams.ownTeamIndex !== null && <CelebrationPicker state={state} stage={stage} teamIndex={teams.ownTeamIndex} disabled={disabled} send={send}
      current={teams.teams.find(team => team.index === teams.ownTeamIndex)?.celebration} onClose={() => setCelebrating(false)} />}
  </div>;
}

type Team = Teams['teams'][number];
/** Text that reads on a team's colour: near-black on light colours, white on the rest. */
export const inkOn = (color: string) => contrast('#000000', color) >= contrast('#ffffff', color) ? '#141414' : '#ffffff';

/** A phone while teams are made, for the editor's preview: the room's own title and team tiles, nobody in them yet. */
export function TeamPickPreview({ teams, formation }: { teams: { name: string; color: string }[]; formation: Teams['formation'] }) {
  const s = useTexts('social');
  const chooser = formation === 'players';
  return <div className="team-forming team-board is-phone" aria-hidden="true" style={{ '--teams': teams.length } as React.CSSProperties}>
    <p className="tb-title">{s(chooser ? 'joinTeam' : formation === 'host' ? 'hostMakes' : 'teamsTitle')}</p>
    {chooser ? <div className="tb-tiles">{teams.map((team, index) => <div key={index} className="tb-tile" style={{ '--team': team.color, '--team-ink': inkOn(team.color) } as React.CSSProperties}>
      <strong className="tb-tile-name">{team.name}</strong><span className="tb-tile-foot"><span>{s('playersN', { count: 0 })}</span></span></div>)}</div>
      : <p className="tb-note">{p(how[formation])}</p>}
  </div>;
}

/**
 * Players pick or see their team; the shared screen shows who is where (boards SPhone_teams, STv_teams).
 * A phone that picks shows each team as one big button in its colour, like the answer tiles; captain votes, the
 * team's name, colour and celebration stay with your own team, under them. Once the host starts the round with
 * these teams, everyone gets *These are the teams* (TeamReveal) instead.
 */
function TeamBoard({ state, stage, teams, disabled, send, chip, onCelebrate, celebrating, onCloseCelebrate, preview = false }: {
  state: RoomSnapshot; stage: Stage; teams: Teams; disabled: boolean; send: Send; chip: (id: string, team?: Team) => React.ReactNode;
  onCelebrate: () => void; celebrating: boolean; onCloseCelebrate: () => void; preview?: boolean;
}) {
  const s = useTexts('social'); const c = useTexts('celebration'); const look = useText();
  if (!teams.forming) return <TeamReveal state={state} teams={teams} preview={preview} />;
  const player = state.role === 'player'; const chooser = player && teams.formation === 'players' && stage.status === 'ACTIVE';
  const captains = teams.answers === 'captain';
  const voter = captains && teams.captainPick === 'elected' && player && stage.status === 'ACTIVE';
  const mine = teams.teams.find(team => team.index === teams.ownTeamIndex);
  const taken = new Set(teams.teams.filter(other => other.index !== mine?.index).map(other => other.color));
  // Teams name themselves (when the scene lets them): the captain when the team has one, else anyone in it.
  const naming = Boolean(player && mine && teams.namesBy === 'teams' && stage.status === 'ACTIVE');
  const namer = naming && (!captains || !mine!.captainId || mine!.captainId === state.selfPlayerId);
  const count = (team: Team) => team.targetSize !== null ? `${team.memberIds.length} / ${team.targetSize}` : s(team.memberIds.length === 1 ? 'playerOne' : 'playersN', { count: team.memberIds.length });
  const title = s(teams.formation === 'players' ? 'joinTeam' : teams.formation === 'host' ? 'hostMakes' : 'teamsTitle');
  const faces = (team: Team, size: number) => team.memberIds.length > 0 && <span className="tb-faces" aria-hidden="true">{team.memberIds.slice(0, 5).map(id => <Avatar key={id} look={lookOf(state, id)} size={size} />)}</span>;
  // A phone: each team one big tile in its colour (tap to join when players choose); the shared screen: the board's cards.
  const tile = (team: Team) => {
    const own = team.index === teams.ownTeamIndex; const full = team.targetSize !== null && team.memberIds.length >= team.targetSize;
    const body = <><strong className="tb-tile-name">{team.name}</strong>
      <span className="tb-tile-foot">{faces(team, 26)}<span>{count(team)}</span>
        {team.startMilli !== undefined && <span>· {p('startsWith', { points: formatPoints(team.startMilli) })}</span>}</span>
      {own && <span className="tb-tile-mine"><Icon name="check" size={16} />{s('youreInTeam')}</span>}</>;
    const style = { '--team': team.color, '--team-ink': inkOn(team.color) } as React.CSSProperties;
    return chooser ? <button key={team.index} type="button" aria-pressed={own} className={`tb-tile${own ? ' mine' : ''}${mine && !own ? ' other' : ''}`} style={style}
      aria-label={p(own ? 'youAreIn' : full ? 'isFull' : 'join', { team: team.name })} disabled={disabled || (full && !own)}
      onClick={() => { if (!own) send('teams.choose', { stageRunId: stage.id, teamIndex: team.index }); }}>{body}</button>
      : <div key={team.index} role="listitem" className={`tb-tile${own ? ' mine' : ''}${mine && !own ? ' other' : ''}`} style={style}>{body}</div>;
  };
  const card = (team: Team) => <div key={team.index} role="listitem" className="tb-card" style={{ '--team': team.color } as React.CSSProperties}>
    <span className="tb-head"><strong className="tb-name">{team.name}</strong><span className="tb-count">{count(team)}</span></span>
    {team.memberIds.length ? <ul className="tb-chips">{team.memberIds.map(id => <li key={id}><Avatar look={lookOf(state, id)} size={30} /><span>{nameOf(state, id)}</span>
      {captains && team.captainId === id && <span className="team-crown"><Icon name="crown" size={16} label="captain" /></span>}</li>)}</ul> : <p className="tb-names">{p('nobody')}</p>}
    {team.startMilli !== undefined && <span className="team-start">{p('startsWith', { points: formatPoints(team.startMilli) })}</span>}
  </div>;
  // In the host's preview the stage card already names the board, so the host's own tools keep the region 'Team forming'.
  return <div {...(preview ? {} : { role: 'region', 'aria-label': p('teamForming') })} className={`team-forming team-board${player ? ' is-phone' : ''}`} style={{ '--teams': teams.teams.length } as React.CSSProperties}>
    <p className="tb-title" aria-hidden="true">{title}</p>
    {player ? <>
      {/* Someone else makes the teams: your own team as one tile, once you are in one. */}
      <div className="tb-tiles" role={chooser ? 'group' : 'list'} aria-label={s('teamsLabel')}>{(chooser ? teams.teams : mine ? [mine] : []).map(tile)}</div>
      {/* How the teams are made (drawn at random, by the host…), when you do not pick yourself. */}
      {!chooser && <p className="tb-note">{state.arcade && teams.formation === 'random' ? p('leaderShuffle') : p(how[teams.formation])} {look('wait.forming')}</p>}
      {/* Your own team: vote for its captain, pick its colour, name it, choose its celebration. */}
      {mine && <div className="tb-own">
        {namer && <TeamName key={mine.name} name={mine.name} label={p('ourName')} disabled={disabled} className="tb-name-edit" visibleLabel
          onSave={name => send('teams.name', { stageRunId: stage.id, teamIndex: mine.index, name })} />}
        {naming && !namer && <p className="team-vote-note">{p('captainNames', { name: nameOf(state, mine.captainId!) })}</p>}
        {voter && mine.memberIds.length > 1 && <><p className="team-vote-note" role="status">{teams.ownCaptainVote ? p('votedFor', { name: nameOf(state, teams.ownCaptainVote) }) : p('voteCaptain')}</p>
          <ul className="team-members">{mine.memberIds.map(id => chip(id, mine))}</ul></>}
        {teams.colorsBy === 'teams' && <div className="team-swatches" role="radiogroup" aria-label={p('ourColour')}>{TEAM_SWATCHES.map(swatch =>
          <button key={swatch} type="button" role="radio" aria-checked={swatch === mine.color} disabled={disabled || taken.has(swatch)} style={{ background: swatch }}
            aria-label={taken.has(swatch) ? p('colourTaken', { colour: swatchName(swatch) }) : swatchName(swatch)} title={swatchName(swatch)}
            onClick={() => { if (swatch !== mine.color) send('teams.color', { stageRunId: stage.id, teamIndex: mine.index, color: swatch }); }} />)}</div>}
        {stage.status === 'ACTIVE' && <button type="button" className="ghost team-celebrate" disabled={disabled} onClick={onCelebrate}><Icon name="party-popper" size={16} /> {c('ours')}</button>}
      </div>}
    </> : <>
      <div className="tb-cards" role="list" aria-label={s('teamsLabel')}>{teams.teams.map(card)}</div>
      {teams.unassignedIds.length > 0 && <div className="tb-bench"><p>{p('notInTeam')}</p><ul className="tb-chips">{teams.unassignedIds.map(id =>
        <li key={id}><Avatar look={lookOf(state, id)} size={30} /><span>{nameOf(state, id)}</span></li>)}</ul></div>}
    </>}
    {celebrating && teams.ownTeamIndex !== null && <CelebrationPicker state={state} stage={stage} teamIndex={teams.ownTeamIndex} disabled={disabled} send={send}
      current={mine?.celebration} onClose={onCloseCelebrate} />}
  </div>;
}

/**
 * *These are the teams*, once the host starts the round with them: on the shared screen every team as a column in
 * its colour with all its players; on a phone only your own team, big, in its colour. The team scene keeps it until
 * the next scene; a round that made its teams first shows it for a few seconds over its start (TeamRevealOverlay).
 */
export function TeamReveal({ state, teams, preview = false, overlay = false }: { state: RoomSnapshot; teams: Teams; preview?: boolean; overlay?: boolean }) {
  const s = useTexts('social');
  const player = state.role === 'player';
  const mine = teams.teams.find(team => team.index === teams.ownTeamIndex);
  const captains = teams.answers === 'captain';
  if (player) return <div {...(preview ? {} : { role: 'region', 'aria-label': s('theseTeams') })} className={`team-reveal is-phone${overlay ? ' is-overlay' : ''}`}
    style={mine ? { '--team': mine.color, '--team-ink': inkOn(mine.color) } as React.CSSProperties : undefined}>
    {mine ? <>
      <p className="tr-kicker">{s('youreOnTeam')}</p>
      <p className="tr-team">{mine.celebration && <span className="tr-emoji" aria-hidden="true">{mine.celebration.emoji}</span>}{mine.name}</p>
      <span className="tr-faces" aria-hidden="true">{mine.memberIds.slice(0, 8).map(id => <Avatar key={id} look={lookOf(state, id)} size={44} />)}</span>
      <p className="tr-mates">{list(state, mine.memberIds)}</p>
    </> : <p className="tr-team tr-out">{s('sitOut')}</p>}
  </div>;
  return <div {...(preview ? {} : { role: 'region', 'aria-label': s('theseTeams') })} className={`team-reveal${overlay ? ' is-overlay' : ''}`} style={{ '--teams': teams.teams.length } as React.CSSProperties}>
    <p className="tr-title">{s('theseTeams')}</p>
    <ul className="tr-columns">{teams.teams.map((team, at) => <li key={team.index} className="tr-column" style={{ '--team': team.color, '--team-ink': inkOn(team.color), '--at': at } as React.CSSProperties}>
      <p className="tr-column-head">{team.celebration && <span aria-hidden="true">{team.celebration.emoji}</span>}<strong>{team.name}</strong></p>
      <ul className="tr-members">{team.memberIds.map(id => <li key={id}><Avatar look={lookOf(state, id)} size={40} /><span>{nameOf(state, id)}</span>
        {captains && team.captainId === id && <Icon name="crown" size={18} label="captain" />}</li>)}</ul>
    </li>)}</ul>
  </div>;
}

/** A round that made its own teams first: *These are the teams* for a few seconds as the round starts, on the shared screen and phones. */
export function TeamRevealOverlay({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const forming = stage.teams?.forming; const seen = useRef<{ id: string; forming: boolean } | null>(null);
  const [shownFor, setShownFor] = useState<string | null>(null);
  useEffect(() => {
    const before = seen.current; seen.current = { id: stage.id, forming: Boolean(forming) };
    if (stage.kind === 'teams' || !before || before.id !== stage.id || !before.forming || forming) return;
    setShownFor(stage.id);
    const timer = setTimeout(() => setShownFor(null), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [stage.id, stage.kind, forming]);
  if (shownFor !== stage.id || !stage.teams || stage.teams.forming) return null;
  return <div className="team-reveal-layer" onClick={() => setShownFor(null)}><TeamReveal state={state} teams={stage.teams} overlay /></div>;
}
const REVEAL_MS = 5000;

/** During a team round: who is in which team. */
/** “Ben and Cleo”: the names, joined for a sentence. */
export const nameList = (state: RoomSnapshot, ids: string[]) => list(state, ids);

/** A team's name to type: saved when the field is left or on Enter; an empty field goes back to the name. */
function TeamName({ name, label, disabled, onSave, className, visibleLabel = false }: { name: string; label: string; disabled: boolean; onSave: (name: string) => void; className: string; visibleLabel?: boolean }) {
  const [text, setText] = useState(name);
  const save = () => { const next = text.trim().slice(0, 30); if (!next) { setText(name); return; } if (next !== name) onSave(next); };
  const input = <input value={text} maxLength={30} disabled={disabled} aria-label={visibleLabel ? undefined : label} enterKeyHint="done"
    onChange={event => setText(event.target.value)} onBlur={save} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { setText(name); } }} />;
  return visibleLabel ? <label className={className}>{label}{input}</label> : <span className={className}>{input}</span>;
}

/** The host types what a team starts with (whole or decimal points); saved when the field is left or on Enter. */
function StartTotal({ team, milli, disabled, onSave }: { team: string; milli: string; disabled: boolean; onSave: (amountMilli: string) => void }) {
  const [text, setText] = useState(formatPoints(milli).replace('−', '-'));
  const save = () => {
    const value = Number(text.replace(',', '.'));
    if (!text.trim() || !Number.isFinite(value) || Math.abs(value) >= 1e9) { setText(formatPoints(milli).replace('−', '-')); return; }
    const next = String(Math.round(value * 1000)); if (next !== milli) onSave(next === '-0' ? '0' : next);
  };
  return <label className="team-start team-start-edit">{p('startsLabel', { team })}
    <input type="number" inputMode="decimal" step="any" value={text} disabled={disabled} onChange={event => setText(event.target.value)}
      onBlur={save} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>;
}

export function TeamSummary({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const teams = stage.teams; if (!teams || teams.forming) return null;
  const mine = ownTeam(teams);
  // A player sees their team as a coloured flag in the round bar (with the team mates under its (i)).
  if (state.role === 'player') return mine ? null : <p className="team-summary">{p('sitOut')}</p>;
  // Host and shared screen: the same coloured columns as while picking, smaller.
  return <ul className="team-columns compact" aria-label={p('teams')}>{teams.teams.map(team => <li key={team.index} className="team-column" style={{ '--team': team.color } as React.CSSProperties}>
    <div className="team-column-head"><strong>{team.name}</strong><span className="team-count"> · {team.memberIds.length}</span></div>
    <p className="team-names">{list(state, team.memberIds)}{team.captainId && teams.answers === 'captain' ? p('captainSummary', { name: nameOf(state, team.captainId) }) : ''}</p></li>)}</ul>;
}

export const teamName = (state: RoomSnapshot, teamId: string) => state.view.stage?.teams?.teams.find(team => team.teamId === teamId)?.name ?? state.view.teamStandings.find(team => team.teamId === teamId)?.name ?? 'A team';

/** `bars`: the shared screen at a team scoreboard (board RTv_teams): a column per team, as tall as its share of the leader's points. */
export function TeamStandings({ state, bars = false }: { state: RoomSnapshot; bars?: boolean }) {
  const rows = state.view.teamStandings; if (!rows.length) return null;
  if (bars) { const top = rows.reduce((most, row) => Math.max(most, Number(row.amountMilli)), 0);
    return <ol className="team-bars" aria-label={p('teams')}>{rows.map(row => <li key={row.teamId}>
      <strong className="team-bar-points">{formatPoints(row.amountMilli)}</strong>
      <span className="team-bar" aria-hidden="true" style={{ height: `${top > 0 ? Math.max(8, Math.round(Math.max(0, Number(row.amountMilli)) / top * 78)) : 8}%`, background: row.color }}>{row.celebration?.emoji}</span>
      <span className="team-bar-name">{row.name}</span><span className="team-bar-members">{list(state, row.memberIds)}</span></li>)}</ol>; }
  return <><h3>{p('teams')}</h3><ol className="scoreboard">{rows.map(row => <li key={row.teamId}><span className="score-name">{row.name} · {list(state, row.memberIds)}</span><span className="score-points">{formatPoints(row.amountMilli)}</span></li>)}</ol></>;
}
