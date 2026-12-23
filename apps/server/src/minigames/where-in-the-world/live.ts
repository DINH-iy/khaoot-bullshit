import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GEO_LIVE_ASKS, type GeoAsk, type GeoPoint, type GeoSettings } from '@party/contracts';
import type { PrismaClient } from '../../generated/prisma/client.js';
import type { Transaction } from '../../game/model.js';
import { lockRoom } from '../../rooms/gateway.js';
import { readGeoLive, readGeoPlace, type GeoLive } from './places.js';

/**
 * Where & how many with live data (page 44, “Live feeds”): the weather now and the local time (Open-Meteo, free, no
 * key) or the free share bikes (the city's bike share feed, the open GBFS standard). Fetched by the server once, when
 * the place starts, and kept with that run, so every phone and the reveal use the same number and nothing is asked
 * again. Only the feeds in apps/server/data/place-packs/bike-feeds.json are ever asked (made by scripts/geo/build-counts.ts
 * from MobilityData's public list), never an address from a game. When a feed does not answer in time, the place
 * plays without its number (the phones say so) and the map points stand.
 */
const DATA = fileURLToPath(new URL('../../../data/place-packs/', import.meta.url));
const AGENT = 'PartyGameServer/1.0 (self-hosted party game; map rounds)';
const TIMEOUT_MS = 4000;
const MAX_BYTES = 2_000_000;
let feeds: Record<string, { url: string; name: string }> | null = null;
const bikeFeeds = () => feeds ??= existsSync(`${DATA}bike-feeds.json`) ? JSON.parse(readFileSync(`${DATA}bike-feeds.json`, 'utf8')) as Record<string, { url: string; name: string }> : {};
/** Whether a place has a bike share feed (the editor offers Free share bikes only then). */
export const hasBikeFeed = (packId: string) => Boolean(bikeFeeds()[packId]);

async function getJson(url: string): Promise<unknown> {
  const address = new URL(url); if (address.protocol !== 'https:' || address.port) throw new Error('not https');
  const response = await fetch(address, { headers: { 'user-agent': AGENT, accept: 'application/json' }, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`status ${response.status}`);
  const text = await response.text(); if (text.length > MAX_BYTES) throw new Error('too big');
  return JSON.parse(text);
}

/** A live value for a place now, or null when the source did not answer. */
export async function fetchLive(ask: GeoAsk, at: GeoPoint, packId: string | undefined, now = new Date()): Promise<GeoLive | null> {
  try {
    if (ask === 'temperature' || ask === 'time') {
      const body = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${at.lat.toFixed(4)}&longitude=${at.lon.toFixed(4)}&current=temperature_2m&timezone=auto`) as
        { current?: { temperature_2m?: number }; utc_offset_seconds?: number };
      if (ask === 'temperature') { const value = body.current?.temperature_2m; return typeof value === 'number' ? { value: Math.round(value * 10) / 10, source: 'Open-Meteo' } : null; }
      if (typeof body.utc_offset_seconds !== 'number') return null;
      const minutes = Math.floor((now.getUTCHours() * 60 + now.getUTCMinutes() + body.utc_offset_seconds / 60) % 1440 + 1440) % 1440;
      return { value: minutes, source: 'Open-Meteo' };
    }
    if (ask === 'bikes') {
      const feed = packId ? bikeFeeds()[packId] : undefined; if (!feed) return null;
      // GBFS: the discovery file names the station status feed (version 2: per language; version 3: one list).
      const discovery = await getJson(feed.url) as { data?: Record<string, { feeds?: { name: string; url: string }[] }> & { feeds?: { name: string; url: string }[] } };
      const lists = [discovery.data?.feeds, ...Object.values(discovery.data ?? {}).map(value => (value as { feeds?: { name: string; url: string }[] })?.feeds)].filter(Boolean) as { name: string; url: string }[][];
      const status = lists.flat().find(entry => entry.name === 'station_status')?.url; if (!status) return null;
      const body = await getJson(status) as { data?: { stations?: { num_bikes_available?: number; num_vehicles_available?: number }[] } };
      const stations = body.data?.stations; if (!Array.isArray(stations)) return null;
      const bikes = stations.reduce((sum, station) => sum + Math.max(0, Number(station.num_bikes_available ?? station.num_vehicles_available ?? 0) || 0), 0);
      return { value: bikes, source: `GBFS · ${feed.name}`.slice(0, 120) };
    }
  } catch { return null; }
  return null;
}

/** What a running place needs fetched: its live question, its spot and its pack place; null when nothing is asked. */
export function liveNeed(settings: GeoSettings, presentation: unknown): { ask: GeoAsk; at: GeoPoint; packId: string | undefined } | null {
  const ask = settings.count?.ask;
  if (!ask || !GEO_LIVE_ASKS.includes(ask) || readGeoLive(presentation)) return null;
  const place = readGeoPlace(presentation);
  const packId = place?.drawn?.packId ?? settings.places?.[place?.plan?.order?.[place.index] ?? place?.index ?? 0]?.packId;
  return { ask, at: settings.answer.at, packId };
}

/** Fetches a run's live value and keeps it with the run (once: a value already kept stays). */
export async function freezeLive(client: PrismaClient, sessionId: string, stageRunId: string, need: NonNullable<ReturnType<typeof liveNeed>>): Promise<void> {
  const live = await fetchLive(need.ask, need.at, need.packId); if (!live) return;
  await client.$transaction(async tx => {
    await lockRoom(tx as unknown as Transaction, sessionId);
    const run = await tx.stageRun.findUnique({ where: { id: stageRunId }, select: { presentation: true, revealedAt: true } });
    if (!run || run.revealedAt || readGeoLive(run.presentation)) return;
    await tx.stageRun.update({ where: { id: stageRunId }, data: { presentation: { ...(run.presentation as object ?? {}), geoLive: live } } });
  });
}
