import type { MusicMix, RoundGraphic } from '@party/contracts';
import { translate } from '../i18n/texts.js';

/**
 * What a round graphic's entrance plays, so the game's playlist makes room for it (owner, 16 Dec 2026). A hidden
 * setting per graphic, kept here with the graphics: `song` for an entrance that plays real music (the playlist fades
 * out for as long as the Round scene lasts), `effects` for sound effects (the playlist dips under them for `seconds`).
 * A graphic not listed plays effects for the standard length. A new graphic with a song is added here.
 */
export type EntranceAudio = { kind: 'song' | 'effects'; seconds: number };
const EFFECTS_SECONDS = 4.5;
const ENTRANCE_AUDIO: Partial<Record<RoundGraphic | 'beams', EntranceAudio>> = {
  // Shrek climbs out of the swamp to All Star, which keeps playing under the round.
  swamp: { kind: 'song', seconds: 200 },
  snowglobe: { kind: 'song', seconds: 200 },
  // These cues finish with the entrance. Restore the playlist after their tails.
  premiere: { kind: 'effects', seconds: 5.35 },
  panels: { kind: 'effects', seconds: 4.75 },
  horizon: { kind: 'effects', seconds: 5.45 },
  orbit: { kind: 'effects', seconds: 5.28 },
  elf: { kind: 'effects', seconds: 4.5 },
  romania: { kind: 'effects', seconds: 4.8 },
};
/** The playlist's level under an entrance: silent under a song, a quarter under sound effects. */
export const ENTRANCE_LEVEL = { song: 0, effects: .25 } as const;
/** How long the playlist takes to dip, and to come back once the effects are over. */
const DIP_SECONDS = .4; const BACK_SECONDS = 1.2;

export const entranceAudio = (graphic: RoundGraphic | 'beams'): EntranceAudio => ENTRANCE_AUDIO[graphic] ?? { kind: 'effects', seconds: EFFECTS_SECONDS };

/**
 * The standard mix of a Round scene shown in a round graphic while the game's playlist keeps playing: the playlist at
 * full volume with volume points that dip it under the entrance. They show in the mixer, where they can be changed like
 * any other points; a mix of the scene's own replaces them.
 */
export function entranceMix(graphic: RoundGraphic | 'beams'): MusicMix {
  const { kind, seconds } = entranceAudio(graphic); const level = ENTRANCE_LEVEL[kind];
  const points = kind === 'song' ? [{ time: 0, gain: 1 }, { time: DIP_SECONDS, gain: level }]
    : [{ time: 0, gain: 1 }, { time: DIP_SECONDS, gain: level }, { time: seconds, gain: level }, { time: seconds + BACK_SECONDS, gain: 1 }];
  return { background: 100, scene: 100, backgroundEnvelope: points };
}

/** The round graphic whose entrance a scene plays, or null (an own design, or not a Round scene). */
export function entranceGraphic(stage: { roundIntro?: { style?: 'own' | undefined; graphic?: RoundGraphic | undefined } | null | undefined } | null | undefined): RoundGraphic | 'beams' | null {
  const intro = stage?.roundIntro; if (!intro || intro.style) return null;
  return intro.graphic ?? 'beams';
}

/** What the mixer shows of a scene's entrance: the graphic's name, a song or sound effects, its length and its mix. */
export function mixerEntrance(stage: Parameters<typeof entranceGraphic>[0]) {
  const graphic = entranceGraphic(stage); if (!graphic) return undefined;
  return { name: translate('scene-panel', `roundGraphic_${graphic}`), ...entranceAudio(graphic), mix: entranceMix(graphic) };
}
