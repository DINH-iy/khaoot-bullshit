import { useEffect, useState } from 'react';
import { accuracy, LeaderboardSchema, winRate, type Leaderboard as Board, type PersonStats, type RankingKey } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import type { IconName } from '../../presentation/icons.js';
import { Icon } from '../../presentation/icons.js';
import { Button } from '../../ui/button.js';
import { PageButtons } from '../../ui/paged-result-list.js';
import { Face } from '../admin-ui.js';

type Key = TextKeyOf<'admin-people'>;
// The titles (board Adm_board; the server picks the top three of each over everyone, see LEADERBOARD_TITLES).
const TITLES: Record<string, { icon: IconName; title: Key; value: Key }> = {
  wins: { icon: 'trophy', title: 'titleChampion', value: 'valueWins' },
  accuracy10: { icon: 'brain', title: 'titleBrainiac', value: 'valuePercentRight' },
  wrong: { icon: 'frown', title: 'titleWrong', value: 'valueWrong' },
  right: { icon: 'target', title: 'titleSharpshooter', value: 'valueRight' },
  duelsWon: { icon: 'swords', title: 'titleDuels', value: 'valueDuels' },
  arcadeWins: { icon: 'joystick', title: 'titleArcade', value: 'valueWins' },
  biggestWin: { icon: 'cherry', title: 'titleHighRoller', value: 'valueChips' },
  games: { icon: 'party-popper', title: 'titleParty', value: 'valueGames' },
};
// The board's order of the eight cards.
const ORDER = ['wins', 'accuracy10', 'wrong', 'right', 'duelsWon', 'arcadeWins', 'biggestWin', 'games'];

interface Column { key: RankingKey; label: Key; show: (stats: PersonStats) => string; more?: boolean }
const percent = (value: number | null) => value === null ? '–' : `${value}%`;
const COLUMNS: Column[] = [
  { key: 'games', label: 'colGames', show: stats => stats.games.toLocaleString() },
  { key: 'wins', label: 'colWins', show: stats => stats.wins.toLocaleString() },
  { key: 'winRate', label: 'colWinRate', show: stats => percent(winRate(stats)), more: true },
  { key: 'podiums', label: 'colTop3', show: stats => stats.podiums.toLocaleString(), more: true },
  { key: 'points', label: 'colPoints', show: stats => stats.points.toLocaleString(), more: true },
  { key: 'right', label: 'colRightCount', show: stats => stats.right.toLocaleString(), more: true },
  { key: 'wrong', label: 'colWrong', show: stats => stats.wrong.toLocaleString(), more: true },
  { key: 'accuracy', label: 'colRight', show: stats => percent(accuracy(stats)) },
  { key: 'minigames', label: 'colMinigames', show: stats => stats.minigames.toLocaleString() },
  { key: 'duelsWon', label: 'colDuels', show: stats => stats.duelsWon.toLocaleString() },
  { key: 'arcadeWins', label: 'colArcade', show: stats => stats.arcadeWins.toLocaleString() },
];

/** Everyone's totals (board Adm_board): eight titles, then a table that sorts by any column; More numbers shows the rest. */
export function Leaderboard({ personHref, onOpen }: { personHref: (id: string) => string; onOpen: (id: string, event: React.MouseEvent) => void }) {
  const t = useTexts('admin-people');
  const [sort, setSort] = useState<RankingKey>('wins'); const [page, setPage] = useState(0); const [more, setMore] = useState(false);
  const [board, setBoard] = useState<Board>(); const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    void roomApi<unknown>(`/api/host/people/stats?sort=${sort}&page=${page}`).then(result => { if (live) { setBoard(LeaderboardSchema.parse(result)); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [sort, page]);
  if (failed) return <p role="alert" className="aui-error">{t('boardFailed')}</p>;
  if (!board) return <p role="status" className="aui-sub">{t('loading')}</p>;
  if (!board.played) return <p className="aui-sub">{t('boardEmpty')}</p>;
  const columns = COLUMNS.filter(column => more || !column.more || column.key === sort);
  const titles = ORDER.map(key => board.titles.find(title => title.key === key)).filter(title => title !== undefined);
  const from = page * board.pageSize + 1;
  return <div className="aui-section-gap">
    <ul className="board-titles" aria-label={t('titles')}>{titles.map(({ key, top }) => {
      const title = TITLES[key]!; const value = (number: number) => t(title.value, { value: number.toLocaleString() });
      return <li key={key} className="aui-card board-title">
        <span className="board-title-icon" aria-hidden="true"><Icon name={title.icon} size={19} /></span>
        <span className="board-title-text"><span className="aui-sub">{t(title.title)}</span>
          {top[0] ? <span className="board-title-who aui-ell">{top[0].name}<span className="aui-muted"> · {value(top[0].value)}</span></span> : <span className="aui-muted">{t('nobodyYetShort')}</span>}
          {more && top.slice(1).map((row, index) => <span key={row.personId} className="aui-sub aui-ell">{index + 2}. {row.name} · {value(row.value)}</span>)}</span>
      </li>;
    })}</ul>
    <div className="aui-card aui-table board-table" role="table" aria-label={t('leaderboard')}>
      <div className="aui-th" role="row"><span role="columnheader" className="bc-place">#</span><span role="columnheader" className="bc-name">{t('colName')}</span>
        {columns.map(column => <span key={column.key} role="columnheader" className="bc-num num" aria-sort={column.key === sort ? 'descending' : 'none'}>
          <button type="button" className={`board-sort${column.key === sort ? ' on' : ''}`} onClick={() => { setSort(column.key); setPage(0); }}>{t(column.label)}</button></span>)}</div>
      {board.rows.map((row, index) => {
        // A shared place is shown once, on its first row.
        const shared = index > 0 && board.rows[index - 1]!.place === row.place;
        return <div key={row.stats.personId} role="row" className="aui-row aui-link-row">
          <span role="cell" className={`bc-place place-${row.place}`}>{shared ? '' : row.place.toLocaleString()}</span>
          <span role="cell" className="bc-name"><Face name={row.name} size={24} /><a className="aui-ell board-name aui-row-link" href={personHref(row.stats.personId)} onClick={event => onOpen(row.stats.personId, event)}>{row.name}</a></span>
          {columns.map(column => <span key={column.key} role="cell" className="bc-num num">{column.show(row.stats)}</span>)}
        </div>;
      })}
    </div>
    <div className="board-foot">
      <Button kind="ghost" size="sm" icon={more ? 'chevron-up' : 'chevron-down'} label={more ? t('fewerNumbers') : t('moreNumbers')} onClick={() => setMore(!more)} />
      <PageButtons page={page} pages={Math.ceil(board.total / board.pageSize)} onPage={setPage}
        label={t('range', { from: from.toLocaleString(), to: (from + board.rows.length - 1).toLocaleString(), total: board.total.toLocaleString() })} />
    </div>
  </div>;
}
