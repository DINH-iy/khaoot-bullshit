import { z } from 'zod';

/** Where the host looks in a street (page 45, board 02: Only the host looks around), sent to the shared screens. */
export const StreetLookSchema = z.object({ stageRunId: z.string().uuid(), imageId: z.string().regex(/^(\d{1,24}|g[0-3])$/), x: z.number(), y: z.number(), bearing: z.number(), zoom: z.number() }).strict();
export type StreetLook = z.infer<typeof StreetLookSchema>;

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
/** The compass strip (boards 01–03): the way you face in the middle, two either side (“W NW N NE E”). */
export function compassStrip(bearing: number): string[] {
  const middle = Math.round((((bearing % 360) + 360) % 360) / 45) % 8;
  return [-2, -1, 0, 1, 2].map(step => POINTS[(middle + step + 8) % 8]!);
}
