import { useState } from 'react';
import { defaultLook, type MinigameSettings, type RoomSnapshot, type UndercoverRole, type UndercoverView } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Avatar } from '../../players/avatar.js';
import { Icon } from '../../presentation/icons.js';
import { useServerNow } from '../shared/clock.js';
import { PhoneTitle } from '../shared/frame/phone-title.js';
import './undercover.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export type UndercoverAct = (action: 'clued' | 'vote' | 'guess' | 'next', round: number, extra?: { playerId?: string; guess?: string }) => void;
const nameOf = (state: RoomSnapshot, id: string | null) => state.players.find(player => player.id === id)?.displayName ?? '…';
const lookOf = (state: RoomSnapshot, id: string) => state.players.find(player => player.id === id)?.look ?? defaultLook(id);

/**
 * Undercover / Mr. White on every screen. A phone has its own secret word (hidden until tapped, so a neighbour
 * cannot read along) and acts in turn: its clue, its vote, and Mr. White's guess. The host can always move on;
 * anyone can once the time is up, so a player who left never stalls the table.
 */
export function UndercoverTable({ state, stage, offset, disabled, onAct }: { state: RoomSnapshot; stage: Stage; offset: number; disabled: boolean; onAct: UndercoverAct }) {
  const u = useTexts('undercover'); const data = stage.minigame?.undercover;
  const view = data?.view;
  const ends = view ? view.phase === 'clues' ? view.turnEndsAt : view.phase === 'vote' ? view.voteEndsAt : view.phase === 'guess' ? view.guessEndsAt : null : null;
  const starts = stage.minigame?.startsAt ? Date.parse(stage.minigame.startsAt) : null;
  const now = useServerNow(offset, (ends !== null && ends !== undefined) || (starts !== null && starts > Date.now() + offset - 1000));
  if (!view) return null;
  // The countdown everyone starts together after (as in every minigame); the word can already be looked at.
  if (starts !== null && now < starts) return <div className="uc-table">{state.role === 'player' && data?.own !== undefined && <OwnWord word={data.own.word} />}
    <p className="mg-big" role="timer" aria-label={u('round', { round: 1 })}>{Math.ceil((starts - now) / 1000)}</p></div>;
  const phone = state.role === 'player';
  if (view.tooFew) return <p className="wait-note uc-few" role="status">{u('tooFew')}</p>;
  const me = state.role === 'player' ? state.selfPlayerId : null; const host = state.role === 'host';
  const outOf = (id: string) => view.out.find(entry => entry.playerId === id);
  const active = view.order.filter(id => !outOf(id)); const imOut = me !== null && Boolean(outOf(me));
  const left = ends ? Math.max(0, Math.ceil((Date.parse(ends) - now) / 1000)) : null;
  const timeUp = left === 0; const live = stage.status === 'ACTIVE' && state.view.status === 'RUNNING';
  const act: UndercoverAct = (action, round, extra) => { if (live) onAct(action, round, extra); };
  // Moving on: the host at any time, anyone else once the time is up.
  const next = (label: string) => live && view.phase !== 'done' && (host || (me && timeUp)) ? <button type="button" className="ghost uc-next" disabled={disabled} onClick={() => act('next', view.round)}>
    <Icon name="arrow-right" /> {host && !timeUp ? u('hostNext') : label}</button> : null;
  const role = (value: UndercoverRole) => u(value === 'civilian' ? 'civilian' : value === 'undercover' ? 'undercover' : 'white');
  const timer = left !== null && view.phase !== 'done' ? <span className="uc-time" role="timer"><Icon name="timer" /> {u('timeLeft', { seconds: left })}</span> : null;

  // Who speaks after the current speaker: the next player in order who is still in.
  const inGame = view.order.filter(id => !outOf(id)); const speakerAt = view.speakerId ? inGame.indexOf(view.speakerId) : -1;
  const nextSpeaker = speakerAt >= 0 && inGame.length > 1 ? inGame[(speakerAt + 1) % inGame.length] : undefined;
  if (state.role === 'display' && view.phase === 'clues') return <CluesScreen state={state} view={view} settings={stage.minigame?.settings as MinigameSettings<'undercover'> | undefined} left={left} />;
  return <div className={`uc-table phase-${view.phase}${phone ? ' mg-field' : ''}`}>
    {me && data?.own !== undefined && <OwnWord word={data.own.word} />}
    {view.runoff && view.phase === 'vote' ? <p className="uc-last" role="status">{u('runoff', { names: view.runoff.map(id => nameOf(state, id)).join(' · ') })}</p>
      : view.last && <p className="uc-last" role="status">{view.last.outId ? u('out', { name: nameOf(state, view.last.outId), role: role(outOf(view.last.outId)?.role ?? 'civilian') }) : u('tie')}</p>}
    {imOut && view.phase !== 'done' && <p className="wait-note">{u('youAreOut')}</p>}
    <div className="uc-head"><strong>{view.phase === 'clues' && !phone ? u('clueRound', { round: view.round }) : u('round', { round: view.round })}</strong>{timer}</div>

    {view.phase === 'clues' && <>
      {phone ? <PhoneTitle size={view.speakerId === me ? 40 : 32} text={view.speakerId === me ? u('sayWord') : u('speaking', { name: nameOf(state, view.speakerId) })} /> : <p className="uc-ask">{u('speaking', { name: nameOf(state, view.speakerId) })}</p>}
      {view.speakerId !== me && next(u('nextPlayer'))}
    </>}

    {view.phase === 'vote' && <>
      {phone && <PhoneTitle size={36} text={u(view.runoff ? 'runoffTitle' : 'voteTitle')} />}
      <p className="uc-ask">{!phone && <><strong>{u(view.runoff ? 'runoffTitle' : 'voteTitle')}</strong> · </>}{u('voted', { count: view.voters.length, total: active.length })}</p>
      {me && !imOut && data?.own?.vote && <p className="uc-note">{u('youVoted', { name: nameOf(state, data.own.vote) })}</p>}
      {next(u('countVotes'))}
    </>}

    {view.phase === 'guess' && (view.guesserId === me ? <GuessForm disabled={disabled || !live} onGuess={guess => act('guess', view.round, { guess })} />
      : <><p className="uc-ask">{u('guessing', { name: nameOf(state, view.guesserId) })}</p>{next(u('moveOn'))}</>)}

    {view.phase === 'done' && <p className="uc-winner" role="status">{u(view.winner === 'civilians' ? 'winCivilians' : view.winner === 'white' ? 'winWhite' : 'winImpostors')}</p>}

    {/* The table: everyone in speaking order. In a vote, players still in tap someone else; out players show their role. */}
    {/* On a phone (page 68) their faces in rows, the speaker bright, who is next and who is out said under the name. */}
    <ol className={`uc-players${view.order.length > 8 ? ' is-many' : ''}`} aria-label={u('inGame')}>{view.order.map(id => {
      const gone = outOf(id); const canVote = view.phase === 'vote' && live && me !== null && !imOut && !gone && id !== me && (!view.runoff || view.runoff.includes(id));
      const picked = data?.own?.vote === id; const voted = view.voters.includes(id);
      const content = <><Avatar look={lookOf(state, id)} size={phone ? 76 : 36} /><span className="uc-name">{nameOf(state, id)}{id === me ? ' ✦' : ''}</span>
        {view.speakerId === id && <span className="uc-badge speaking" aria-hidden="true">🗣</span>}
        {view.phase === 'vote' && voted && <span className="uc-badge" title={u('voted', { count: 1, total: 1 })} aria-hidden="true">✓</span>}
        {gone ? <span className="uc-role">{u('outTag')} · {role(gone.role)}</span>
          : view.phase === 'clues' && view.speakerId === id ? <span className="uc-status now">{u('speakingNow')}</span>
          : view.phase === 'clues' && nextSpeaker === id ? <span className="uc-status">{u('nextTag')}</span> : null}</>;
      return <li key={id} className={`${gone ? 'gone' : ''}${view.speakerId === id ? ' speaking' : ''}${view.phase === 'vote' && view.runoff?.includes(id) ? ' runoff' : ''}`}>
        {canVote ? <button type="button" className="uc-player" aria-pressed={picked} disabled={disabled} onClick={() => act('vote', view.round, { playerId: id })}>{content}</button>
          : <span className="uc-player">{content}</span>}</li>;
    })}</ol>
    {view.phase === 'vote' && me && !imOut && <p className="hint visually-hidden">{u('voteHint')}</p>}
    {view.phase === 'clues' && !phone && <p className="uc-foot">{u('afterClues')}</p>}
    {view.phase === 'clues' && phone && view.speakerId === me && live && <button type="button" className="mg-field-action uc-main" disabled={disabled} onClick={() => act('clued', view.round)}>{u('saidIt')}</button>}
  </div>;
}

/** Board MgTv_undercover, a clue round on the shared screen: everyone in a circle in speaking order, the speaker ringed with the time in
    the middle, and beside it the round, what the game is about and who is in it. */
function CluesScreen({ state, view, settings, left }: { state: RoomSnapshot; view: UndercoverView; settings: MinigameSettings<'undercover'> | undefined; left: number | null }) {
  const u = useTexts('undercover'); const count = view.order.length;
  const white = settings?.mrWhite !== false && count >= 5; const out = view.out.length;
  return <div className="uc-screen mg-tv-fill">
    <div className="uc-ring">
      {view.order.map((id, index) => { const angle = (index / count) * 2 * Math.PI - Math.PI / 2; const gone = view.out.some(entry => entry.playerId === id);
        return <div key={id} className={`uc-seat${gone ? ' is-out' : ''}${view.speakerId === id ? ' is-speaking' : ''}`} style={{ left: `${50 + 40 * Math.cos(angle)}%`, top: `${50 + 40 * Math.sin(angle)}%` }}>
          <Avatar look={lookOf(state, id)} size={view.speakerId === id ? 64 : 48} /><span className="uc-seat-name">{nameOf(state, id)}{gone ? ` · ${u('outTag')}` : ''}</span></div>; })}
      <p className="uc-ring-now" role="timer"><span>{u('cluesOf', { name: nameOf(state, view.speakerId) })}</span>{left !== null && <strong>{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</strong>}</p>
    </div>
    <div className="uc-screen-card">
      <p className="uc-screen-title">{u('clueRoundOf', { round: view.round })}</p>
      <p className="uc-screen-how">{u(white ? 'screenHowWhite' : 'screenHow')}</p>
      <p className="uc-screen-chips"><span>🕵️ {u('undercoverCount', { count: settings?.undercovers ?? 1 })}</span>{white && <span>👻 {u('white')}</span>}{out > 0 && <span>❌ {u('outCount', { count: out })}</span>}</p>
    </div>
  </div>;
}

/** This phone's own word, hidden until tapped so that nobody reads along. */
function OwnWord({ word }: { word: string | null }) {
  const u = useTexts('undercover'); const [shown, setShown] = useState(false);
  return <div className="uc-word" role="group" aria-label={u('yourWord')}>
    <button type="button" className={`play-tile uc-reveal${shown ? ' is-open' : ''}`} aria-expanded={shown} onClick={() => setShown(!shown)}>
      {shown ? <><span className="uc-word-label">{u('yourWord')}</span><strong className={`play-word uc-word-text${(word ?? u('mrWhite')).length > 9 ? ' is-long' : ''}`}>{word ?? u('mrWhite')}</strong>{word === null && <small>{u('mrWhiteHint')}</small>}
        <span className="uc-word-hide"><Icon name="eye-off" size={18} /> {u('hideWord')}</span></>
        : <><Icon name="eye" size={44} /><span className="play-word uc-word-show">{u('showWord')}</span></>}</button>
  </div>;
}

function GuessForm({ disabled, onGuess }: { disabled: boolean; onGuess: (guess: string) => void }) {
  const u = useTexts('undercover'); const [guess, setGuess] = useState('');
  return <form className="uc-guess" onSubmit={event => { event.preventDefault(); if (guess.trim()) onGuess(guess.trim()); }}>
    <p className="uc-ask"><strong>{u('guessTitle')}</strong></p>
    <label>{u('guessLabel')}<input value={guess} maxLength={60} autoComplete="off" onChange={event => setGuess(event.target.value)} /></label>
    <button type="submit" className="mg-field-action" disabled={disabled || !guess.trim()}>{u('send')}</button>
  </form>;
}

/** The words and everyone's role, for the results after the reveal. */
export function UndercoverReveal({ state, reveal }: { state: RoomSnapshot; reveal: { words: [string, string]; roles: { playerId: string; role: UndercoverRole }[]; winner: UndercoverView['winner']; guess?: string | undefined } }) {
  const u = useTexts('undercover');
  return <div className="uc-reveal-box">
    <p className="uc-winner">{reveal.winner ? u(reveal.winner === 'civilians' ? 'winCivilians' : reveal.winner === 'white' ? 'winWhite' : 'winImpostors') : u('tooFew')}</p>
    <p>{u('words', { civilian: reveal.words[0], undercover: reveal.words[1] })}</p>
    {reveal.guess && <p>{u('guessed', { guess: reveal.guess })}</p>}
    <ul className="uc-roles">{reveal.roles.filter(entry => entry.role !== 'civilian').map(entry =>
      <li key={entry.playerId}><Avatar look={lookOf(state, entry.playerId)} size={28} /><span>{nameOf(state, entry.playerId)}</span><strong>{u(entry.role === 'white' ? 'white' : 'undercover')}</strong></li>)}</ul>
  </div>;
}
