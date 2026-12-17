import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { fillPlaceholders } from '@party/contracts';
import type { GameDefinition, StageDefinition } from '../definition.js';
import { locateRunStage } from '../graph.js';
import { newRoundOf } from '../rounds.js';
import { laterCard } from './who-wrote.js';
import { requireGame } from '../errors.js';
import type { Transaction } from '../model.js';

/** Stored on the stage run where the wheel was spun. */
export const WheelSpinSchema = z.object({ wheel: z.string(), entryKey: z.string(), index: z.number().int().min(0), spunAt: z.string().datetime(), closed: z.boolean().optional() }).strict();

export type WheelSpin = z.infer<typeof WheelSpinSchema>;
export const readSpin = (presentation: unknown): WheelSpin | null => {
  const parsed = WheelSpinSchema.safeParse((presentation as { wheelSpin?: unknown } | null)?.wheelSpin);
  return parsed.success ? parsed.data : null;
};
const wheelOf = (definition: GameDefinition, key: string) => definition.wheels?.find(wheel => wheel.key === key) ?? null;
type Run = { id: string; number: number; nodeKey: string; stageKey: string; presentation: unknown };
const runsOf = (tx: Transaction, sessionId: string): Promise<Run[]> => tx.stageRun.findMany({ where: { sessionId }, select: { id: true, number: true, nodeKey: true, stageKey: true, presentation: true }, orderBy: { number: 'asc' } });

/**
 * Spins the wheel set on this scene. The server picks at random; with
 * "remove picked" on, entries picked earlier in this game are left out, and
 * the wheel starts over once every entry has had its turn. Spinning again on
 * the same scene replaces that scene's result (the replaced pick goes back on
 * the wheel).
 */
export async function spinWheel(tx: Transaction, sessionId: string, definition: GameDefinition, stage: Run, stageDefinition: StageDefinition, now: Date, random: (max: number) => number = randomInt): Promise<void> {
  const wheel = stageDefinition.spin ? wheelOf(definition, stageDefinition.spin.wheel) : null;
  requireGame(wheel, 'INVALID_STATE');
  const used = new Set(wheel.removePicked ? (await runsOf(tx, sessionId)).filter(run => run.id !== stage.id).map(run => readSpin(run.presentation)).filter(spin => spin?.wheel === wheel.key).map(spin => spin!.entryKey) : []);
  let candidates = wheel.entries.map((entry, index) => ({ entry, index })).filter(({ entry }) => !used.has(entry.key));
  if (!candidates.length) candidates = wheel.entries.map((entry, index) => ({ entry, index }));
  const picked = candidates[random(candidates.length)]!;
  const spin: WheelSpin = { wheel: wheel.key, entryKey: picked.entry.key, index: picked.index, spunAt: now.toISOString() };
  // A new spin brings a new note, also after the host cleared one here.
  const { wheelNoteCleared: _cleared, ...presentation } = (stage.presentation ?? {}) as Record<string, unknown>;
  await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...presentation, wheelSpin: spin } as object } });
}

/** The host closes the spin on this scene: the wheel leaves every screen (its result stays in the corner). A new spin opens it again. */
export async function closeWheel(tx: Transaction, stage: Run): Promise<void> {
  const spin = readSpin(stage.presentation); requireGame(spin, 'INVALID_STATE');
  if (spin.closed) return;
  await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), wheelSpin: { ...spin, closed: true } } } });
}

/** The host clears the last wheel result from every screen, from this scene on. */
export async function clearWheelNote(tx: Transaction, stage: Run): Promise<void> {
  await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), wheelNoteCleared: true } } });
}

/**
 * What screens show: whether the host can spin now, the spin of the current
 * scene (with all entries, to draw the wheel), and the last result, which
 * stays visible on later scenes until another spin, the host clears it, a scene clears it, or the note's
 * own end (`once`: after its scene; `round`: when the next round starts).
 */
export async function wheelView(tx: Transaction, sessionId: string, definition: GameDefinition, current: Run | null, host: boolean) {
  if (!definition.wheels?.length) return { canSpin: false, spin: null, current: null };
  const runs = await runsOf(tx, sessionId);
  let last: { title: string; label: string; note?: 'once' | 'round' | 'never'; runId: string } | null = null;
  for (const run of runs) {
    const entry = locateRunStage(definition, run); const spin = readSpin(run.presentation); const wheel = spin ? wheelOf(definition, spin.wheel) : null;
    if (entry?.stage.wheelClear) last = null;
    // A note kept *until the next round* goes when a round starts.
    if (last?.note === 'round' && entry && newRoundOf(entry.stage) && !laterCard(run.presentation)) last = null;
    const picked = wheel?.entries.find(candidate => candidate.key === spin?.entryKey);
    // Filled with the values of the scene it was spun on, so it reads the same on the scenes after it.
    const fill = (run.presentation as { fill?: Record<string, string> } | null)?.fill;
    const note = entry?.stage.spin?.wheel === spin?.wheel ? entry?.stage.spin?.note : undefined;
    if (wheel && picked) last = { title: wheel.title, label: fill ? fillPlaceholders(picked.label, fill).text : picked.label, ...(note ? { note } : {}), runId: run.id };
    // The host cleared it on this scene: gone from here on (a spin here afterwards brings a new one).
    if ((run.presentation as { wheelNoteCleared?: unknown } | null)?.wheelNoteCleared === true) last = null;
  }
  // A note shown *once* stays only on the scene it was spun on.
  if (last?.note === 'once' && last.runId !== current?.id) last = null;
  // `never`: the result is never kept as a note (the spin itself still shows it).
  if (last?.note === 'never') last = null;
  const stage = current ? locateRunStage(definition, current)?.stage : null;
  const here = stage?.spin ? wheelOf(definition, stage.spin.wheel) : null; const spin = current ? readSpin(current.presentation) : null;
  return {
    canSpin: Boolean(host && here),
    ready: here && !(spin && spin.wheel === here.key) ? { title: here.title, entries: here.entries.map(entry => entry.label), ...(here.colors ? { colors: here.colors } : {}) } : null,
    spin: here && spin && spin.wheel === here.key ? { title: here.title, entries: here.entries.map(entry => entry.label), index: spin.index, label: here.entries[spin.index]?.label ?? '', spunAt: spin.spunAt, seconds: here.spinSeconds, ...(here.colors ? { colors: here.colors } : {}), ...(spin.closed ? { closed: true } : {}), ...(stage?.spin?.note ? { note: stage.spin.note } : {}) } : null,
    current: last ? { title: last.title, label: last.label } : null,
  };
}
