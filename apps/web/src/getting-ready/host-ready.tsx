import type { FilesState, RoomFiles, RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { Avatar } from '../players/avatar.js';
import { useTexts } from '../i18n/texts.js';
import { useAnchored } from '../room/host/round-tools.js';
import { ReadyRing } from './ring.js';

type Player = RoomSnapshot['players'][number];
export const NO_FILES: RoomFiles = { players: {}, screen: null };
export const isReady = (files: FilesState | undefined) => files?.state === 'ready' || files?.state === 'simple';
const busy = (files: FilesState | undefined) => files?.state === 'loading' || files?.state === 'slow';
/** A ring from a quarter: nothing in yet is still a small piece, so the ring is seen. */
export const quarterShare = (files: FilesState) => files.quarter ? files.quarter / 4 : .12;

/** The room's phones: how many told how far they are, how many can play, and who is still at it (connected ones). */
export function countReady(players: readonly Player[], files: RoomFiles): { total: number; ready: number; waiting: Player[] } {
  const known = players.filter(player => files.players[player.id]);
  return { total: known.length, ready: known.filter(player => player.connected && isReady(files.players[player.id])).length,
    waiting: known.filter(player => player.connected && busy(files.players[player.id])) };
}

/** A player's face with its ring while the phone gets ready (44 px in the list, 38 on the host's phone). */
export function FaceRing({ files, size = 44 }: { files: FilesState | undefined; size?: 38 | 44 }) {
  return busy(files) ? <ReadyRing size={size} thickness={3} share={quarterShare(files!)} /> : null;
}

/** What stands under a player's name instead of *Phone*; null when this phone told nothing. */
export function FilesText({ files }: { files: FilesState | undefined }) {
  const t = useTexts('getting-ready');
  if (!files) return null;
  if (busy(files)) return <>{t(files.state === 'slow' ? 'hostSlow' : 'gettingMap')}</>;
  return <><Icon name="check" size={13} />{t(files.state === 'simple' ? 'hostSimple' : 'hostReady')}</>;
}

/** The line above the list: how many phones are ready; a click says what it means and who is still at it. */
export function ReadyLine({ players, files }: { players: readonly Player[]; files: RoomFiles }) {
  const t = useTexts('getting-ready'); const { open, setOpen, box } = useAnchored();
  const { total, ready, waiting } = countReady(players, files);
  if (!total) return null;
  const all = ready === total;
  return <div ref={box} className="hr-anchor gr-anchor">
    <button type="button" className="gr-line" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
      {all ? <><Icon name="check" size={15} className="gr-ok" />{t('allReady')}</> : <><ReadyRing size={18} thickness={3} share={ready / total} />{t(total === 1 ? 'readyOne' : 'readyCount', { ready, total })}<Icon name="chevron-down" size={13} /></>}
    </button>
    <span className="visually-hidden" role="status">{all ? t('allReady') : ''}</span>
    {open && <div className="hr-pop gr-pop" role="dialog" aria-label={t('anyTime')}>
      <h3>{t('anyTime')}</h3><p>{t('explain')}</p>
      {waiting.length > 0 && <div className="gr-who">{waiting.slice(0, 6).map(player => <span key={player.id} className="hl-face" title={player.displayName}><FaceRing files={files.players[player.id]} />
        <Avatar look={player.look} size={36} /><span className="hl-dot" aria-hidden="true" /><span className="visually-hidden">{player.displayName}</span></span>)}
        <span>{waiting.length > 6 ? t('stillMore', { count: waiting.length - 6 }) : t('still')}</span></div>}
    </div>}
  </div>;
}

/** On the host's phone: the first row of the checks; a tap opens the players. */
export function ReadyCheck({ players, files, onOpen }: { players: readonly Player[]; files: RoomFiles; onOpen: () => void }) {
  const t = useTexts('getting-ready'); const { total, ready } = countReady(players, files);
  if (!total) return null;
  if (ready === total) return <li className="is-ok gr-only-phone"><span className="hl-mark" aria-hidden="true"><Icon name="check" size={13} /></span>
    <span className="hl-check-text"><strong>{t('allReady')}</strong><small>{t('haveMap')}</small></span></li>;
  return <li className="gr-only-phone"><button type="button" className="gr-check" aria-haspopup="dialog" onClick={onOpen}><ReadyRing size={24} thickness={3.5} share={ready / total} />
    <span className="hl-check-text"><strong>{t(total === 1 ? 'readyOne' : 'readyCount', { ready, total })}</strong><small>{t('anyTime')}</small></span><Icon name="chevron-right" size={15} /></button></li>;
}

/** The same explanation at the top of the players' sheet on the host's phone. */
export function ReadyNote({ players, files }: { players: readonly Player[]; files: RoomFiles }) {
  const t = useTexts('getting-ready'); const { total, ready } = countReady(players, files);
  if (!total || ready === total) return null;
  return <div className="gr-sheet-note"><ReadyRing size={24} thickness={3.5} share={ready / total} />
    <span><b>{t(total === 1 ? 'readyOne' : 'readyCount', { ready, total })}</b><small>{t('explainShort')}</small></span></div>;
}
