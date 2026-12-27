import { useEffect, useRef, useState } from 'react';
import type { MinigameSettings, RoomSnapshot } from '@party/contracts';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
/** When the number is asked, on the server's clock: halfway through the time. Null in a round without a clock. */
export function numberMoment(stage: Pick<Stage, 'deadlineAt'> & { minigame?: { startsAt?: string | null | undefined } | null | undefined }): number | null {
  const from = stage.minigame?.startsAt ? Date.parse(stage.minigame.startsAt) : NaN; const until = stage.deadlineAt ? Date.parse(stage.deadlineAt) : NaN;
  return Number.isFinite(from) && Number.isFinite(until) ? from + (until - from) / 2 : null;
}
/**
 * Where and how many asks two things: first where, then how many. The shared screen and every phone go to the number at the
 * same moment, which they all work out from the round's clock. Without a clock there is no such moment: a phone goes on when
 * its player does, and the shared screen when the first answer is in. Once asked, the number stays asked (the host may add time).
 */
export function useNumberStep(stage: Stage, offset: number): boolean {
  const count = Boolean((stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>> | undefined)?.count && stage.minigame?.geoCount && !stage.minigame.geoCount.missing);
  const moment = count ? numberMoment(stage) : null; const paused = stage.pausedRemainingMs != null; const asked = useRef<string | null>(null); const [, tick] = useState(0);
  const now = Date.now() + offset;
  if (count && (stage.status !== 'ACTIVE' ? stage.submittedCount > 0 || asked.current === stage.id : moment === null ? !paused && !stage.deadlineAt && stage.submittedCount > 0 : !paused && now >= moment)) asked.current = stage.id;
  useEffect(() => { if (moment === null || paused) return; const wait = moment - (Date.now() + offset); if (wait <= 0) return; const timer = setTimeout(() => tick(n => n + 1), Math.min(wait + 20, 2 ** 31 - 1)); return () => clearTimeout(timer); }, [moment, paused, offset]);
  return count && asked.current === stage.id;
}
