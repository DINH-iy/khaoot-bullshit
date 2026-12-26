import { translate } from '../i18n/texts.js';
import { useEffect, useRef, useState } from 'react';
import { CELEBRATION_EMOJI, TEAM_SOUND_ACCEPT, TEAM_SOUND_MAX_BYTES, type RoomSnapshot, type TeamCelebration } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import { cuePlaying, playSound } from '../room-extras/sounds.js';
import { whenShown } from '../room-extras/when-shown.js';
import './celebration.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra: Record<string, unknown>) => void;

/** Where a team's own sound is served (to everyone in the room). */
const ownSoundUrl = (sessionId: string, assetId: string) => `/api/rooms/${sessionId}/assets/${assetId}`;

/** A team's members pick their celebration while teams are made: an emoji, a cheer, and one of the game's sounds. */
export function CelebrationPicker({ state, stage, teamIndex, current, disabled, send, onClose, inline = false }: {
  state: RoomSnapshot; stage: Stage; teamIndex: number; current: TeamCelebration | null | undefined; disabled: boolean; send: Send; onClose: () => void;
  /** In the team's Set up form (board TM_setup): in place, without a sheet, each pick saved straight away. */ inline?: boolean;
}) {
  const c = useTexts('celebration'); const s = useTexts('sounds'); const sounds = state.view.party?.sounds ?? [];
  const [emoji, setEmoji] = useState(current?.emoji ?? CELEBRATION_EMOJI[0]); const [text, setText] = useState(current?.text ?? ''); const [sound, setSound] = useState<number | null>(current?.sound ?? (sounds.length ? 0 : null));
  // One "+" tile each for the team's own emoji and own sound: it shows what the team chose; tapping it again replaces it.
  const [custom, setCustom] = useState<string | null>(current?.emoji && !(CELEBRATION_EMOJI as readonly string[]).includes(current.emoji) ? current.emoji : null);
  const [typing, setTyping] = useState(false); const [typed, setTyped] = useState('');
  const [upload, setUpload] = useState<string | null>(current?.upload ?? null); const [own, setOwn] = useState(Boolean(current?.upload));
  const [uploading, setUploading] = useState(false); const [problem, setProblem] = useState(''); const file = useRef<HTMLInputElement>(null);
  const urlOf = (assetId: string) => ownSoundUrl(state.view.sessionId, assetId);
  const choose = (picked: File | undefined) => {
    if (!picked) return;
    if (picked.size > TEAM_SOUND_MAX_BYTES) { setProblem(c('tooLarge')); return; }
    setUploading(true); setProblem('');
    void fetch(`/api/rooms/${state.view.sessionId}/sounds`, { method: 'POST', headers: { 'x-party-request': '1', 'content-type': 'application/octet-stream' }, body: picked, credentials: 'same-origin' })
      .then(async response => { const reply = await response.json() as { ok: boolean; data?: { assetId: string }; error?: { code: string } };
        if (!reply.ok || !reply.data) { setProblem(c(reply.error?.code === 'FILE_TOO_LARGE' ? 'tooLarge' : reply.error?.code === 'UNSUPPORTED_MEDIA' ? 'notSound' : 'uploadFailed')); return; }
        setUpload(reply.data.assetId); setOwn(true); playSound({ kind: 'url', url: urlOf(reply.data.assetId) }); })
      .catch(() => setProblem(c('uploadFailed'))).finally(() => setUploading(false));
  };
  const keepTyped = () => {
    const value = typed.trim();
    if (!/\p{Extended_Pictographic}/u.test(value) || [...value].length > 8) { setProblem(c('notEmoji')); return; }
    setCustom(value); setEmoji(value); setTyping(false); setTyped(''); setProblem('');
  };
  const save = () => { send('teams.celebration', { stageRunId: stage.id, teamIndex, celebration: { emoji, text: text.trim(), sound: own ? null : sound, ...(own && upload ? { upload } : {}) } }); onClose(); };
  // In place: a changed emoji or sound is saved at once, the cheer when its field is left.
  const picks = `${emoji}|${own ? `u:${upload}` : `s:${sound}`}`; const lastPicks = useRef(picks);
  useEffect(() => { if (!inline || lastPicks.current === picks) return; lastPicks.current = picks; save(); }, [inline, picks]);
  // In place (board TM_setup) six emoji and +; the chosen one always shows. The sheet has them all.
  const shown = inline ? [...CELEBRATION_EMOJI.slice(0, 5), CELEBRATION_EMOJI.indexOf(emoji as typeof CELEBRATION_EMOJI[number]) >= 5 ? emoji : CELEBRATION_EMOJI[5]!] : CELEBRATION_EMOJI;
  const body = <div className={`celebration-picker${inline ? ' is-inline' : ''}`}>
      <div className="celebration-emoji" role="radiogroup" aria-label={c('emoji')}>{shown.map(option =>
        <button key={option} type="button" role="radio" aria-checked={emoji === option} onClick={() => setEmoji(option)}>{option}</button>)}
        <button type="button" role="radio" className="celebration-own" aria-checked={custom !== null && emoji === custom} aria-label={custom ? `${c('ownEmoji')}: ${custom}` : c('ownEmoji')} title={c('ownEmoji')}
          onClick={() => { if (custom && emoji !== custom) setEmoji(custom); else setTyping(true); }}>{custom ?? '+'}</button></div>
      {typing && <form className="celebration-type" onSubmit={event => { event.preventDefault(); keepTyped(); }}>
        <input value={typed} maxLength={16} autoFocus aria-label={c('typeEmoji')} placeholder={c('typeEmoji')} onChange={event => setTyped(event.target.value)} />
        <button type="submit" className="primary">{c('ok')}</button></form>}
      <label>{inline ? <span className="visually-hidden">{c('cheer')}</span> : c('cheer')}<input value={text} maxLength={24} placeholder={c('placeholder')} onChange={event => setText(event.target.value)}
        onBlur={inline ? () => { if (text.trim() !== (current?.text ?? '')) save(); } : undefined} /></label>
      <div className="celebration-sounds" role="radiogroup" aria-label={c('sound')}>
        <button type="button" role="radio" aria-checked={!own && sound === null} onClick={() => { setOwn(false); setSound(null); }}>{c('noSound')}</button>
        {sounds.map((option, index) => <button key={index} type="button" role="radio" aria-checked={!own && sound === index}
          onClick={() => { setOwn(false); setSound(index); playSound(option); }}>{option.kind === 'builtin' ? s(option.name) : option.label}</button>)}
        <button type="button" role="radio" className="celebration-own" aria-checked={own && upload !== null} disabled={uploading || disabled}
          aria-label={uploading ? c('uploading') : upload ? c('ownSound') : c('uploadSound')} title={c('ownHint')}
          onClick={() => { if (upload && !own) { setOwn(true); playSound({ kind: 'url', url: urlOf(upload) }); } else file.current?.click(); }}>{uploading ? '…' : upload ? '🎤' : '+'}</button>
        <input ref={file} type="file" className="visually-hidden" tabIndex={-1} aria-hidden="true" accept={TEAM_SOUND_ACCEPT} onChange={event => { choose(event.target.files?.[0]); event.target.value = ''; }} /></div>
      {problem && <p role="alert" className="error">{problem}</p>}
      {!inline && <div className="actions celebration-actions">
        <button type="button" className="primary" disabled={disabled} onClick={save}>{c('save')}</button>
        {current && <button type="button" className="danger" disabled={disabled} onClick={() => { send('teams.celebration', { stageRunId: stage.id, teamIndex, celebration: null }); onClose(); }}>{c('clear')}</button>}
      </div>}
    </div>;
  return inline ? body : <BottomSheet title={c('ours')} onClose={onClose}>{body}</BottomSheet>;
}

type Winner = { key: string; teamIds: string[]; name: string; color: string; celebration: NonNullable<Stage['teams']>['teams'][number]['celebration'] | null; emojis: string[]; memberIds: string[] };
/** Teams that share the top together (owner, 16 Dec 2026: two teams given 1st place both stand on the victory screen). */
function together(key: string, teams: { teamId: string | null; name: string; color: string; celebration?: Winner['celebration'] | undefined; memberIds: string[] }[]): Winner | null {
  if (!teams.length) return null;
  const withCheer = teams.find(team => team.celebration) ?? teams[0]!;
  return { key, teamIds: teams.map(team => team.teamId ?? ''), name: teams.map(team => team.name).join(' & '), color: withCheer.color,
    // One team's cheer and sound; every winner's emoji.
    celebration: teams.length === 1 ? withCheer.celebration ?? null : withCheer.celebration ? { ...withCheer.celebration, text: '' } : null,
    emojis: teams.flatMap(team => team.celebration?.emoji ? [team.celebration.emoji] : []), memberIds: teams.flatMap(team => team.memberIds) };
}
/** The team (or teams, tied) that won the round just revealed: the most team points. */
export function roundWinner(stage: Stage | null | undefined): Winner | null {
  if (!stage?.revealed || !stage.teams || stage.teams.forming || !stage.reveal) return null;
  const awards = stage.reveal.teamAwards.map(award => ({ teamId: award.teamId, amount: BigInt(award.amountMilli) })).filter(award => award.amount > 0n);
  if (!awards.length) return null;
  const best = awards.reduce((top, award) => award.amount > top ? award.amount : top, 0n);
  const ids = awards.filter(award => award.amount === best).map(award => award.teamId);
  return together(`round:${stage.id}:${[...ids].sort().join(',')}`, stage.teams.teams.filter(team => team.teamId && ids.includes(team.teamId)));
}
/** The team (or teams, tied) that won the game: first in the team standings at the end. */
function gameWinner(state: RoomSnapshot): Winner | null {
  if (state.view.status !== 'FINISHED') return null;
  const first = state.view.teamStandings[0];
  if (!first || BigInt(first.amountMilli) <= 0n) return null;
  return together(`game:${state.view.sessionId}`, state.view.teamStandings.filter(team => team.amountMilli === first.amountMilli));
}
/** A round the host judges after its reveal (a picture, drawing or writing round with points): it celebrates when the host says so. */
export const judgedAfterReveal = (stage: Stage | null | undefined) => Boolean(stage?.kind === 'collect' && stage.challenge);

/** The celebration's turn: no moment sound at three looks in a row, so the winner's sound right after another one goes first too. */
const QUIET_LOOKS = 3; const LOOK_MS = 100;
/**
 * The winning team's celebration: on the screen that plays the room's sound (the shared screen, or the host's without one)
 * with its sound, and on the winning team's own phones without sound. Once per round and once at the end.
 */
export function TeamCelebrationShow({ state, playsSound, held = false }: { state: RoomSnapshot; playsSound: boolean;
  /** The drumroll before the end screen (or a scoreboard) is still playing: the winner waits for it, so it is not given away. */ held?: boolean }) {
  const c = useTexts('celebration'); const shown = useRef(new Set<string>()); const [showing, setShowing] = useState<Winner | null>(null); const [sounding, setSounding] = useState<string | null>(null);
  // A round judged after its reveal waits for the host's *Show the winner* (stage.celebrate, owner 16 Dec 2026): its team
  // points come in while the host is still giving them, and the room must not move on under the celebration.
  const stage = state.view.stage; const round = roundWinner(stage);
  const winner = held ? null : gameWinner(state) ?? (judgedAfterReveal(stage) && !stage?.celebrate ? null : round);
  const forMe = state.role !== 'player' ? playsSound : Boolean(winner && state.selfPlayerId && winner.memberIds.includes(state.selfPlayerId));
  useEffect(() => {
    if (!winner?.celebration || !forMe || shown.current.has(winner.key)) return;
    const upload = winner.celebration.upload;
    const sound = upload ? { kind: 'url' as const, url: ownSoundUrl(state.view.sessionId, upload) } : winner.celebration.sound === null ? undefined : state.view.party?.sounds[winner.celebration.sound];
    const key = winner.key; const start = () => {
      shown.current.add(key); setShowing(winner); setSounding(playsSound && sound ? key : null);
      if (playsSound && sound) playSound(sound, undefined, 0, () => setSounding(current => current === key ? null : current));
    };
    // With its sound: once the result under it stands and the moment's own sound (the reveal's, the winner's) is over.
    if (!playsSound) { start(); return; }
    let timer: ReturnType<typeof setTimeout> | undefined; let quiet = 0;
    const turn = () => { quiet = cuePlaying() ? 0 : quiet + 1; if (quiet >= QUIET_LOOKS) start(); else timer = setTimeout(turn, LOOK_MS); };
    const cancel = whenShown(turn);
    return () => { cancel(); clearTimeout(timer); };
  }, [winner?.key, forMe]); // eslint-disable-line react-hooks/exhaustive-deps
  // It stays for 4.5 seconds, and for as long as its sound plays.
  const [stayed, setStayed] = useState<Winner | null>(null);
  useEffect(() => { if (!showing) return; const timer = setTimeout(() => setStayed(showing), 4500); return () => clearTimeout(timer); }, [showing]);
  useEffect(() => { if (showing && stayed === showing && sounding !== showing.key) setShowing(null); }, [showing, stayed, sounding]);
  if (!showing?.celebration) return null;
  const { emoji, text } = showing.celebration;
  // The whole screen for a moment (boards RTv_celebrate, RPhone_celebrate): confetti in the answer colours, the team's emoji, who won, their cheer.
  const phone = state.role === 'player';
  return <div className={`team-celebration${phone ? ' on-phone' : ''}`} role="status" style={{ '--team': showing.color } as React.CSSProperties}>
    <span className="team-celebration-label" aria-hidden="true">{translate('room', showing.key.startsWith('game:') ? 'gameWon' : 'roundWon')}</span>
    <div className="team-celebration-burst" aria-hidden="true">{Array.from({ length: phone ? 18 : 40 }, (_, index) =>
      <i key={index} style={{ '--x': `${(index * 37) % 100}%`, '--delay': `${(index * 173) % 2600}ms`, '--turn': `${(index * 53) % 360}deg`, width: 8 + (index % 3) * 3, height: 12 + (index % 4) * 3, background: `var(--a${index % 6 + 1})` } as React.CSSProperties} />)}</div>
    <p className="team-celebration-card"><span className="team-celebration-emoji" aria-hidden="true">{showing.emojis.length > 1 ? showing.emojis.join(' ') : emoji}</span><strong>{c(!phone ? 'wins' : showing.key.startsWith('game:') ? 'winsGame' : 'winsRound', { team: showing.name })}</strong>
      {text && !phone && <span className="team-celebration-text">“{text}”</span>}{phone && state.screenConnected && <small>{translate('room', 'cheerOnScreen')}</small>}</p>
  </div>;
}
