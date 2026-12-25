/** Whether this device asks for less motion: then every animation is Soft, and nothing walks. */
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
