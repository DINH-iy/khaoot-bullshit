import { visiblePoints } from '../game/scoring/visible-points.js';
import { defaultLook, PlayerLookSchema, SubmissionValueSchema, TeamCelebrationSchema, TEXT_DEFAULTS, type Gallery, type GalleryItem } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import { parseDefinition } from '../game/definition.js';
import { locateRunStage } from '../game/graph.js';
import { sharedFinaleSlides } from '../game/show/finale.js';
import { teamStandings } from '../game/teams/team-views.js';
import { roomAssert } from '../rooms/security.js';
import { readMinigameRun } from '../minigames/shared/rules.js';
import { drawerNow, papersOf } from '../minigames/draw-together/rules.js';

const DAY = 24 * 60 * 60 * 1000;
const FILE_KINDS = { IMAGE: 'image', GIF: 'gif', VIDEO: 'video', DRAWING: 'drawing', AUDIO: 'audio' } as const;

/** Which stored files of a room belong in its gallery (and so may be fetched by anyone who was in it once it is over). */
export function inGallery(asset: { purpose: string; submissionId: string | null }) {
  return asset.purpose === 'CHAT' || asset.purpose === 'SOUND' || asset.purpose === 'AVATAR' || asset.submissionId !== null;
}

/** The day a room's files are removed by the clean-up: the retention period after it ended or was last used, whichever is first. */
export function keptUntil(session: { endedAt: Date | null; updatedAt: Date }, retentionDays: number) {
  const from = session.endedAt && session.endedAt < session.updatedAt ? session.endedAt : session.updatedAt;
  return new Date(from.getTime() + retentionDays * DAY);
}

/**
 * The gallery of a finished game: per round what players handed in (pictures, GIFs, videos, drawings, written
 * answers, the relay drawings per team), the players' own pictures, the teams' own sounds, the photos sent to the
 * room's chat, and the final scores and awards. Names are always shown: the game is over (owner, 20 Dec 2026).
 * Files the clean-up already removed are left out.
 */
export async function readGallery(client: PrismaClient, sessionId: string, retentionDays: number): Promise<Gallery> {
  return client.$transaction(async tx => {
    const session = await tx.gameSession.findUnique({ where: { id: sessionId }, include: { gameVersion: true } });
    roomAssert(session, 'NOT_FOUND'); roomAssert(session.status === 'FINISHED', 'INVALID_STATE');
    const definition = parseDefinition(session.gameVersion.definition);
    const [players, teams, runs, submissions, assets, totals] = await Promise.all([
      tx.sessionPlayer.findMany({ where: { sessionId }, select: { id: true, displayName: true, look: true }, orderBy: { joinedAt: 'asc' } }),
      tx.sessionTeam.findMany({ where: { sessionId }, select: { id: true, name: true, celebration: true } }),
      tx.stageRun.findMany({ where: { sessionId }, select: { id: true, number: true, nodeKey: true, stageKey: true, presentation: true, lineupId: true, openedAt: true }, orderBy: { number: 'asc' } }),
      tx.submission.findMany({ where: { sessionId, OR: [{ slotKey: 'answer' }, { slotKey: { startsWith: 'part-' } }] },
        select: { id: true, stageRunId: true, playerId: true, teamId: true, slotKey: true, value: true }, orderBy: { receivedAt: 'asc' } }),
      tx.asset.findMany({ where: { sessionId, removedAt: null }, select: { id: true, kind: true, purpose: true, contentType: true, playerId: true, submissionId: true }, orderBy: { createdAt: 'asc' } }),
      tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId, recipientPlayerId: { not: null }, ...visiblePoints }, _sum: { amountMilli: true }, orderBy: { recipientPlayerId: 'asc' } }),
    ]);
    const playerName = new Map(players.map(player => [player.id, player.displayName]));
    const teamName = new Map(teams.map(team => [team.id, team.name]));
    const fileOf = new Map(assets.map(asset => [asset.id, asset]));
    // A player's own item carries their id, so the page shows their face; a team's item has none.
    const maker = (entry: { playerId: string | null; teamId: string | null }) => !entry.teamId && entry.playerId && playerName.has(entry.playerId) ? { playerId: entry.playerId } : {};
    const file = (assetId: string) => { const asset = fileOf.get(assetId); return asset && asset.kind in FILE_KINDS ? asset : undefined; };

    // Relay drawings: each team's turns, in order, are one picture; a player's team comes from the round's lineup.
    const lineups = [...new Set(runs.flatMap(run => run.lineupId ? [run.lineupId] : []))];
    const members = lineups.length ? await tx.teamMember.findMany({ where: { lineupId: { in: lineups } }, select: { lineupId: true, playerId: true, teamId: true } }) : [];
    const rounds = runs.flatMap(run => {
      const items: GalleryItem[] = []; const relay = new Map<string, { turn: number; assetId: string }[]>();
      for (const submission of submissions.filter(entry => entry.stageRunId === run.id)) {
        const value = SubmissionValueSchema.safeParse(submission.value); if (!value.success) continue;
        const by = (submission.teamId ? teamName.get(submission.teamId) : undefined) ?? (submission.playerId ? playerName.get(submission.playerId) : undefined) ?? '';
        if (submission.slotKey !== 'answer') {
          if (value.data.kind !== 'drawing' || !file(value.data.assetId)) continue;
          const teamId = members.find(member => member.lineupId === run.lineupId && member.playerId === submission.playerId)?.teamId ?? submission.playerId ?? submission.id;
          relay.set(teamId, [...relay.get(teamId) ?? [], { turn: Number(submission.slotKey.slice(5)) || 0, assetId: value.data.assetId }]);
        } else if (value.data.kind === 'text') items.push({ id: submission.id, kind: 'text', by, text: value.data.text, ...maker(submission) });
        else if (value.data.kind === 'media' || value.data.kind === 'drawing') {
          const asset = file(value.data.assetId);
          if (asset) items.push({ id: submission.id, kind: FILE_KINDS[asset.kind], by, assetIds: [asset.id], contentType: asset.contentType, ...maker(submission), ...(value.data.caption ? { caption: value.data.caption } : {}),
            ...(value.data.kind === 'media' && value.data.durationMs && asset.kind === 'VIDEO' ? { durationMs: value.data.durationMs } : {}) });
        }
      }
      for (const [teamId, parts] of relay) items.push({ id: teamId, kind: 'drawing', by: teamName.get(teamId) ?? playerName.get(teamId) ?? '',
        assetIds: parts.sort((a, b) => a.turn - b.turn).map(part => part.assetId), contentType: 'application/json' });
      // Draw together: each scene of a team's drawing is one item, moving when it moves, with everyone who drew it.
      const table = readMinigameRun(run.presentation)?.together;
      for (const team of table?.teams ?? []) for (const { parts } of papersOf(table!, team.teamId)) {
        const kept = parts.map(part => ({ part, assets: part.assets.filter(id => file(id)) })); const drawn = kept.filter(entry => entry.assets.length); if (!drawn.length) continue;
        items.push({ id: drawn[0]!.assets[0]!, kind: 'drawing', by: teamName.get(team.teamId) ?? '', assetIds: drawn.map(entry => entry.assets[0]!).slice(0, 60), contentType: 'application/json', ...(team.idea ? { caption: team.idea } : {}),
          film: { parts: kept.map(({ part: { x, y, w, h }, assets }) => ({ x, y, w, h, assets })), by: [...new Set(drawn.map(entry => playerName.get(drawerNow(entry.part)) ?? ''))].filter(Boolean) } });
      }
      if (!items.length) return [];
      return [{ number: run.number, title: locateRunStage(definition, run)?.stage.prompt ?? '', items }];
    });

    // A player's picture only while it is theirs; a team's sound only while the team uses it (replaced ones are gone soon anyway).
    const pictures = players.flatMap(player => {
      const look = PlayerLookSchema.safeParse(player.look); const asset = look.success && look.data.picture ? file(look.data.picture.assetId) : undefined;
      return asset && asset.purpose === 'AVATAR' ? [{ id: asset.id, kind: FILE_KINDS[asset.kind], by: player.displayName, assetIds: [asset.id], contentType: asset.contentType, playerId: player.id }] : [];
    });
    const sounds = teams.flatMap(team => {
      const upload = TeamCelebrationSchema.safeParse(team.celebration).data?.upload; const asset = upload ? file(upload) : undefined;
      return asset && asset.purpose === 'SOUND' ? [{ id: asset.id, kind: 'audio' as const, by: team.name, assetIds: [asset.id], contentType: asset.contentType }] : [];
    });
    const chat = assets.filter(asset => asset.purpose === 'CHAT')
      .map(asset => ({ id: asset.id, kind: 'image' as const, by: playerName.get(asset.playerId) ?? '', assetIds: [asset.id], contentType: asset.contentType, ...maker({ playerId: asset.playerId, teamId: null }) }));

    // The final scores as the end screen shows them: ties share a place and never skip one.
    const points = new Map(totals.map(row => [row.recipientPlayerId!, row._sum.amountMilli ?? 0n]));
    const values = [...new Set(players.map(player => points.get(player.id) ?? 0n))].sort((a, b) => a === b ? 0 : a > b ? -1 : 1);
    const ranked = players.map(player => ({ name: player.displayName, amount: points.get(player.id) ?? 0n }))
      .sort((a, b) => a.amount === b.amount ? a.name.localeCompare(b.name) : a.amount > b.amount ? -1 : 1)
      .map(row => ({ name: row.name, place: values.indexOf(row.amount) + 1, amountMilli: row.amount.toString() }));
    const texts = definition.presentation?.texts as Record<string, string> | undefined;
    const slides = await sharedFinaleSlides(tx, session.id, session.revision, definition);
    const awards = slides.map(slide => ({
      title: (slide.title ?? texts?.[`stat.${slide.stat}`] ?? (TEXT_DEFAULTS as Record<string, string>)[`stat.${slide.stat}`] ?? slide.stat).slice(0, 120),
      names: slide.team ? [slide.team.name] : slide.playerIds.map(id => playerName.get(id) ?? '').filter(Boolean), value: slide.value,
    }));
    const kept = assets.length ? keptUntil(session, retentionDays) : null;
    return {
      sessionId: session.id, title: definition.title.slice(0, 160), startedAt: (runs[0]?.openedAt ?? session.createdAt).toISOString(), endedAt: session.endedAt?.toISOString() ?? null,
      keptUntil: kept?.toISOString() ?? null, rounds, pictures, sounds, chat, playerCount: players.length,
      // A player who never picked a look has the character every screen draws for them.
      faces: players.map(player => { const look = PlayerLookSchema.safeParse(player.look); return { playerId: player.id, look: look.success ? look.data : defaultLook(player.id) }; }),
      results: { players: ranked, teams: (await teamStandings(tx, session.id, points)).map(team => ({ name: team.name, amountMilli: team.amountMilli })), awards },
    };
  }, { timeout: 15_000 });
}
