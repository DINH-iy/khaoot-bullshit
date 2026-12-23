import type { ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { translate } from '../../i18n/texts.js';
import { teamName } from '../teams.js';
import { cardMarks } from '../result-cards.js';
import { ordinal } from '../../i18n/ordinal.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** What one made thing is, for its byline (“Picture by”) and its badges. */
export type ShowKind = 'image' | 'gif' | 'video' | 'drawing' | 'text';

/**
 * One thing a player (or team) made, as page 41 shows it: on the shared screen one by one or on the wall, and on the
 * phones while it is on. `score` ranks the medals: a vote's votes, otherwise the points it got.
 */
export interface ShowEntry {
  key: string; kind: ShowKind; assetId: string | null; text: string | null;
  playerId: string | null; teamId: string | null; name: string; unnamed: boolean; own: boolean;
  caption: string | null; durationMs: number | null;
  /** What the round gave its maker (“+6”), or ''. */
  gained: string; votes: number | null; score: number; place: number | null;
  /** The editor's canvas draws a sample in place of a stored file. */
  sample?: ReactNode;
}

const formatPoints = (milli: string) => {
  const negative = milli.startsWith('-'); const digits = (negative ? milli.slice(1) : milli).padStart(4, '0');
  const fraction = digits.slice(-3).replace(/0+$/, '');
  return `${negative ? '−' : ''}${digits.slice(0, -3)}${fraction ? `.${fraction}` : ''}`;
};

/** The made things of a revealed upload, drawing or vote round, in the room's order; null for any other round. */
export function showEntries(state: RoomSnapshot, stage: Stage): ShowEntry[] | null {
  const reveal = stage.reveal; const answer = reveal?.answer;
  if (!reveal || !answer || (answer.kind !== 'media' && answer.kind !== 'drawing' && answer.kind !== 'vote')) return null;
  const { unnamed } = cardMarks(stage); const self = state.selfPlayerId ?? null;
  const name = (playerId: string | null, teamId: string | null) => teamId ? teamName(state, teamId)
    : state.players.find(player => player.id === playerId)?.displayName ?? translate('play', 'formerPlayer');
  const gainedOf = (playerId: string | null, teamId: string | null) => {
    const award = teamId ? reveal.teamAwards.find(row => row.teamId === teamId) : playerId ? reveal.awards.find(row => row.playerId === playerId) : undefined;
    return award && award.amountMilli !== '0' ? { text: `${award.amountMilli.startsWith('-') ? '' : '+'}${formatPoints(award.amountMilli)}`, value: Number(award.amountMilli) / 1000 } : { text: '', value: 0 };
  };
  const ownTeam = self ? stage.teams?.teams.find(team => team.memberIds.includes(self))?.teamId ?? null : null;
  const mine = (playerId: string | null, teamId: string | null) => Boolean(self && (playerId === self || (teamId && teamId === ownTeam)));
  const rows: Omit<ShowEntry, 'place'>[] = answer.kind === 'media' ? answer.entries.map(entry => {
      const got = gainedOf(entry.playerId, null);
      return { key: entry.assetId, kind: entry.mediaKind, assetId: entry.assetId, text: null, playerId: entry.playerId, teamId: null, name: name(entry.playerId, null), unnamed: unnamed.has(entry.assetId),
        own: mine(entry.playerId, null), caption: entry.caption ?? null, durationMs: entry.durationMs ?? null, gained: got.text, votes: null, score: got.value };
    })
    : answer.kind === 'drawing' ? answer.entries.map(entry => {
      const got = gainedOf(entry.playerId, entry.teamId);
      return { key: entry.assetId, kind: 'drawing' as const, assetId: entry.assetId, text: null, playerId: entry.playerId, teamId: entry.teamId, name: name(entry.playerId, entry.teamId), unnamed: unnamed.has(entry.assetId),
        own: mine(entry.playerId, entry.teamId), caption: entry.caption ?? null, durationMs: null, gained: got.text, votes: null, score: got.value };
    })
    : answer.entries.flatMap(row => {
      const found = stage.ballot?.find(candidate => candidate.submissionId === row.submissionId); if (!found) return [];
      const content = found.content; const got = gainedOf(row.playerId, row.teamId);
      return [{ key: row.submissionId, kind: content.kind === 'media' ? content.mediaKind : content.kind, assetId: content.kind === 'text' ? null : content.assetId, text: content.kind === 'text' ? content.text : null,
        playerId: row.playerId, teamId: row.teamId, name: name(row.playerId, row.teamId), unnamed: unnamed.has(row.submissionId), own: found.own || mine(row.playerId, row.teamId),
        caption: row.caption ?? null, durationMs: content.kind === 'media' ? content.durationMs ?? null : null, gained: got.text, votes: row.votes, score: row.votes }];
    });
  // Places for the medals: ties share a place; nothing scored, no place.
  return rows.map(row => ({ ...row, place: row.score > 0 ? 1 + rows.filter(other => other.score > row.score).length : null }));
}

/** The vote's winners (page 41): every answer with the most votes, when anyone voted. */
export function voteWinners(entries: readonly ShowEntry[]): ShowEntry[] {
  const top = Math.max(0, ...entries.map(entry => entry.votes ?? 0));
  return top > 0 ? entries.filter(entry => entry.votes === top) : [];
}

/** “2nd place”, in the app's language. */
export const placeWord = (place: number) => translate('showcase', 'placeN', { place: ordinal(place) });

/** A vote's ballot as made things, numbered as every screen numbers them, without makers (they come after the vote). */
export function ballotEntries(stage: Stage): ShowEntry[] {
  return (stage.ballot ?? []).map(entry => ({ key: entry.submissionId, kind: entry.content.kind === 'media' ? entry.content.mediaKind : entry.content.kind,
    assetId: entry.content.kind === 'text' ? null : entry.content.assetId, text: entry.content.kind === 'text' ? entry.content.text : null,
    playerId: null, teamId: null, name: '', unnamed: true, own: entry.own, caption: null, durationMs: entry.content.kind === 'media' ? entry.content.durationMs ?? null : null,
    gained: '', votes: null, score: 0, place: null }));
}

/** A vote on pictures, drawings or videos (page 41's tiles); a vote on written answers keeps its rows. */
/** The name the show goes by (page 41: “Kerst-selfie · results”): the round's own name, else the game's title. */
export const showName = (stage: Pick<Stage, 'round'>, gameTitle: string) => stage.round?.name?.trim() || gameTitle;
export const picturesVote = (stage: Stage) => Boolean(stage.ballot?.length && stage.ballot.some(entry => entry.content.kind !== 'text'));
