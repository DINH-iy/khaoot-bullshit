import { useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { DEFAULT_TEAM_NAMES, TEAM_SWATCHES, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { Avatar } from '../../players/avatar.js';
import { Dialog } from '../../ui/dialog.js';
import { Dropdown } from '../../ui/dropdown.js';
import { usePhone } from '../../ui/use-phone.js';
import { useTexts } from '../../i18n/texts.js';
import './edit-teams.css';

type Send = (type: string, extra?: Record<string, unknown>) => void;
type Draft = { key: string; teamId: string | null; name: string; color: string; memberIds: string[]; captainId: string | null };

/** Whether the host may change the game's teams now: the game has teams, is on, and no teams are being made. */
export function teamsEditable(state: RoomSnapshot): boolean {
  const status = state.view.status; const stage = state.view.stage;
  return state.view.teamStandings.length > 0 && (status === 'RUNNING' || status === 'PAUSED') && !stage?.teams?.forming;
}

/** The teams as they are, with anyone who joined since in the smallest team (as the next round would put them). */
function draftOf(state: RoomSnapshot): Draft[] {
  const teams: Draft[] = state.view.teamStandings.map(team => ({ key: team.teamId, teamId: team.teamId, name: team.name, color: team.color,
    memberIds: team.memberIds.filter(id => state.players.some(player => player.id === id)), captainId: team.captainId ?? null }));
  const placed = new Set(teams.flatMap(team => team.memberIds));
  for (const player of state.players) if (!placed.has(player.id)) teams.reduce((small, team) => team.memberIds.length < small.memberIds.length ? team : small).memberIds.push(player.id);
  return teams;
}

/**
 * Edit teams (the host's Players tab, owner 31 Dec 2026): during the game, move players between teams, choose captains,
 * rename and recolour teams, add or remove one. Saved as one change (`teams.edit`); the next team round plays in the new
 * teams, and every total stays where it is.
 */
export function EditTeams({ state, disabled, send }: { state: RoomSnapshot; disabled: boolean; send: Send }) {
  const t = useTexts('host-room');
  const [draft, setDraft] = useState<Draft[] | null>(null);
  if (!teamsEditable(state)) return null;
  return <>
    <button type="button" className="hr-button hr-wide et-open" disabled={disabled} onClick={() => setDraft(draftOf(state))}><Icon name="users" size={16} />{t('editTeams')}</button>
    {draft && createPortal(<div className="ui-scheme"><TeamsDialog state={state} draft={draft} setDraft={setDraft} disabled={disabled}
      onSave={teams => { send('teams.edit', { teams }); setDraft(null); }} onClose={() => setDraft(null)} /></div>, document.body)}
  </>;
}

function TeamsDialog({ state, draft, setDraft, disabled, onSave, onClose }: {
  state: RoomSnapshot; draft: Draft[]; setDraft: (draft: Draft[]) => void; disabled: boolean;
  onSave: (teams: Omit<Draft, 'key'>[]) => void; onClose: () => void;
}) {
  const t = useTexts('host-room'); const phone = usePhone();
  const name = (id: string) => state.players.find(player => player.id === id)?.displayName ?? '…';
  const change = (key: string, update: (team: Draft) => Draft) => setDraft(draft.map(team => team.key === key ? update(team) : team));
  const move = (playerId: string, to: string) => setDraft(draft.map(team => team.key === to
    ? { ...team, memberIds: team.memberIds.includes(playerId) ? team.memberIds : [...team.memberIds, playerId] }
    : { ...team, memberIds: team.memberIds.filter(id => id !== playerId), captainId: team.captainId === playerId ? null : team.captainId }));
  const add = () => {
    const taken = new Set(draft.map(team => team.name.trim().toLocaleLowerCase()));
    const label = DEFAULT_TEAM_NAMES.find(candidate => !taken.has(candidate.toLocaleLowerCase())) ?? t('teamNumber', { count: draft.length + 1 });
    const color = TEAM_SWATCHES.find(swatch => !draft.some(team => team.color === swatch)) ?? TEAM_SWATCHES[0];
    setDraft([...draft, { key: `new-${Date.now()}`, teamId: null, name: label, color, memberIds: [], captainId: null }]);
  };
  // A removed team's members go to the smallest of the others; the host can move them on from there.
  const remove = (key: string) => {
    const leaving = draft.find(team => team.key === key)!; const rest = draft.filter(team => team.key !== key).map(team => ({ ...team, memberIds: [...team.memberIds] }));
    for (const id of leaving.memberIds) rest.reduce((small, team) => team.memberIds.length < small.memberIds.length ? team : small).memberIds.push(id);
    setDraft(rest);
  };
  const names = draft.map(team => team.name.trim().toLocaleLowerCase());
  const problem = draft.some(team => !team.name.trim()) ? t('teamNeedsName') : new Set(names).size < names.length ? t('teamNamesDiffer')
    : draft.some(team => !team.memberIds.length) ? t('teamNeedsPlayer') : null;
  const options = draft.map(team => ({ value: team.key, label: team.name.trim() || '…', sample: { background: team.color } }));
  return <Dialog title={t('editTeams')} sub={t('editTeamsSub')} width={720} surface={phone ? 'phone' : 'desktop'} className="et-dialog" unsaved onClose={onClose} footNote={problem ?? undefined}
    secondary={{ label: t('cancel'), kind: 'secondary', onClick: onClose }}
    primary={{ label: t('saveTeams'), disabled: disabled || Boolean(problem), onClick: () => onSave(draft.map(({ key: _key, ...team }) => ({ ...team, name: team.name.trim() }))) }}>
    <div className="et-teams">{draft.map(team => <section key={team.key} className="et-team" style={{ '--team': team.color } as CSSProperties} aria-label={team.name || t('teamNameLabel')}>
      <div className="et-head">
        <input className="et-name" value={team.name} maxLength={30} aria-label={t('teamNameLabel')} onChange={event => change(team.key, current => ({ ...current, name: event.target.value }))} />
        {draft.length > 1 && <button type="button" className="et-remove" aria-label={t('removeTeamNamed', { team: team.name || '…' })} onClick={() => remove(team.key)}><Icon name="trash-2" size={16} /></button>}
      </div>
      <div className="et-swatches" role="radiogroup" aria-label={t('teamColorOf', { team: team.name || '…' })}>{TEAM_SWATCHES.map(swatch =>
        <button key={swatch} type="button" role="radio" aria-checked={team.color === swatch} aria-label={swatch} className="et-swatch" style={{ background: swatch }}
          onClick={() => change(team.key, current => ({ ...current, color: swatch }))} />)}</div>
      {team.memberIds.length ? <ul className="et-members">{team.memberIds.map(id => {
        const player = state.players.find(entry => entry.id === id); const captain = team.captainId === id;
        return <li key={id}>
          {player && <Avatar look={player.look} size={28} />}
          <span className="et-member-name">{name(id)}</span>
          <button type="button" className="et-captain" aria-pressed={captain} aria-label={t('captainOf', { name: name(id) })} title={t('captainOf', { name: name(id) })}
            onClick={() => change(team.key, current => ({ ...current, captainId: captain ? null : id }))}><Icon name="crown" size={15} /></button>
          <Dropdown className="et-move" value={team.key} options={options} label={t('teamOf', { name: name(id) })} onChange={to => move(id, to)} />
        </li>;
      })}</ul> : <p className="et-empty">{t('teamEmpty')}</p>}
    </section>)}</div>
    {draft.length < 12 && <button type="button" className="et-add" onClick={add}><Icon name="plus" size={16} />{t('addTeamMid')}</button>}
  </Dialog>;
}
