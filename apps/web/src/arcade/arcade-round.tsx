import { useEffect, useState } from 'react';
import type { ArcadeAction, RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { newId, roomApi } from '../room/api.js';
import { navigate } from '../navigation.js';
import { CopyButton } from '../room/join-qr.js';
import { Popover } from '../room/room-chrome.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { arcadeProblem } from './arcade-text.js';
import './arcade.css';

// An arcade round has no host: the lobby's leader runs it while playing along. The leader gets one big button
// only when the round waits for them; the occasional tools (shuffle, end now, stop) sit in a menu in the round bar.

const HERE_MS = 15_000;
const NEXT_ICON: Partial<Record<ArcadeAction, IconName>> = { begin: 'play', resume: 'play', 'confirm-teams': 'check', start: 'play', reveal: 'trophy', end: 'undo-2' };

/** Keeps this phone's member present in the lobby, and brings everyone back to the lobby when the round ends. */
export function useArcadeRound(state: RoomSnapshot | undefined) {
  const lobbyId = state?.role === 'player' ? state.arcade?.lobbyId : undefined; const finished = state?.view.status === 'FINISHED';
  useEffect(() => {
    if (!lobbyId) return;
    const here = () => { void roomApi(`/api/arcade/lobbies/${lobbyId}/here`, {}).catch(() => {}); };
    here(); const timer = setInterval(here, HERE_MS); return () => clearInterval(timer);
  }, [lobbyId]);
  useEffect(() => { if (lobbyId && finished) navigate(`/?arcade=${lobbyId}`, { replace: true }); }, [lobbyId, finished]);
}

/** Sends one of the leader's steps; shared by the big button and the menu. */
export function useLeaderStep(state: RoomSnapshot) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const act = (action: ArcadeAction) => {
    setBusy(true); setError('');
    void roomApi(`/api/arcade/rounds/${state.view.sessionId}/act`, { action, stageRunId: action === 'begin' || action === 'resume' || action === 'end' ? null : state.view.stage?.id ?? null })
      .catch(cause => setError(arcadeProblem(cause))).finally(() => setBusy(false));
  };
  return { act, busy, error };
}

/** The step the round is waiting on the leader for, if any. While everyone plays there is none. */
function waitingStep(state: RoomSnapshot): { action: ArcadeAction; label: string; blocked?: boolean } | null {
  const stage = state.view.stage;
  if (state.view.status === 'LOBBY') return { action: 'begin', label: 'Start the round' };
  if (state.view.status === 'PAUSED') return { action: 'resume', label: 'Continue' };
  if (!stage || state.view.status !== 'RUNNING') return null;
  if (stage.teams?.forming) return { action: 'confirm-teams', label: 'Start round', blocked: stage.teams.teams.every(team => team.memberIds.length === 0) };
  if (stage.status === 'ACTIVE' && stage.explain) return { action: 'start', label: `Start (${stage.explain.readyIds.length} of ${state.players.length} ready)` };
  if (stage.duel && !stage.revealed) return stage.status === 'ACTIVE' ? { action: 'close', label: 'Start duel' } : null;
  // Territory as one game (page 49) moves on by itself, turn by turn; its end screen leads back to the lobby.
  if (state.arcade?.game === 'territory') return stage.territory?.phase === 'end' ? { action: 'end', label: 'Back to the lobby' } : null;
  // A map round (page 49) shows each answer by itself and moves on by itself; the answer has the leader's Next.
  if (stage.minigame?.geoPlace && (stage.status === 'CLOSED' || stage.revealed) && !(stage.revealed && stage.minigame.geoPlace.index + 1 >= stage.minigame.geoPlace.count)) return null;
  if (stage.status === 'CLOSED' && !stage.revealed) return { action: 'reveal', label: 'Show the results' };
  if (stage.revealed) return { action: 'end', label: 'Back to the lobby' };
  return null;
}

/** Above the round: the leader's one big button when the round waits for them; for the others, a way back after the results. */
export function ArcadeLeaderNext({ state, disabled }: { state: RoomSnapshot; disabled: boolean }) {
  const { act, busy, error } = useLeaderStep(state);
  const arcade = state.arcade!; const stage = state.view.stage;
  if (state.view.status === 'FINISHED') return <p role="status" className="arcade-round">Back to the lobby…</p>;
  if (!arcade.leader) return stage?.revealed ? <p className="arcade-round wait-note">Waiting for the leader to go back to the lobby… <button type="button" className="ghost" onClick={() => navigate(`/?arcade=${arcade.lobbyId}`, { replace: true })}>Go now</button></p> : null;
  const next = waitingStep(state);
  if (!next && !error) return null;
  return <div className="arcade-round" role="group" aria-label="Leader">
    {error && <p role="alert" className="error">{error}</p>}
    {next && <button type="button" className="primary arcade-next" disabled={disabled || busy || next.blocked} onClick={() => act(next.action)}>
      {NEXT_ICON[next.action] && <Icon name={NEXT_ICON[next.action]!} />}{next.label}</button>}
    {/* After the results: the same game once more, with new values (another graph, new dots, a new target…). */}
    {next?.action === 'end' && <PlayAgain lobbyId={arcade.lobbyId} disabled={disabled || busy} />}
  </div>;
}

export function PlayAgain({ lobbyId, disabled }: { lobbyId: string; disabled: boolean }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  // The room ends and every phone goes through the lobby straight into the new round.
  const again = () => { setBusy(true); setError(''); void roomApi(`/api/arcade/lobbies/${lobbyId}/again`, { roundId: newId() }).catch(cause => { setError(arcadeProblem(cause)); setBusy(false); }); };
  return <>{error && <p role="alert" className="error">{error}</p>}
    <button type="button" className="ghost arcade-next" disabled={disabled || busy} onClick={again}><Icon name="refresh-cw" /> {busy ? 'Starting…' : 'Play again'}</button></>;
}

/** Show on a TV or laptop: a link for a screen that watches the round (only a seated player may ask for one). */
function ArcadeDisplayLink({ sessionId }: { sessionId: string }) {
  const t = useTexts('arcade-round');
  const [url, setUrl] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true; setBusy(true);
    void roomApi<{ token: string }>(`/api/arcade/rounds/${sessionId}/display`, {}).then(({ token }) => { if (mounted) setUrl(`${location.origin}/?room=${sessionId}&display=1#access=${token}`); })
      .catch(cause => { if (mounted) setError(arcadeProblem(cause)); }).finally(() => { if (mounted) setBusy(false); });
    return () => { mounted = false; };
  }, [sessionId]);
  return <div className="ar-screen">
    {busy && <p className="arcade-round-label">{t('screenMaking')}</p>}
    {url && <><a className="link-button" href={url} target="_blank" rel="noreferrer">{t('screenOpen')}</a><CopyButton text={url} label={t('screenCopy')} /></>}
    {error && <p role="alert" className="error">{error}</p>}
  </div>;
}

/** The leader's menu in the round bar (board Arc_round): a ☆ Leader pill with the tools needed now and then. */
export function ArcadeLeaderMenu({ state, disabled }: { state: RoomSnapshot; disabled: boolean }) {
  const t = useTexts('arcade-round');
  const { act, busy, error } = useLeaderStep(state); const [stopping, setStopping] = useState(false); const [screen, setScreen] = useState(false);
  const stage = state.view.stage; const off = disabled || busy;
  const playing = state.view.status === 'RUNNING' && stage?.status === 'ACTIVE' && !stage.teams?.forming && !stage.explain;
  const places = Boolean(stage?.minigame?.geoPlace); const territory = state.arcade?.game === 'territory';
  return <Popover label={t('leaderTools')} text={<><Icon name="star" />{t('leader')}</>} className="round-tools ar-leader" closeOnAction>
    <p className="ar-menu-head"><Icon name="star" /> {t('youLead')}</p>
    {error && <p role="alert" className="error">{error}</p>}
    {stage?.teams?.forming && stage.teams.formation === 'random' && <button type="button" className="ar-item" disabled={off} onClick={() => act('shuffle-teams')}><Icon name="refresh-cw" />{t('shuffle')}</button>}
    {/* A map round (page 49, board 10): another place for everyone (this one's points dropped), or end it now and count what was played. */}
    {playing && places && <button type="button" className="ar-item" disabled={off} onClick={() => act('another')}><Icon name="shuffle" />{t('anotherPlace')}</button>}
    {playing && !stage?.duel && !places && !territory && <button type="button" className="ar-item" disabled={off} onClick={() => act('close')}><Icon name="skip-forward" />{t('endNow')}</button>}
    {(places || territory) && state.view.status === 'RUNNING' && stage?.territory?.phase !== 'end' && <button type="button" className="ar-item" disabled={off} onClick={() => act('end')}><Icon name="skip-forward" />{t('endCount')}</button>}
    <button type="button" className="ar-item" data-keep-open aria-expanded={screen} onClick={() => setScreen(!screen)}><Icon name="tv" />{t('showScreen')}</button>
    {screen && <ArcadeDisplayLink sessionId={state.view.sessionId} />}
    {!stopping ? <button type="button" className="ar-item ar-stop" data-keep-open disabled={off} onClick={() => setStopping(true)}><Icon name="x" />{t('stop')}</button>
      // Stopping asks first: one tap too many must not end everyone's round.
      : <div className="arcade-round-confirm" role="group" aria-label={t('stop')}><p>{t('stopAsk')}</p>
        <div className="actions"><button type="button" className="danger" disabled={off} onClick={() => { setStopping(false); act('end'); }}>{t('stopYes')}</button><button type="button" className="ghost" data-keep-open onClick={() => setStopping(false)}>{t('keepPlaying')}</button></div></div>}
  </Popover>;
}
