import { z } from 'zod';
import { ROOM_SCENE_MIXES_MAX, SceneMusicSchema, type SceneMusic } from '@party/contracts';

/**
 * The host's mixes in a room (the mixer, step 6.5): per scene, kept with the room, so a later run of the same scene plays
 * them too. The saved game is not changed.
 */
export const SceneMixesSchema = z.record(z.string().max(81), SceneMusicSchema)
  .refine(mixes => Object.keys(mixes).length <= ROOM_SCENE_MIXES_MAX, 'Too many scene mixes');
export type SceneMixes = z.infer<typeof SceneMixesSchema>;

export const sceneMixKey = (run: { nodeKey: string; stageKey: string }) => `${run.nodeKey}/${run.stageKey}`;

/** The room's mix for this scene, if the host made one (read from the room's stored state). */
export function roomSceneMix(roomState: unknown, run: { nodeKey: string; stageKey: string } | null): SceneMusic | undefined {
  if (!run) return undefined;
  const mixes = z.object({ sceneMixes: SceneMixesSchema }).partial().safeParse(roomState);
  return mixes.success ? mixes.data.sceneMixes?.[sceneMixKey(run)] : undefined;
}

/** The library sounds and songs a scene's music plays (its moment sounds included). */
export function sceneMusicMedia(music: SceneMusic): string[] {
  return [...new Set([
    ...(music.mode === 'play' ? [music.track.id, ...(music.sequence ?? []).map(entry => entry.id)] : []),
    ...(music.sounds ?? []).flatMap(track => track.clips.map(clip => clip.id)),
    ...Object.values(music.cues ?? {}).flatMap(choice => typeof choice === 'object' && choice.kind === 'media' ? [choice.id] : []),
  ])];
}
