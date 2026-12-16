import { teamsSetUp } from './host/primary-step.js';
import { useEffect, useRef, useState } from 'react';
import { TEAM_SWATCHES, type RoomSnapshot } from '@party/contracts';
import { ColorPicker } from '../ui/color-picker.js';
import { Avatar } from '../players/avatar.js';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { CelebrationPicker } from './celebration.js';
import { formatPoints } from './results.js';
import { Icon } from '../presentation/icons.js';
import { TeamChips } from './question-stage.js';
import './social-stages.css';
import { colourName, how, list, lookOf, nameOf, p, solid, swatchName, TeamName, type Send, type Stage, type Teams } from './team-parts.js';
import { TeamBoard, TeamReveal, useSetUpStart } from './team-board.js';
export { TeamBoard, TeamReveal, nameList } from './team-board.js';
export { inkOn } from './team-parts.js';

const pointsText = { team: 'pTeam', members: 'pMembers', both: 'pBoth' } as const satisfies Record<Teams['points'], TextKeyOf<'play'>>;

export const captainAnswers = (teams: Teams | null) => Boolean(teams && !teams.forming && teams.answers === 'captain');
export const ownTeam = (teams: Teams | null) => teams?.teams.find(team => team.index === teams.ownTeamIndex);

/**
 * Forming: every team as a coloured column with its players, for everyone. The host taps a player and then a
 * team (or drags with a mouse), makes captains, adds and removes teams and shuffles; starting the round is the
 * big button in the host controls. Players who choose tap their team's big button.
 */
export function TeamForming({ state, stage, disabled, send, asScreen = false }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send; asScreen?: boolean }) {
  const [picked, setPicked] = useState<string | null>(null); const [celebrating, setCelebrating] = useState(false); const c = useTexts('celebration');
  const done = useSetUpStart(stage, stage.teams);
  const teams = stage.teams; if (!teams) return null;
  const host = state.role === 'host';
  // Once the host confirmed the teams, the team scene shows them as they are (read-only) until the next scene; the host's own tools are done.
  if (!teams.forming && (stage.kind !== 'teams' || (host && !asScreen))) return null;
  // The second of three steps: the teams are fixed and each names itself; who is in which team no longer changes.
  const naming = Boolean(teams.naming);
  const chooser = state.role === 'player' && teams.forming && !naming && teams.formation === 'players' && stage.status === 'ACTIVE';
  const captains = teams.answers === 'captain';
  // Elected captains: a player taps a teammate to vote; everyone sees the votes so far.
  const elected = captains && teams.captainPick === 'elected';
  const voter = elected && teams.forming && !naming && state.role === 'player' && stage.status === 'ACTIVE';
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
    return <li key={id}>{host && !naming ? <button type="button" className="team-chip" aria-pressed={picked === id} disabled={disabled} draggable={!disabled}
      onDragStart={event => { event.dataTransfer.setData('text/plain', id); event.dataTransfer.effectAllowed = 'move'; }}
      onClick={() => setPicked(picked === id ? null : id)}>{label}</button> : <span className="team-chip">{label}</span>}</li>;
  };
  const dropTo = (teamIndex: number | null) => host && !naming ? {
    onDragOver: (event: React.DragEvent) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; },
    onDrop: (event: React.DragEvent) => { event.preventDefault(); const id = event.dataTransfer.getData('text/plain'); if (id) assign(id, teamIndex); },
  } : {};
  // Players and the shared screen: the teams as cards (boards SPhone_teams, STv_teams). The host keeps every tool below.
  // The host's preview of the shared screen shows what the room sees; the host's tools are next to it.
  if (!host || asScreen) return <TeamBoard state={state} stage={stage} teams={teams} disabled={disabled} send={send} onCelebrate={() => setCelebrating(true)}
    celebrating={celebrating} onCloseCelebrate={() => setCelebrating(false)} preview={host} />;
  return <div role="region" aria-label={p('teamForming')} className="team-forming">
    <div className="team-forming-head">
      <h3>{p(teams.scope === 'game' ? 'forGame' : 'forRound')}</h3>
      {/* Pick teams' steps are in the host's roadmap under the screen (host/step-list.tsx); a host phone keeps them here. */}
      {stage.kind === 'teams' && !asScreen && state.role !== 'host' && <TeamSteps naming={naming} setUp={teamsSetUp(teams)} />}
      {naming ? <p>{p('namingHost')}{host && <> <button type="button" className="ghost team-step-back" disabled={disabled} onClick={() => send('teams.step', { stageRunId: stage.id, step: 'make' })}>
        <Icon name="arrow-left" size={14} /> {translate('host-room', 'teamsBackStep')}</button></>}
        {/* Teams that have not named themselves get their colour's name (board TM_setup); the host then moves on. */}
        {host && teams.namesBy === 'teams' && teams.teams.some(team => !done(team) && colourName(team.color) && colourName(team.color) !== team.name) && <button type="button" className="ghost team-name-rest"
          disabled={disabled} title={p('tpNameRestHint')} onClick={() => { for (const team of teams.teams) { const name = colourName(team.color); if (!done(team) && name && name !== team.name) send('teams.name', { stageRunId: stage.id, teamIndex: team.index, name }); } }}>
          <Icon name="pencil" size={14} /> {p('tpNameRest')}</button>}</p>
      : <p>{host ? (picked ? p(captains && pickedTeam ? 'tapTeamOrCaptain' : 'tapTeamFor', { name: nameOf(state, picked) }) : p('tapPlayer')) : state.arcade && teams.formation === 'random' ? p('leaderShuffle') : p(how[teams.formation])}
        {' '}{p(captains ? 'captainsAnswer' : 'everyoneAnswers')} {p(pointsText[teams.points])}{host && elected ? ` ${p('electHint')}` : ''}
        {teams.carryover === 'redistribute' ? ` ${p('carryShare')}` : teams.carryover === 'manual' ? ` ${p(host ? 'carryManualHost' : 'carryManual')}` : ''}</p>}
      {/* The host chooses how captains are picked: assigned (the host, else at random) or elected by each team. */}
      {host && captains && !naming && <div className="team-captain-pick"><span id={`captain-pick-${stage.id}`}>{p('captainsBy')}</span>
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
          {host && !naming && teams.teams.length > 1 && <button type="button" className="team-remove danger" disabled={disabled} aria-label={p('removeTeam', { team: team.name })} onClick={() => send('teams.remove', { stageRunId: stage.id, teamIndex: team.index })}>×</button>}</div>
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
      {host && !naming && teams.teams.length < 12 && <li className="team-column add"><button type="button" className="team-add" disabled={disabled} onClick={() => send('teams.add', { stageRunId: stage.id })}>+ Add team</button></li>}
    </ul>
    {!naming && (teams.unassignedIds.length > 0 || (host && pickedTeam)) && <div className="team-bench" {...dropTo(null)}>
      <p>{p('notInTeam')}</p>
      {teams.unassignedIds.length > 0 && <ul className="team-members">{teams.unassignedIds.map(id => chip(id))}</ul>}
      {host && picked && pickedTeam && <button type="button" className="team-put" disabled={disabled} onClick={() => assign(picked, null)}>Take {nameOf(state, picked)} out of the teams</button>}
    </div>}
    {host && !naming && <div className="actions team-actions">
      {picked && pickedTeam && captains && pickedTeam.captainId !== picked && <button type="button" disabled={disabled} onClick={() => { send('teams.captain', { stageRunId: stage.id, playerId: picked }); setPicked(null); }}>Make {nameOf(state, picked)} captain</button>}
      <button type="button" className="ghost" disabled={disabled} onClick={() => { send('teams.shuffle', { stageRunId: stage.id }); setPicked(null); }}>{p('shuffle')}</button>
      <button type="button" className="ghost" disabled={disabled} onClick={() => { send('teams.shuffle', { stageRunId: stage.id, method: 'skill' }); setPicked(null); }}>{p('balanceSkill')}</button>
    </div>}
    {host && teams.teams.every(team => team.memberIds.length === 0) && <p className="wait-note">{p('putOne')}</p>}
    {celebrating && teams.ownTeamIndex !== null && <CelebrationPicker state={state} stage={stage} teamIndex={teams.ownTeamIndex} disabled={disabled} send={send}
      current={teams.teams.find(team => team.index === teams.ownTeamIndex)?.celebration} onClose={() => setCelebrating(false)} />}
  </div>;
}

/** A Pick teams scene's three steps for the host (owner, 15 Dec 2026): make the teams, name them, show them. */
// `setUp`: the scene lets teams name themselves or pick their colour; without it the second step is skipped (owner, 16 Dec 2026).
function TeamSteps({ naming, setUp }: { naming: boolean; setUp: boolean }) {
  const steps = [p('teamsStep1'), p('teamsStep2'), p('teamsStep3')];
  const current = naming ? 1 : 0;
  return <ol className="team-steps">{steps.map((step, index) => <li key={step} aria-current={index === current ? 'step' : undefined} data-done={index < current || undefined}
    data-skipped={index === 1 && !setUp || undefined} title={index === 1 && !setUp ? p('nothingToSetUp') : undefined}>
    <span className="team-step-n" aria-hidden="true">{index < current ? <Icon name="check" size={10} /> : index + 1}</span>{step}</li>)}</ol>;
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
  // Host and shared screen: the teams as a slim row of chips (board QTv_team), not boxes over the scene.
  return <div className="q-team-chips team-chip-row"><TeamChips teams={teams.teams} /></div>;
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
