import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { TEAM_SWATCHES, type RoomSnapshot, type TeamScreen } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { useTexts } from '../i18n/texts.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { useText } from '../presentation/look.js';
import { CelebrationPicker } from './celebration.js';
import { ColorPicker } from '../ui/color-picker.js';
import { formatPoints } from './results.js';
import { teamsSetUp } from './host/primary-step.js';
import { inkOn, list, lookOf, nameOf, p, solid, swatchName, TeamName, teamStepOf, type Send, type Stage, type Team, type Teams, type TeamStep } from './team-parts.js';
import './team-board.css';

/**
 * Pick teams in the room (page 39, boards TM_make, TM_setup, TM_final): the shared screen and the phones in the game's
 * look, in three steps (Make teams › Set up › Final teams). The host's own tools stay in teams.tsx (TeamForming).
 * A team round that makes its own teams uses the same board without the steps.
 */

const STEPS: { key: TeamStep; text: 'teamsStep1' | 'teamsStep2' | 'teamsStep3' }[] = [{ key: 'make', text: 'teamsStep1' }, { key: 'setup', text: 'teamsStep2' }, { key: 'final', text: 'teamsStep3' }];

/** The three steps as a small stepper (the shared screen's head line); the one on screen filled, the ones done ticked. Set up is faded when the scene skips it. */
export function TeamStepper({ teams, own }: { teams: Teams; own?: TeamScreen | undefined }) {
  // The scene's own step names and its switch to leave the chip out (owner, 16 Dec 2026).
  if (own?.hideSteps) return null;
  const at = STEPS.findIndex(step => step.key === teamStepOf(teams)); const skipsSetUp = teams.forming && !teams.naming && !teamsSetUp(teams);
  return <ol className="tp-stepper" aria-label={p('teamsSteps')}>{STEPS.map((step, index) => <li key={step.key} aria-current={index === at ? 'step' : undefined}
    data-done={index < at || undefined} data-skipped={(index === 1 && skipsSetUp) || undefined} title={index === 1 && skipsSetUp ? p('nothingToSetUp') : undefined}>
    <span className="tp-step-dot" aria-hidden="true">{index < at ? <Icon name="check" size={10} /> : index + 1}</span>{stepName(index, own)}</li>)}</ol>;
}

/** The phone's head line on a Pick teams scene: *Set up · 2 of 3*. */
export const teamStepLine = (teams: Teams, own?: TeamScreen) => { const at = STEPS.findIndex(step => step.key === teamStepOf(teams)); return p('tpStepOf', { step: stepName(at, own), n: at + 1 }); };
/** A step's name in the chip: the scene's own, or the standard one. */
export const stepName = (index: number, own?: TeamScreen) => own?.steps?.[index]?.trim() || p(STEPS[index]!.text);

// A chip on a team colour moves away from its ink (lighter under dark text, darker under white), so the text keeps its contrast.
const teamStyle = (team: { color: string }) => { const ink = inkOn(team.color);
  return { '--team': team.color, '--team-ink': ink, '--team-chip': ink === '#ffffff' ? 'rgb(0 0 0 / .22)' : 'rgb(255 255 255 / .3)' } as CSSProperties; };

/** What each team started Set up with, so the shared screen can say which teams are done (it has no Ready message of its own). */
export function useSetUpStart(stage: Stage, teams: Teams | null | undefined) {
  const start = useRef<{ id: string; teams: Map<number, string> } | null>(null);
  if (teams?.forming && teams.naming && start.current?.id !== stage.id) start.current = { id: stage.id, teams: new Map(teams.teams.map(team => [team.index, `${team.name}|${team.color}`])) };
  if (!teams?.naming && start.current?.id === stage.id) start.current = null;
  return (team: Team) => { const was = start.current?.teams.get(team.index); return was !== undefined && was !== `${team.name}|${team.color}`; };
}

/** A team's footer line on the shared screen: who leads the captain vote, or Ready / … is choosing in Set up. */
function cardFoot(state: RoomSnapshot, teams: Teams, team: Team, step: TeamStep, ready: (team: Team) => boolean): { text: string; icon: IconName; state?: 'ok' | 'busy' } | null {
  const elected = teams.answers === 'captain' && teams.captainPick === 'elected';
  if (step === 'make' && elected && team.memberIds.length > 1) {
    const voted = (team.captainVotes ?? []).reduce((sum, vote) => sum + vote.count, 0); const total = team.memberIds.length;
    return { icon: 'vote', text: voted === 0 ? p('tpNoVotes') : team.captainId ? p('tpLeads', { name: nameOf(state, team.captainId), count: voted, total }) : p('tpTie', { count: voted, total }) };
  }
  if (step !== 'setup') return null;
  if (ready(team)) return { icon: 'circle-check', text: p('tpReady'), state: 'ok' };
  const chooser = teams.answers === 'captain' && team.captainId ? nameOf(state, team.captainId) : null;
  return { icon: 'pencil', text: chooser ? p('tpChoosing', { name: chooser }) : p('tpTeamChoosing'), state: 'busy' };
}

/** A team on the shared screen: a band in its colour with its name, its players, free spots and a footer line. */
function TeamCard({ state, teams, team, step, ready, at, tinted = false }: { state: RoomSnapshot; teams: Teams; team: Team; step: TeamStep; ready: (team: Team) => boolean; at: number; tinted?: boolean }) {
  const s = useTexts('social');
  const captains = teams.answers === 'captain'; const voting = step === 'make' && captains && teams.captainPick === 'elected';
  const count = step === 'make' ? team.targetSize !== null ? `${team.memberIds.length} / ${team.targetSize}` : s(team.memberIds.length === 1 ? 'playerOne' : 'playersN', { count: team.memberIds.length }) : '';
  const members = step === 'make' ? team.memberIds : [...team.memberIds].sort((a, b) => (b === team.captainId ? 1 : 0) - (a === team.captainId ? 1 : 0));
  const free = step === 'make' && team.targetSize !== null ? Math.max(0, team.targetSize - team.memberIds.length) : 0;
  const foot = cardFoot(state, teams, team, step, ready);
  return <li className={`tp-card${tinted ? ' is-final' : ''}`} style={{ ...teamStyle(team), '--at': at } as CSSProperties}>
    <div className="tp-card-head">{team.celebration && <span className="tp-card-emoji" aria-hidden="true">{team.celebration.emoji}</span>}
      <span className="tp-card-names"><strong>{team.name}</strong>{team.celebration?.text && <span className="tp-card-cheer">“{team.celebration.text}”</span>}</span>
      {count && <span className="tp-card-count">{count}</span>}</div>
    <ul className="tp-card-members">
      {members.map(id => { const votes = voting ? team.captainVotes?.find(vote => vote.playerId === id)?.count : undefined;
        return <li key={id} data-leads={(voting && team.captainId === id) || undefined}><Avatar look={lookOf(state, id)} size={34} /><span className="tp-member-name">{nameOf(state, id)}</span>
          {captains && !voting && team.captainId === id && <Icon name="crown" size={20} label={p('captainOf', { name: nameOf(state, id) })} />}
          {votes ? <span className="tp-member-votes">{p('voteCount', { count: votes })}</span> : null}</li>; })}
      {Array.from({ length: free }, (_, index) => <li key={`free-${index}`} className="tp-free"><span className="tp-free-dot" aria-hidden="true" />{p('tpFreeSpot')}</li>)}
    </ul>
    {team.startMilli !== undefined && <p className="tp-card-start">{p('startsWith', { points: formatPoints(team.startMilli) })}</p>}
    {foot && <p className="tp-card-foot" data-state={foot.state}><Icon name={foot.icon} size={18} />{foot.text}</p>}
  </li>;
}

/** The heading over the teams on the shared screen: a small kicker and the big line. */
function Heading({ kick, title }: { kick: string; title: ReactNode }) {
  return <div className="tp-heading"><span className="tp-kick">{kick}</span>{typeof title === 'object' && title !== null ? <div className="tp-title">{title}</div> : <p className="tp-title">{title}</p>}</div>;
}

/** The shared screen's kicker and title while the teams are made or set up. */
export function screenHeading(teams: Pick<Teams, 'answers' | 'captainPick' | 'formation'>, step: TeamStep, own?: TeamScreen): [string, string] {
  const [kick, title] = standardHeading(teams, step);
  const mine = step === 'make' ? own?.make : step === 'setup' ? own?.setup : undefined;
  return [mine?.kick ?? kick, mine?.title ?? title];
}
/** The standard small line and heading of a step (what the scene's own words replace). */
export function standardHeading(teams: Pick<Teams, 'answers' | 'captainPick' | 'formation'>, step: TeamStep): [string, string] {
  if (step === 'setup') return [p('tpKickSetup'), p('namingScreen')];
  if (teams.answers === 'captain' && teams.captainPick === 'elected') return [p('tpKickVote'), p('tpTitleVote')];
  return teams.formation === 'players' ? [p('tpKickMake'), p('tpTitleChoose')] : teams.formation === 'host' ? [p('tpKickMake'), p('tpTitleHost')]
    : [p(teams.formation === 'skill' ? 'tpKickSkill' : 'tpKickRandom'), p('tpTitleDrawn')];
}


/**
 * A team's own colour, past the twelve swatches (owner, 16 Dec 2026): the app's colour picker, solid colours only.
 * What is picked is sent once the player stops for a moment, not on every step of a drag; a colour another team
 * has is not sent.
 */
function OwnColour({ color, taken, disabled, onPick }: { color: string; taken: Set<string>; disabled: boolean; onPick: (color: string) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const own = !(TEAM_SWATCHES as readonly string[]).includes(color);
  const pick = (hex: string) => {
    const next = solid(hex); clearTimeout(timer.current);
    if (next === color || taken.has(next)) return;
    timer.current = setTimeout(() => onPick(next), 300);
  };
  return <div className="tp-own-colour" data-on={own || undefined} aria-disabled={disabled || undefined}>
    <ColorPicker opaque value={color} label={p('tpOwnColour')} title={p('tpOwnColour')} suggestions={TEAM_SWATCHES.filter(swatch => !taken.has(swatch))} onChange={pick}>
      <span className="tp-own-colour-text">{p('tpOwnColour')}{own && <small>{color.toUpperCase()}</small>}</span>
      {own && <Icon name="check" size={18} />}
    </ColorPicker>
  </div>;
}

/**
 * Players pick or see their team; the shared screen shows who is where. Once the host confirms the teams, everyone gets
 * the final teams (TeamReveal) instead. `chip`: the host's own player chip, for votes in the host's preview.
 */
export function TeamBoard({ state, stage, teams, disabled, send, onCelebrate, celebrating, onCloseCelebrate, preview = false }: {
  state: RoomSnapshot; stage: Stage; teams: Teams; disabled: boolean; send: Send;
  onCelebrate: () => void; celebrating: boolean; onCloseCelebrate: () => void; preview?: boolean;
}) {
  // The game's own words while the teams are made (Game texts › wait.forming).
  const look = useText();
  const s = useTexts('social'); const c = useTexts('celebration');
  const ready = useSetUpStart(stage, teams);
  // A team scene's own title is the final step's heading (owner, 14 Dec 2026), in place of *These are the teams*.
  const sceneTitle = stage.kind === 'teams' && stage.prompt.trim() ? stage.prompt : undefined;
  if (!teams.forming) return <TeamReveal state={state} teams={teams} preview={preview} title={sceneTitle} kick={stage.teamScreen?.final?.kick} />;
  const step = teamStepOf(teams); const namingStep = step === 'setup';
  const player = state.role === 'player'; const active = stage.status === 'ACTIVE';
  const chooser = player && !namingStep && teams.formation === 'players' && active;
  const captains = teams.answers === 'captain';
  const voter = captains && !namingStep && teams.captainPick === 'elected' && player && active;
  const mine = teams.teams.find(team => team.index === teams.ownTeamIndex);
  const taken = new Set(teams.teams.filter(other => other.index !== mine?.index).map(other => other.color));
  // Teams name themselves and pick their colour when the scene lets them: on Pick teams in its second step, Set up (owner,
  // 16 Dec 2026), the captain when the team has one, else anyone in it; a team round that makes its teams has no such step.
  const settingUp = stage.kind !== 'teams' || namingStep;
  const naming = Boolean(player && mine && teams.namesBy === 'teams' && settingUp && active);
  const own = Boolean(player && mine && (!namingStep || !captains || !mine!.captainId || mine!.captainId === state.selfPlayerId));
  const namer = naming && own;
  const colours = Boolean(player && mine && teams.colorsBy === 'teams' && settingUp && own && active);
  const region = preview ? {} : { role: 'region', 'aria-label': p('teamForming') };

  // ——— Shared screen ———
  if (!player) {
    const [kick, title] = screenHeading(teams, step, stage.teamScreen);
    const picked = state.players.length - teams.unassignedIds.length;
    const readyCount = teams.teams.filter(ready).length;
    const foot = teams.unassignedIds.length > 0 ? null : step === 'setup' ? p('tpReadyCount', { count: readyCount, total: teams.teams.length })
      : captains && teams.captainPick === 'elected' ? p('tpFootCaptain') : teams.formation === 'random' || teams.formation === 'skill' ? p('tpFootMove') : null;
    return <div {...region} className="team-forming tp-board" data-many={teams.teams.length > 4 || undefined} style={{ '--teams': teams.teams.length } as CSSProperties}>
      <Heading kick={kick} title={title} />
      <ul className="tp-grid" aria-label={s('teamsLabel')}>{teams.teams.map((team, at) => <TeamCard key={team.index} state={state} teams={teams} team={team} step={step} ready={ready} at={at} />)}</ul>
      {teams.unassignedIds.length > 0 && <div className="tp-bench"><span className="tp-bench-label">{teams.formation === 'players' ? p('tpStillPicking') : p('notInTeam')}</span>
        <ul>{teams.unassignedIds.map(id => <li key={id}><Avatar look={lookOf(state, id)} size={30} />{nameOf(state, id)}</li>)}</ul>
        <span className="tp-bench-count">{p('tpPicked', { count: picked, total: state.players.length })}</span></div>}
      {foot && <p className="tp-foot">{foot}</p>}
    </div>;
  }

  // ——— Phone ———
  const mates = (team: Team, crowns: boolean) => <ul className="tp-mates">{team.memberIds.map(id => <li key={id}><Avatar look={lookOf(state, id)} size={22} />{nameOf(state, id)}
    {crowns && captains && team.captainId === id && <Icon name="crown" size={14} label={p('captainOf', { name: nameOf(state, id) })} />}</li>)}</ul>;
  const band = (team: Team, kick: string, withMates: boolean) => <div className="tp-band" style={teamStyle(team)}>
    <span className="tp-band-top">{team.celebration && <span className="tp-band-emoji" aria-hidden="true">{team.celebration.emoji}</span>}
      <span className="tp-band-names"><span className="tp-band-kick">{kick}</span><strong>{team.name}</strong>{team.celebration?.text && <span className="tp-band-cheer">“{team.celebration.text}”</span>}</span></span>
    {withMates && mates(team, step !== 'make')}</div>;
  const note = (icon: IconName, text: string, live = false) => <p className="tp-note" {...(live ? { role: 'status' } : {})}><Icon name={icon} size={18} />{text}</p>;
  const tile = (team: Team) => {
    const isMine = team.index === teams.ownTeamIndex; const full = team.targetSize !== null && team.memberIds.length >= team.targetSize && !isMine;
    const count = team.targetSize !== null ? `${team.memberIds.length} / ${team.targetSize}` : s(team.memberIds.length === 1 ? 'playerOne' : 'playersN', { count: team.memberIds.length });
    return <button key={team.index} type="button" className="tp-tile" aria-pressed={isMine} style={teamStyle(team)} data-full={full || undefined}
      aria-label={p(isMine ? 'youAreIn' : full ? 'isFull' : 'join', { team: team.name })} disabled={disabled || full}
      onClick={() => { if (!isMine) send('teams.choose', { stageRunId: stage.id, teamIndex: team.index }); }}>
      <span className="tp-tile-top"><strong>{team.name}</strong><span>{count}</span></span>
      <span className="tp-tile-foot"><span className="tp-tile-faces" aria-hidden="true">{team.memberIds.slice(0, 4).map(id => <Avatar key={id} look={lookOf(state, id)} size={24} />)}</span>
        {!isMine && <span>{p(full ? 'tpFull' : 'tpJoin')}</span>}</span>
      {isMine && <span className="tp-tile-mine"><Icon name="check" size={13} />{s('youreInTeam')}</span>}
    </button>;
  };
  const voteRows = mine && voter && mine.memberIds.length > 1 ? mine.memberIds.filter(id => id !== state.selfPlayerId).map(id => {
    const votes = mine.captainVotes?.find(vote => vote.playerId === id)?.count ?? 0; const on = teams.ownCaptainVote === id;
    return <li key={id}><button type="button" className="tp-vote" aria-pressed={on} aria-label={p('voteFor', { name: nameOf(state, id) })} disabled={disabled}
      onClick={() => send('teams.vote', { stageRunId: stage.id, playerId: id })}><Avatar look={lookOf(state, id)} size={38} />
      <span className="tp-vote-names"><strong>{nameOf(state, id)}</strong><span>{votes === 0 ? p('tpNoVoteYet') : votes === 1 ? p('tpVoteSoFar') : p('tpVotesSoFar', { count: votes })}</span></span>
      {on && <span className="tp-vote-mine"><Icon name="crown" size={14} />{p('tpYourVote')}</span>}</button></li>; }) : null;
  const chooses = namer || colours;
  const [title, sub] = chooser ? [p('tpJoinTitle'), p('tpJoinSub')]
    : voteRows ? [p('tpVoteTitle'), p('tpVoteSub')]
    : namingStep || (settingUp && chooses) ? (chooses ? [p('namingTitle'), captains && mine?.captainId ? p('tpCaptainChooses') : p('tpAnyoneChooses')] : [p('tpSettingUp'), ''])
    : [teams.formation === 'host' ? p('tpTitleHost') : teams.formation === 'skill' ? p('tpWaitSkill') : teams.formation === 'random' ? p('tpWaitDrawn') : p('tpJoinTitle'), p('tpWaitSub')];
  const swatches = colours && mine ? <div className="tp-field"><span className="tp-field-label" id={`tp-colour-${stage.id}`}>{p('tpColour')}</span>
    <div className="tp-swatches" role="radiogroup" aria-labelledby={`tp-colour-${stage.id}`}>{TEAM_SWATCHES.map(swatch => {
      const isTaken = taken.has(swatch); const on = swatch === mine.color;
      return <button key={swatch} type="button" role="radio" aria-checked={on} disabled={disabled || isTaken} style={{ background: swatch, color: inkOn(swatch) }}
        aria-label={isTaken ? p('colourTaken', { colour: swatchName(swatch) }) : swatchName(swatch)} title={swatchName(swatch)}
        onClick={() => { if (!on) send('teams.color', { stageRunId: stage.id, teamIndex: mine.index, color: swatch }); }}>
        {isTaken ? <Icon name="lock" size={14} /> : on ? <Icon name="check" size={18} /> : null}</button>; })}</div>
    <OwnColour color={mine.color} taken={taken} disabled={disabled} onPick={color => send('teams.color', { stageRunId: stage.id, teamIndex: mine.index, color })} />
    {taken.size > 0 && <span className="tp-field-hint">{p('tpLocked')}</span>}</div> : null;
  return <div {...region} className="team-forming tp-phone">
    <div className="tp-ptitle"><p className="tp-ptitle-main">{title}</p>{sub && <p className="tp-ptitle-sub">{sub}</p>}</div>
    {chooser && <div className="tp-tiles" data-many={teams.teams.length > 6 || undefined} role="group" aria-label={s('teamsLabel')}>{teams.teams.map(tile)}</div>}
    {!chooser && mine && band(mine, chooses ? p('tpPreview') : voteRows ? p('tpYourTeam') : namingStep ? p('tpYourTeam') : p('tpForNow'), !chooses && !voteRows)}
    {!chooser && !mine && note('users', p('notInTeam'))}
    {voteRows && <><ul className="tp-votes">{voteRows}</ul>
      {note('vote', teams.ownCaptainVote ? p('votedFor', { name: nameOf(state, teams.ownCaptainVote) }) : p('voteCaptain'), true)}</>}
    {/* Set up: the captain (else anyone in the team) names it and picks its colour; everyone can pick the celebration. */}
    {mine && chooses && <div className="tp-form">
      {namer && <TeamName key={mine.name} name={mine.name} label={p('tpName')} disabled={disabled} className="tp-field tp-name" visibleLabel
        onSave={name => send('teams.name', { stageRunId: stage.id, teamIndex: mine.index, name })} />}
      {swatches}
      {active && <div className="tp-celebrate"><span className="tp-field-label"><Icon name="party-popper" size={14} />{p('tpCelebration')}</span>
        <CelebrationPicker inline state={state} stage={stage} teamIndex={mine.index} current={mine.celebration} disabled={disabled} send={send} onClose={() => undefined} /></div>}
    </div>}
    {mine && !chooses && namingStep && captains && mine.captainId && note('crown', p('tpCaptainPicks', { name: nameOf(state, mine.captainId) }))}
    {mine && !chooser && !voteRows && !namingStep && !chooses && note('users', `${p('tpCanMove')} ${look('wait.forming')}`)}
    {/* The celebration waits for Set up (board TM_setup); with nothing to set up (the room skips it) it is picked while the teams are made. */}
    {mine && active && !chooses && (namingStep || stage.kind !== 'teams' || !teamsSetUp(teams)) && <div className="tp-actions">
      <button type="button" className="tp-celebrate-button" disabled={disabled} onClick={onCelebrate}><Icon name="party-popper" size={18} />{c('ours')}</button></div>}
    {celebrating && teams.ownTeamIndex !== null && <CelebrationPicker state={state} stage={stage} teamIndex={teams.ownTeamIndex} disabled={disabled} send={send}
      current={mine?.celebration} onClose={onCloseCelebrate} />}
  </div>;
}

/**
 * The final teams (board TM_final), once the host confirms them: on the shared screen the scene's title over every team in
 * its colour, the captain first; on a phone *You're in …* with your teammates and who answers. The team scene keeps it
 * until the next scene; a round that made its teams first shows it for a few seconds over its start (TeamRevealOverlay).
 * `title`: the shared screen's heading in place of *These are the teams* (a team scene's own title; in the editor, the field).
 */
export function TeamReveal({ state, teams, preview = false, overlay = false, title, kick }: { state: RoomSnapshot; teams: Teams; preview?: boolean; overlay?: boolean; title?: ReactNode; kick?: string | undefined }) {
  const s = useTexts('social');
  const player = state.role === 'player';
  const mine = teams.teams.find(team => team.index === teams.ownTeamIndex);
  const captains = teams.answers === 'captain';
  const region = preview ? {} : { role: 'region', 'aria-label': s('theseTeams') };
  if (player) {
    const captainLine = !mine ? '' : !captains ? p('tpEveryoneAnswers') : mine.captainId === state.selfPlayerId ? p('tpYouCaptain') : mine.captainId ? p('tpTheyCaptain', { name: nameOf(state, mine.captainId) }) : '';
    return <div {...region} className={`team-reveal tp-phone${overlay ? ' is-overlay' : ''}`}>
      <div className="tp-ptitle"><p className="tp-ptitle-main">{s('theseTeams')}</p></div>
      {mine ? <><div className="tp-band" style={teamStyle(mine)}>
        <span className="tp-band-top">{mine.celebration && <span className="tp-band-emoji" aria-hidden="true">{mine.celebration.emoji}</span>}
          <span className="tp-band-names"><span className="tp-band-kick">{p('tpYoureIn')}</span><strong>{mine.name}</strong>{mine.celebration?.text && <span className="tp-band-cheer">“{mine.celebration.text}”</span>}</span></span>
        <ul className="tp-mates">{[...mine.memberIds].sort((a, b) => (b === mine.captainId ? 1 : 0) - (a === mine.captainId ? 1 : 0)).map(id => <li key={id}><Avatar look={lookOf(state, id)} size={22} />{nameOf(state, id)}
          {captains && mine.captainId === id && <Icon name="crown" size={14} label={p('captainOf', { name: nameOf(state, id) })} />}</li>)}</ul></div>
        {captainLine && <p className="tp-note"><Icon name="crown" size={18} />{captainLine}</p>}</>
        : <p className="tp-note"><Icon name="users" size={18} />{s('sitOut')}</p>}
    </div>;
  }
  const answers = captains ? p('tpAnswerCaptains') : p('tpAnswerEveryone');
  const points = p(teams.points === 'members' ? 'tpPointsMembers' : teams.points === 'both' ? 'tpPointsBoth' : 'tpPointsTeam');
  return <div {...region} className={`team-reveal tp-board is-final${overlay ? ' is-overlay' : ''}`} data-many={teams.teams.length > 4 || undefined} style={{ '--teams': teams.teams.length } as CSSProperties}>
    <Heading kick={kick ?? p('tpKickFinal')} title={title ?? s('theseTeams')} />
    <ul className="tp-grid" aria-label={s('teamsLabel')}>{teams.teams.map((team, at) => <TeamCard key={team.index} state={state} teams={teams} team={team} step="final" ready={() => false} at={at} tinted />)}</ul>
    <p className="tp-foot">{answers} · {points}</p>
  </div>;
}

/** “Ben and Cleo”: the names, joined for a sentence. */
export const nameList = (state: RoomSnapshot, ids: string[]) => list(state, ids);
