import type { BenchQuestion, RunningOrderRow } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { gameName } from '../../presentation/game-names.js';
import { useTexts, type Translate, type TextKeyOf } from '../../i18n/texts.js';

type T = Translate<TextKeyOf<'host-room'>>;
const KIND = { quiz: 'kindQuiz', quizboard: 'kindQuizBoard', text: 'kindText', order: 'kindOrder', number: 'kindNumber', media: 'kindMedia', drawing: 'kindDrawing', info: 'kindInfo', scoreboard: 'kindScoreboard', vote: 'kindVote',
  minigame: 'kindMinigame', challenge: 'kindChallenge', duel: 'kindDuel', route: 'kindRoute', teams: 'kindTeams', answers: 'kindAnswers', whowrote: 'kindWhoWrote', aboutplayer: 'kindAboutPlayer', mostlikely: 'kindMostLikely' } as const;

/** A scene's name in the list: its own (when the server gives one), else what it is; a minigame by its game. */
export function rowName(row: RunningOrderRow, t: T): string {
  return row.title ?? (row.game ? gameName(row.game) : t(KIND[row.kind]));
}
/** The quiet second line: where a scene with parts is, how many it has, or a party choice's routes. */
function rowLine(row: RunningOrderRow, t: T): string | null {
  if (row.kind === 'route' && row.options?.length) return t('routeOptions', { options: row.options.join(t('or')) });
  if (row.state === 'now') return [row.parts > 1 && row.part ? t('partOf', { part: row.part, count: row.parts }) : null, t('now')].filter(Boolean).join(' · ');
  if (row.parts > 1) return t(row.kind === 'quiz' ? 'parts' : 'partsMore', { count: row.parts });
  return row.title && !row.game && !['info', 'scoreboard', 'route', 'teams', 'answers', 'whowrote', 'aboutplayer', 'mostlikely', 'quizboard'].includes(row.kind) ? t(KIND[row.kind]) : null;
}

/**
 * Going to any question on the test bench (bench rooms only; the server decides, `stage.jump`): every scene of the
 * game is listed and is a button, and the scene on screen shows its questions as small numbered buttons.
 */
export interface OrderJump { questions: readonly BenchQuestion[]; current: { nodeKey: string; stageKey: string } | null; disabled: boolean; go: (question: BenchQuestion) => void }

/** On the bench: every scene, in the game's order, with its state from the running order (played, on screen, still to come). */
function benchRows(rows: readonly RunningOrderRow[], jump: OrderJump): { row: RunningOrderRow; parts: BenchQuestion[] }[] {
  const played = new Set(rows.filter(row => row.state !== 'next').map(row => row.key));
  const scenes = new Map<string, BenchQuestion[]>();
  for (const question of jump.questions) scenes.set(question.nodeKey, [...(scenes.get(question.nodeKey) ?? []), question]);
  return [...scenes].map(([key, parts]) => {
    const first = parts[0]!; const now = jump.current?.nodeKey === key;
    const part = now ? parts.findIndex(question => question.stageKey === jump.current!.stageKey) + 1 : 0;
    return { parts, row: { key, state: now ? 'now' : played.has(key) ? 'done' : 'next', kind: first.kind, parts: first.parts, ...(part ? { part } : {}),
      // On the bench (nobody real is playing) a round goes by its question, the kind under it; a scene with a name keeps it.
      ...(first.title || first.prompt ? { title: first.title ?? first.prompt! } : {}), ...(first.game ? { game: first.game } : {}) } };
  });
}

/** The running order (board HostRoom, left column): played scenes ticked and faded, the current one raised, the rest numbered. On the bench every row goes there. */
export function RunningOrder({ rows, onLobby, jump }: { rows: readonly RunningOrderRow[]; onLobby?: (() => void) | undefined; jump?: OrderJump | undefined }) {
  const t = useTexts('host-room');
  const shown = jump?.questions.length ? benchRows(rows, jump) : rows.map(row => ({ row, parts: [] as BenchQuestion[] }));
  const branches = !jump && rows.at(-1)?.kind === 'route' && rows.at(-1)?.state !== 'done';
  return <nav className="hr-order" aria-label={t('runningOrder')}>
    <span className="hr-caps">{t('runningOrder')}</span>
    <ol>{shown.map(({ row, parts }, index) => {
      const line = rowLine(row, t);
      const body = <>
        <span className="hr-order-num" aria-hidden="true">{row.state === 'done' ? <Icon name="check" size={12} /> : index + 1}</span>
        <span className="hr-order-text"><span className="hr-order-name">{rowName(row, t)}</span>{line && <span className="hr-order-line">{line}</span>}</span>
      </>;
      return <li key={row.key} className={`hr-order-row is-${row.state}${jump ? ' is-jump' : ''}`} aria-current={row.state === 'now' ? 'step' : undefined}>
        {jump && parts[0] ? <button type="button" className="hr-order-go" disabled={jump.disabled} title={`Go to ${rowName(row, t)}`} onClick={() => jump.go(parts[0]!)}>{body}</button> : body}
        {jump && row.state === 'now' && parts.length > 1 && <span className="hr-order-parts" role="group" aria-label={`Questions of ${rowName(row, t)}`}>
          {parts.map(question => <button type="button" key={question.stageKey} className="hr-order-part" disabled={jump.disabled}
            aria-current={question.stageKey === jump.current?.stageKey ? 'step' : undefined} aria-label={`Question ${question.part} of ${question.parts}`} onClick={() => jump.go(question)}>{question.part}</button>)}
        </span>}
      </li>;
    })}</ol>
    {branches && <p className="hr-order-more">{t('afterChoice')}</p>}
    <span className="hr-grow" />
    {onLobby && <button type="button" className="hr-ghost hr-order-lobby" onClick={onLobby}><Icon name="undo-2" size={15} />{t('backToLobby')}</button>}
  </nav>;
}
