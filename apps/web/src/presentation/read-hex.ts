import { useLayoutEffect, useState, type RefObject } from 'react';

/** One of the style's own colours as a map can draw it: six digits, whatever way the style writes it. */
export const readHex = (element: HTMLElement, name: string, or: string) => { const value = getComputedStyle(element).getPropertyValue(name).trim(); return /^#[0-9a-f]{6}/i.test(value) ? value.slice(0, 7) : /^#[0-9a-f]{3}$/i.test(value) ? `#${[...value.slice(1)].map(part => part + part).join('')}` : or; };

/** The style's accent, text and background around an element; read again on every render, for they change with the look. */
export function useStyleColours(element: RefObject<HTMLElement | null>) {
  const [colours, setColours] = useState({ accent: '#ff7a55', text: '#f4f4f6', back: '#0e0e13' });
  useLayoutEffect(() => { if (!element.current) return; const next = { accent: readHex(element.current, '--r-accent', '#ff7a55'), text: readHex(element.current, '--r-text', '#f4f4f6'), back: readHex(element.current, '--r-bg1', '#0e0e13') };
    setColours(old => old.accent === next.accent && old.text === next.text && old.back === next.back ? old : next); });
  return colours;
}
