import { useState } from 'react';

// A result moves once: on a screen that saw the round being played. One that opens later (a reload, a late screen) shows
// the end at once (page 60).
let playing: string | null = null;
/** The room says which round is being played; the same round's result may then move. */
export const notePlaying = (stageId: string) => { playing = stageId; };
/** Whether this result was just revealed on this screen; stays the same while the result is on. */
export function useFresh(stageId: string): boolean { return useState(() => playing === stageId)[0]; }
