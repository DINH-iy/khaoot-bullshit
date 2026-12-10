import type { RunningOrderRow } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { gameName } from '../../presentation/catalog.text.js';
import { useTexts, type Translate } from '../../i18n/texts.js';
import { HOST_ROOM_TEXTS } from './host-room.text.js';

type T = Translate<keyof typeof HOST_ROOM_TEXTS.en>;
const KIND = { quiz: 'kindQuiz', text: 'kindText', order: 'kindOrder', number: 'kindNumber', media: 'kindMedia', drawing: 'kindDrawing', info: 'kindInfo', scoreboard: 'kindScoreboard', vote: 'kindVote',
  minigame: 'kindMinigame', challenge: 'kindChallenge', duel: 'kindDuel', route: 'kindRoute', teams: 'kindTeams' } as const;

/** A scene's name in the list: its own (when the server gives one), else what it is; a minigame by its game. */
export function rowName(row: RunningOrderRow, t: T): string {
  return row.title ?? (row.game ? gameName(row.game) : t(KIND[row.kind]));
}
/** The quiet second line: where a scene with parts is, how many it has, or a party choice's routes. */
function rowLine(row: RunningOrderRow, t: T): string | null {
  if (row.kind === 'route' && row.options?.length) return t('routeOptions', { options: row.options.join(t('or')) });
  if (row.state === 'now') return [row.parts > 1 && row.part ? t('partOf', { part: row.part, count: row.parts }) : null, t('now')].filter(Boolean).join(' · ');
  if (row.parts > 1) return t(row.kind === 'quiz' ? 'parts' : 'partsMore', { count: row.parts });
  return row.title && !row.game && !['info', 'scoreboard', 'route', 'teams'].includes(row.kind) ? t(KIND[row.kind]) : null;
}

/** The running order (board HostRoom, left column): played scenes ticked and faded, the current one raised, the rest numbered. */
export function RunningOrder({ rows, onLobby }: { rows: readonly RunningOrderRow[]; onLobby?: (() => void) | undefined }) {
  const t = useTexts(HOST_ROOM_TEXTS);
  const branches = rows.at(-1)?.kind === 'route' && rows.at(-1)?.state !== 'done';
  return <nav className="hr-order" aria-label={t('runningOrder')}>
    <span className="hr-caps">{t('runningOrder')}</span>
    <ol>{rows.map((row, index) => {
      const line = rowLine(row, t);
      return <li key={row.key} className={`hr-order-row is-${row.state}`} aria-current={row.state === 'now' ? 'step' : undefined}>
        <span className="hr-order-num" aria-hidden="true">{row.state === 'done' ? <Icon name="check" size={12} /> : index + 1}</span>
        <span className="hr-order-text"><span className="hr-order-name">{rowName(row, t)}</span>{line && <span className="hr-order-line">{line}</span>}</span>
      </li>;
    })}</ol>
    {branches && <p className="hr-order-more">{t('afterChoice')}</p>}
    <span className="hr-grow" />
    {onLobby && <button type="button" className="hr-ghost hr-order-lobby" onClick={onLobby}><Icon name="undo-2" size={15} />{t('backToLobby')}</button>}
  </nav>;
}
