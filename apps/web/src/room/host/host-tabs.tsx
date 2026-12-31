import { useEffect, useState, type ReactNode } from 'react';
import { formatRoomCode, type MusicProgress, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { Avatar } from '../../players/avatar.js';
import { useTexts } from '../../i18n/texts.js';
import { roomApi } from '../api.js';
import { Scoreboard } from '../results.js';
import { GraphicSoundRow, HostMusicPanel } from '../host-music-controls.js';
import { PlayerTools } from '../host-player-list.js';
import type { RoundTool } from './round/which-tool.js';
import { EditTeams } from './edit-teams.js';

type Send = (type: string, extra?: Record<string, unknown>) => void;
export type HostTab = 'round' | 'scores' | 'players' | 'music' | 'settings';
const TABS = [['round', 'tabRound'], ['scores', 'tabScores'], ['players', 'tabPlayers'], ['music', 'tabMusic'], ['settings', 'tabSettings']] as const;

/**
 * The tabs on the right of the host's screen (boards HostRoom, …Closed, …Revealed, …Time, HT_tools); under the stage on
 * a phone. Round (page 40) comes first: the round's own tool, with a dot while the round waits on the host. It opens by
 * itself when a round brings a tool and steps back to Scores when the round no longer has one. `round` absent (the
 * host's phone, which shows the tool in a sheet under the screen): no Round tab.
 */
export function HostTabs({ state, disabled, send, onError, onSaved, music, onAllSettings, top, round }: {
  state: RoomSnapshot; disabled: boolean; send: Send; onError: (message: string) => void; onSaved: () => void; music: MusicProgress | null | undefined; onAllSettings: () => void; top?: ReactNode;
  round?: { tool: RoundTool | null; panel: ReactNode } | undefined;
}) {
  const t = useTexts('host-room');
  const tool = round?.tool ?? null;
  const [tab, setTab] = useState<HostTab>(tool ? 'round' : 'scores');
  useEffect(() => { if (tool) setTab('round'); }, [tool?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!tool) setTab(current => current === 'round' ? 'scores' : current); }, [tool]);
  const tabs = TABS.filter(([key]) => key !== 'round' || round);
  return <aside className="hr-side" aria-label={t('roomTabs')}>
    {top}
    <div className="hr-tabs" role="tablist" aria-label={t('roomTabs')}>{tabs.map(([key, label]) =>
      <button key={key} type="button" role="tab" id={`hr-tab-${key}`} aria-controls="hr-tab-panel" aria-selected={tab === key} onClick={() => setTab(key)}>{t(label)}
        {key === 'round' && tool?.needsHost && <><span className="hr-tab-dot" aria-hidden="true" /><span className="visually-hidden">{t('roundNeedsYou')}</span></>}</button>)}</div>
    <div key={tab} className="hr-tab-panel" id="hr-tab-panel" role="tabpanel" aria-labelledby={`hr-tab-${tab}`}>
      {tab === 'round' && round?.panel}
      {tab === 'scores' && <>
        <p className="hr-tab-head"><span>{t('scoresAfter')}</span><span>{t('scoresSeen', { state: t(state.settings.showScores ? 'on' : 'off') })}</span></p>
        {state.view.standings.length || state.players.length ? <div className="hr-scores"><Scoreboard state={state} disabled={disabled} send={send} compact /></div> : <p className="hr-empty">{t('noScores')}</p>}
      </>}
      {tab === 'players' && <PlayersTab state={state} disabled={disabled} send={send} onError={onError} />}
      {tab === 'music' && (state.view.music ? <div className="hr-music"><HostMusicPanel key={state.view.sessionId} state={state} progress={music} onError={onError} /></div> : <div className="hr-music"><p className="hr-empty">{t('noMusic')}</p>
        {/* A round graphic's own sound can be set without any music (owner, 16 Dec 2026). */}
        <GraphicSoundRow state={state} onError={onError} /></div>)}
      {tab === 'settings' && <LiveSettings state={state} disabled={disabled} onError={onError} onSaved={onSaved} onAll={onAllSettings} />}
    </div>
  </aside>;
}

/** Who is in, with what they are doing right now (board HostRoomClosed): answered, still thinking, reconnecting. */
function PlayersTab({ state, disabled, send, onError }: { state: RoomSnapshot; disabled: boolean; send: Send; onError: (message: string) => void }) {
  const t = useTexts('host-room');
  const [open, setOpen] = useState<string>();
  const stage = state.view.stage; const answered = new Set(stage?.answeredIds ?? []);
  const asking = Boolean(stage?.answeredIds) && stage?.status === 'ACTIVE' && !stage.revealed;
  const away = state.players.filter(player => !player.connected).length;
  return <>
    <p className="hr-tab-head"><span>{away ? t('playersLine', { count: state.players.length, away }) : t('playersLineAll', { count: state.players.length })}</span><span>{t('joinLink', { code: formatRoomCode(state.roomCode) })}</span></p>
    <EditTeams state={state} disabled={disabled} send={send} />
    <ul className="hr-players">{state.players.map(player => {
      const did = answered.has(player.id);
      const status = !player.connected ? t(did ? 'stAwayKept' : 'stAway') : stage?.answeredIds ? t(did ? 'stAnswered' : asking ? 'stThinking' : 'stOnline') : t('stOnline');
      return <li key={player.id} className={player.connected ? undefined : 'is-away'}>
        <div className="hr-player">
          <span className="hr-player-face"><Avatar look={player.look} size={28} /><span className="hr-dot" aria-hidden="true" /></span>
          <span className="hr-player-text"><span className="hr-player-name">{player.displayName}</span><span className="hr-player-state">{status}</span></span>
          <button type="button" className="hr-ghost hr-icon" aria-label={t('manage', { name: player.displayName })} aria-expanded={open === player.id} onClick={() => setOpen(open === player.id ? undefined : player.id)}><Icon name="ellipsis" size={16} /></button>
        </div>
        {open === player.id && <PlayerTools player={player} state={state} disabled={disabled} send={send} onError={onError} />}
      </li>;
    })}</ul>
  </>;
}

/** The settings a host changes mid-game, one switch each (board HostRoomTime), and the way to all of them. */
function LiveSettings({ state, disabled, onError, onSaved, onAll }: { state: RoomSnapshot; disabled: boolean; onError: (message: string) => void; onSaved: () => void; onAll: () => void }) {
  const t = useTexts('host-room'); const s = state.settings;
  const change = (fields: Record<string, unknown>) => { void roomApi(`/api/rooms/${state.view.sessionId}/settings`, fields).then(onSaved, () => onError(t('settingFailed'))); };
  const locked = (s.locked ?? []).includes('autoClose');
  const rows: { key: string; label: string; sub?: string; on: boolean; flip: () => void; locked?: boolean }[] = [
    { key: 'scores', label: t('sScores'), sub: t('sScoresSub'), on: s.showScores, flip: () => change({ showScores: !s.showScores }) },
    { key: 'reactions', label: t('sReactions'), sub: s.reactionLimit === 0 ? t('sReactionsNoLimit') : t('sReactionsSub', { count: s.reactionLimit }), on: s.reactions, flip: () => change({ reactions: !s.reactions }) },
    { key: 'soundboard', label: t('sSoundboard'), on: Boolean(s.soundboard), flip: () => change({ soundboard: !s.soundboard }) },
    { key: 'break', label: t('sBreak'), sub: t('sBreakSub', { percent: s.breakPercent }), on: s.breakVotes, flip: () => change({ breakVotes: !s.breakVotes }) },
    { key: 'autoClose', label: t('sAutoClose'), sub: locked ? t('sLocked') : t('sAutoCloseSub', { seconds: s.autoCloseSeconds }), on: s.autoClose, flip: () => change({ autoClose: !s.autoClose }), locked },
  ];
  return <>
    <p className="hr-tab-note">{t('liveNote')}</p>
    {rows.map(row => <div key={row.key} className="hr-switch-row">
      <span className="hr-switch-text"><span id={`hr-set-${row.key}`}>{row.label}</span>{row.sub && <small>{row.sub}</small>}</span>
      <button type="button" role="switch" className="hr-switch" aria-checked={row.on} aria-labelledby={`hr-set-${row.key}`} disabled={disabled || row.locked} onClick={row.flip} />
    </div>)}
    <button type="button" className="hr-button hr-wide" onClick={onAll}>{t('allSettings')}</button>
  </>;
}
