import { counted, resultText as t } from '../../results/words.js';

/** A long name takes a smaller title, so it stays on two lines above the map. */
export const MapTitle = ({ text }: { text: string }) => <strong className={[...text].length > 32 ? 'is-long' : undefined}>{text}</strong>;


/** What happened on the map, as every other result says it (page 60). `rank`: the same for everyone who shares a place, null without an answer. */
export function mapTitle(rows: readonly { name: string; rank: string | number | null }[], exact: boolean): string {
  const played = rows.filter(row => row.rank !== null); const first = played[0]; if (!first) return t('dotsNone');
  const winners = played.filter(row => row.rank === first.rank).length;
  return winners === 1 ? t(exact ? 'spotOn' : 'closest', { name: first.name }) : winners === 2 ? t('tie') : counted(exact ? 'spotOnMany' : 'tieMany', { count: winners });
}

/** The points of a row as a pill, as on every other result; nothing without points, and no pill for points lost. */
export const RankPoints = ({ text }: { text: string }) => text === '0' ? null : <span className={`geo-rank-points${text.startsWith('+') ? ' is-pill' : ' is-lost'}`}>{text}</span>;
