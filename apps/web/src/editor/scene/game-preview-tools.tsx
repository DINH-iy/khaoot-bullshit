import { useState } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { canSkip } from '../../room/host/primary-step.js';
import type { HostStep } from '../../room/host/host-room.js';
import { formatPoints, pointsToMilli } from '../../room/results.js';
import { formatRemaining } from '../../room/stage-timer.js';
import { Dialog } from '../../ui/dialog.js';
import { Dropdown } from '../../ui/dropdown.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../controls/icons.js';

/**
 * The host's other controls under the Game preview (owner, 14 Dec 2026), as on the host's own screen: Pause or the
 * room's Resume step, more time or no limit while a round's clock runs, Skip once the answers are closed, and Points
 * to correct a player's score. Each sends the room's own command; the host screen decides the same way (canSkip).
 */
export function GamePreviewTools({ snapshot, step, busy, nextLabel, command }: {
  snapshot: RoomSnapshot; step: HostStep | null; busy: boolean; nextLabel: string;
  command: (type: string, extra?: Record<string, unknown>) => void;
}) {
  const t = useTexts('scene-canvas-tools'); const h = useTexts('host-room');
  const [points, setPoints] = useState(false);
  const { view, settings } = snapshot; const stage = view.stage;
  const running = view.status === 'RUNNING';
  // A round's clock that runs (or waits, paused): not while teams are made or a draw still shows its cards.
  const clock = Boolean(running && stage && stage.status === 'ACTIVE' && !stage.teams?.forming && !(stage.minigameDraw && !stage.minigameDraw.drawn)
    && (stage.deadlineAt !== null || stage.pausedRemainingMs !== null));
  const quick = settings.quickTimeSeconds * 1000;
  const skip = canSkip(snapshot, step, nextLabel);
  return <>
    {running && <button type="button" className="game-preview-btn ui-press" disabled={busy} onClick={() => command('session.pause')}><Icon name="pause" size={13} />{h('pause')}</button>}
    {clock && stage && <>
      <button type="button" className="game-preview-btn ui-press" disabled={busy} title={h('addTimeTitle', { time: formatRemaining(quick) })}
        onClick={() => command('stage.timer', { stageRunId: stage.id, change: { kind: 'add', ms: quick } })}>{h('addTime', { time: formatRemaining(quick) })}</button>
      <button type="button" className="game-preview-btn ui-press" disabled={busy} title={h('removeLimit')}
        onClick={() => command('stage.timer', { stageRunId: stage.id, change: { kind: 'clear' } })}><Icon name="timer-off" size={13} />{t('gamePreviewNoLimit')}</button>
    </>}
    {/* The wheel, as on the host's screen (owner, 15 Dec 2026: spinning did not work in the preview): spin, close, clear its note. */}
    {running && stage && view.wheel.spin && !view.wheel.spin.closed ? <button type="button" className="game-preview-btn ui-press" disabled={busy} onClick={() => command('wheel.close', { stageRunId: stage.id })}>
      <Icon name="x" size={13} />{h('closeWheel')}</button>
      : running && stage && view.wheel.canSpin && <button type="button" className="game-preview-btn ui-press" disabled={busy} onClick={() => command('wheel.spin', { stageRunId: stage.id })}>
        <Icon name="ferris-wheel" size={13} />{h(view.wheel.spin ? 'spinAgain' : 'spin')}</button>}
    {running && stage && view.wheel.current && !(view.wheel.spin && !view.wheel.spin.closed) && <button type="button" className="game-preview-btn ui-press" disabled={busy}
      onClick={() => command('wheel.clear', { stageRunId: stage.id })}><Icon name="eraser" size={13} />{h('clearWheelNote')}</button>}
    {skip && stage && <button type="button" className="game-preview-btn ui-press" disabled={busy} title={h('skip')}
      onClick={() => command('stage.advance', { stageRunId: stage.id })}><Icon name="skip-forward" size={13} />{t('gamePreviewSkip')}</button>}
    {view.status !== 'LOBBY' && snapshot.players.length > 0 && <button type="button" className="game-preview-btn ui-press" disabled={busy} aria-haspopup="dialog"
      onClick={() => setPoints(true)}><Icon name="trophy" size={13} />{t('gamePreviewPoints')}</button>}
    {points && <CorrectPoints snapshot={snapshot} busy={busy} onClose={() => setPoints(false)} save={(playerId, amountMilli) => {
      command('score.adjust', { playerId, amountMilli, reason: 'Host correction' }); setPoints(false);
    }} />}
  </>;
}

/** The host's score correction (as in the room's Scores tab): a player and the points to add or take away. */
function CorrectPoints({ snapshot, busy, onClose, save }: { snapshot: RoomSnapshot; busy: boolean; onClose: () => void; save: (playerId: string, amountMilli: string) => void }) {
  const t = useTexts('scene-canvas-tools'); const p = useTexts('play'); const c = useTexts('editor-controls');
  const total = (id: string) => snapshot.view.standings.find(row => row.playerId === id)?.amountMilli ?? '0';
  const [playerId, setPlayerId] = useState(snapshot.players[0]?.id ?? '');
  const [edit, setEdit] = useState('');
  const player = snapshot.players.find(entry => entry.id === playerId);
  const milli = pointsToMilli(edit, true);
  const ready = Boolean(player && milli && milli !== '0' && !busy);
  return <Dialog title={t('gamePreviewPoints')} width={420} unsaved={Boolean(edit)} onClose={onClose} secondary={{ label: c('cancel'), onClick: onClose }}
    primary={{ label: p('correctScore'), disabled: !ready, onClick: () => { if (ready) save(playerId, milli!); } }}>
    <div className="game-preview-points">
      <label>{p('scorePlayer')}<Dropdown value={playerId} onChange={value => { setPlayerId(value); setEdit(''); }}
        options={snapshot.players.map(entry => ({ value: entry.id, label: `${entry.displayName} · ${formatPoints(total(entry.id))}` }))} /></label>
      {player && <label>{p('correctFor', { name: player.displayName })}<input type="number" step={1} value={edit} autoFocus onChange={event => setEdit(event.target.value)} /></label>}
    </div>
  </Dialog>;
}
