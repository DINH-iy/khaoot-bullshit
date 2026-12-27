import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { DrawVerdict } from '@party/contracts';
import { Avatar } from '../../players/avatar.js';
import { Icon } from '../../presentation/icons.js';
import { PhoneTitle, TileWord } from '../shared/frame/phone-title.js';
import { PlayedDrawing } from './paper.js';
import { lookOf, settingsDecide, TeamLetter, useTap, verdictMark, Votes, type Own, type Phone, type With } from './phone-parts.js';
import { drawingOf, say as d, settingsOf, teamChooses } from './words.js';
import './phone-steps.css';

// The phone in Draw together beside the drawing itself (canvas page 74): pick, bet, guess, choose, wait and judge.

/** Letters for words somebody typed: smaller as they are longer, so they stay on a few lines. */
const lettersFor = (text: string, most: number) => ({ '--letters': text.length <= 22 ? most : text.length <= 36 ? most * .86 : most * .74 }) as CSSProperties;
/** The drawing that is on, on its own white sheet. */
const View = ({ state, view, offset, label, className = '' }: Pick<Phone, 'state' | 'view' | 'offset'> & { label: string; className?: string }) => <div className={`dt-view${className ? ` ${className}` : ''}`}><PlayedDrawing sessionId={state.view.sessionId} scenes={view.film?.scenes ?? []} startedAt={view.playedAt} offset={offset} label={label} /></div>;
const Choice = ({ text, chosen, disabled, onClick, face, children }: { text: string; chosen: boolean; disabled: boolean; onClick: () => void; face?: ReactNode; children?: ReactNode }) => <button type="button" role="radio" className="dt-choice" aria-checked={chosen} disabled={disabled} style={lettersFor(text, face ? 25 : 31)} onClick={onClick}>{face}<b>{text}</b>{children}</button>;
const Note = ({ icon, children }: { icon: 'eye-off' | 'users'; children: ReactNode }) => <p className="mg-field-note dt-only"><Icon name={icon} size={24} />{children}</p>;

export function Pick({ state, own, act, disabled }: With) {
  const me = state.selfPlayerId!; const [picked, tap] = useTap(own.picks.find(pick => pick.playerId === me)?.idea ?? null);
  const votes = [...own.picks.filter(pick => pick.playerId !== me), ...(picked === null ? [] : [{ playerId: me, idea: picked }])];
  return <div className="mg-field dt-step">
    <PhoneTitle size={38} text={d('pickTitle')} />
    <div className="mg-field-area dt-ideas" role="radiogroup" aria-label={d('pickTitle')}>{own.ideas.map((idea, at) => <Choice key={idea} text={idea} chosen={picked === at} disabled={disabled} onClick={() => { tap(at); act('pick', { idea: at }); }}><Votes state={state} ids={votes.filter(vote => vote.idea === at).map(vote => vote.playerId)} size={44} /></Choice>)}</div>
    <Note icon="eye-off">{d('teamOnly')}</Note>
  </div>;
}

/** Your drawing is on: will they get it? */
export function Bet({ state, stage, view, own, offset, act, disabled }: Phone & { own: Own }) {
  const [bet, tap] = useTap(own.bet); const points = settingsOf(stage).points.bet;
  const choice = (yes: boolean) => <button type="button" role="radio" aria-checked={bet === yes} className={`play-tile dt-bet ${yes ? 'is-ok' : 'is-bad'}${bet === yes ? ' is-chosen' : ''}`} disabled={disabled} onClick={() => { tap(yes); act('bet', { show: view.show, yes }); }}><Icon name={yes ? 'check' : 'x'} size={44} /><TileWord text={d(yes ? 'yes' : 'no')} /></button>;
  return <div className="mg-field dt-step">
    <PhoneTitle size={42} text={d('willThey')} />
    <View state={state} view={view} offset={offset} label={d('theDrawing')} />
    <div className="dt-bets" role="radiogroup" aria-label={d('willThey')}>{choice(true)}{choice(false)}</div>
    {points > 0 && <p className="mg-field-note dt-only">{d('betRight', { points })}</p>}
  </div>;
}

/** Write a guess, see what your team thinks, then choose with them which one goes. */
export function Guess({ state, stage, view, own, team, offset, remaining, act, disabled }: With) {
  const me = state.selfPlayerId!; const mine = own.guesses.find(guess => guess.playerId === me)?.text ?? null; const label = drawingOf(view.teams.find(entry => entry.teamId === view.film?.teamId)?.name ?? '');
  const [text, setText] = useState(mine ?? ''); const [again, setAgain] = useState(false); const [vote, tap] = useTap(own.votes.find(entry => entry.playerId === me)?.forId ?? null);
  const [sent, setSent] = useState<string | null>(null); useEffect(() => { setSent(null); }, [mine]);
  if (teamChooses({ ...view, own, teams: view.teams.map(entry => entry.teamId === team.teamId ? team : entry) }, settingsOf(stage), remaining)) {
    const votes = [...own.votes.filter(entry => entry.playerId !== me), ...(vote ? [{ playerId: me, forId: vote }] : [])];
    return <div className="mg-field dt-step">
      <PhoneTitle size={36} text={d('whichSend')} />
      <View state={state} view={view} offset={offset} label={label} className="is-low" />
      <div className="mg-field-area dt-guesses" role="radiogroup" aria-label={d('whichSend')}>{own.guesses.map(guess => <Choice key={guess.playerId} text={guess.text} chosen={vote === guess.playerId} disabled={disabled} onClick={() => { tap(guess.playerId); act('vote', { show: view.show, playerId: guess.playerId }); }} face={<Avatar look={lookOf(state, guess.playerId)} size={44} />}><Votes state={state} ids={votes.filter(entry => entry.forId === guess.playerId).map(entry => entry.playerId)} size={30} /></Choice>)}</div>
      <Note icon="users">{d('mostVotes')}</Note>
    </div>;
  }
  const written = sent ?? mine; const writing = !written || again; const send = () => { const value = text.trim(); if (!value || disabled) return; setSent(value); setAgain(false); act('guess', { show: view.show, text: value }); };
  const others = own.guesses.filter(guess => guess.playerId !== me);
  return <form className="mg-field dt-step" onSubmit={event => { event.preventDefault(); if (writing) send(); }}>
    <PhoneTitle size={42} text={d('whatIs')} />
    <View state={state} view={view} offset={offset} label={label} />
    {writing ? <label className="dt-input"><input aria-label={d('guessLabel')} value={text} maxLength={60} autoComplete="off" enterKeyHint="send" autoFocus={again} onChange={event => setText(event.target.value)} /></label>
      : <p className="dt-input is-sent" role="status"><b>{written}</b><span className="dt-check"><Icon name="check" size={24} /></span></p>}
    <ul className="dt-mates">{others.map(guess => <li key={guess.playerId}><Avatar look={lookOf(state, guess.playerId)} size={52} /><b>{guess.text}</b></li>)}</ul>
    {writing ? <button key="send" type="submit" className="mg-field-action" disabled={disabled || !text.trim()}>{d('send')}</button> : <button key="change" type="button" className="play-second" onClick={() => { setText(written ?? ''); setAgain(true); }}>{d('change')}</button>}
  </form>;
}

const quoted = (text: string | null) => text === null ? d('noGuess') : d('quote', { text });
/** What a team guessed, on a card with its name. */
const Said = ({ stage, view, teamId, text, children }: Pick<Phone, 'stage' | 'view'> & { teamId: string; text: string | null; children?: ReactNode }) => <div className="dt-said"><span><TeamLetter stage={stage} teamId={teamId} />{view.teams.find(team => team.teamId === teamId)?.name}</span><b style={lettersFor(text ?? '', 32)}>{quoted(text)}</b>{children}</div>;

/** The guesses are in: the host decides, or the team that drew. */
export function Sent({ state, stage, view, own, offset }: Phone & { own: Own }) {
  const sent = view.sent?.find(entry => entry.teamId === own.teamId); const drawers = view.teams.find(team => team.teamId === view.film?.teamId);
  return <div className="mg-field dt-step">
    <PhoneTitle size={38} text={settingsDecide(stage, view) ? d('teamDeciding', { name: drawers?.name ?? '' }) : d('hostDeciding')} />
    <View state={state} view={view} offset={offset} label={d('theDrawing')} />
    {!own.drew && <Said stage={stage} view={view} teamId={own.teamId} text={sent?.text ?? null} />}<i className="dt-room" />
  </div>;
}

const ANSWERS = { got: 'yesRight', close: 'close', no: 'no' } as const;
/** Without a host: the team that drew says whether each guess is right, one after the other. Only they see the idea. */
export function Decide(props: Phone & { own: Own }) {
  const { state, stage, view, own, act, disabled } = props; const me = state.selfPlayerId!; const open = (view.sent ?? []).filter(entry => entry.text !== null); const mine = (teamId: string) => own.verdicts.find(vote => vote.playerId === me && vote.teamId === teamId)?.verdict ?? null;
  const [at, setAt] = useState<string | null>(null); const now = open.find(entry => entry.teamId === at) ?? open.find(entry => !mine(entry.teamId)) ?? open.at(-1);
  const [vote, tap] = useTap<DrawVerdict>(now ? mine(now.teamId) : null); if (!now) return <Sent {...props} />;
  return <div className="mg-field dt-step">
    <PhoneTitle size={42} text={d('isRight')} />
    {own.idea && <p className="dt-was"><Icon name="brush" size={24} /><b>{own.idea}</b></p>}
    <Said stage={stage} view={view} teamId={now.teamId} text={now.text} />
    {open.length > 1 && <span className="dt-which-team">{open.map(entry => <button key={entry.teamId} type="button" aria-pressed={entry === now} aria-label={view.teams.find(team => team.teamId === entry.teamId)?.name} onClick={() => setAt(entry.teamId)}><TeamLetter stage={stage} teamId={entry.teamId} />{mine(entry.teamId) && <Icon name="check" size={14} />}</button>)}</span>}
    <div className="mg-field-area dt-verdicts" role="radiogroup" aria-label={d('isRight')}>{(['got', 'close', 'no'] as const).map(verdict => { const mark = verdictMark(verdict); const voters = [...own.verdicts.filter(entry => entry.playerId !== me && entry.teamId === now.teamId && entry.verdict === verdict).map(entry => entry.playerId), ...(vote === verdict ? [me] : [])];
      return <button key={verdict} type="button" role="radio" className={`play-tile is-${mark.tone}${vote === verdict ? ' is-chosen' : ''}`} aria-checked={vote === verdict} disabled={disabled} onClick={() => { tap(verdict); act('verdict', { show: view.show, teamId: now.teamId, verdict }); }}>
        <Icon name={mark.icon} size={44} /><b className="play-word">{d(ANSWERS[verdict])}</b><Votes state={state} ids={voters} size={32} /></button>; })}</div>
  </div>;
}
