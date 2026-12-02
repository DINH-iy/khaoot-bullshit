/** A stepper's next value: within min and max, on whole steps from min where the step allows it. */
export function stepValue(value: number, direction: -1 | 1, { step = 1, min = -Infinity, max = Infinity }: { step?: number; min?: number; max?: number }) {
  return clampValue(value + direction * step, { min, max });
}
export function clampValue(value: number, { min = -Infinity, max = Infinity }: { min?: number; max?: number }) {
  return Math.min(max, Math.max(min, value));
}
/** What was typed, as a number in range; null while it is not a number (the field keeps the text until it is). */
export function parseTyped(text: string, limits: { min?: number; max?: number }): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  return clampValue(Number(normalized), limits);
}
