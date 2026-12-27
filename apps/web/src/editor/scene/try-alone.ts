import type { Stage } from '../model.js';

/**
 * A minigame is tried alone, in the practice preview. Any other scene opens on the test bench: the whole game, started at
 * this question. Where in the world? needs its places, maps and street views from the server, so it goes to the bench too.
 */
export const practiceOnly = (stage: Stage | undefined) => stage?.kind === 'minigame' && typeof stage['game'] === 'string' && stage['game'] !== 'where-in-the-world' && !Array.isArray(stage['draw']);
