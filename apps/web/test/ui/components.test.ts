import { describe, expect, it } from 'vitest';
import { faceColour, initial, stackFaces } from '../../src/ui/faces.js';
import { parseTyped, stepValue } from '../../src/ui/stepper.js';
import { toastLifetime } from '../../src/ui/toast.js';

describe('avatar stack', () => {
  it('shows the first five faces and counts everyone else as +N, with no upper limit', () => {
    const nine = ['Mila', 'Joris', 'Sam', 'Noor', 'Eva', 'Tom', 'Daan', 'Lotte', 'Bram'];
    expect(stackFaces(nine)).toEqual({ shown: nine.slice(0, 5), more: 4 });
    // A room of 124 passes only the faces it shows.
    expect(stackFaces(nine.slice(0, 5), 5, 124)).toEqual({ shown: nine.slice(0, 5), more: 119 });
    expect(stackFaces(['Mila', 'Sam'])).toEqual({ shown: ['Mila', 'Sam'], more: 0 });
    expect(stackFaces([], 5, 0)).toEqual({ shown: [], more: 0 });
  });
  it('gives a name the same colour every time and takes a whole first letter', () => {
    expect(faceColour('Noor')).toBe(faceColour('Noor'));
    expect(initial(' émile')).toBe('É');
    expect(initial('🦊 Fox')).toBe('🦊');
    expect(initial('')).toBe('?');
  });
});

describe('stepper', () => {
  it('steps within min and max', () => {
    expect(stepValue(30, 1, { step: 5, max: 300 })).toBe(35);
    expect(stepValue(5, -1, { step: 5, min: 5 })).toBe(5);
    expect(stepValue(298, 1, { step: 5, max: 300 })).toBe(300);
  });
  it('reads what is typed (a comma works as a decimal point) and keeps it in range; other text is no number yet', () => {
    expect(parseTyped(' 45 ', { min: 5, max: 300 })).toBe(45);
    expect(parseTyped('1,5', {})).toBe(1.5);
    expect(parseTyped('900', { max: 300 })).toBe(300);
    expect(parseTyped('-3', { min: 0 })).toBe(0);
    expect(parseTyped('', {})).toBeNull();
    expect(parseTyped('12s', {})).toBeNull();
  });
});

describe('toasts', () => {
  it('stay 4 s, 6 s with Undo, and until handled for errors, busy work and warnings with an action', () => {
    expect(toastLifetime('ok')).toBe(4000);
    expect(toastLifetime('info', { undo: true })).toBe(6000);
    expect(toastLifetime('error')).toBeNull();
    expect(toastLifetime('busy')).toBeNull();
    expect(toastLifetime('warn', { action: true })).toBeNull();
    expect(toastLifetime('warn')).toBe(4000);
  });
});
