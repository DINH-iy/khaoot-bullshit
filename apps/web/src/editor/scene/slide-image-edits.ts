import { SlideImagesSchema, type SlideImage } from '@party/contracts';
import type { Stage } from '../model.js';

/** Where a new picture lands on the slide (each next one a little lower left), and where Reset position puts it back. */
export const defaultSlideImagePlace = (index: number) => {
  const offset = index % 4 * 7;
  return { x: 65 - offset, y: 48 + offset, width: 25, rotation: 0 };
};

export const sceneSlideImages = (stage: Stage) => SlideImagesSchema.safeParse(stage['slideImages']).data ?? [];

export function setSlideImages(stage: Stage, images: SlideImage[]): Stage {
  const next = { ...stage };
  if (images.length) next['slideImages'] = images;
  else delete next['slideImages'];
  return next;
}

export function updateSlideImage(stage: Stage, key: string, patch: Partial<SlideImage>) {
  return setSlideImages(stage, sceneSlideImages(stage).map(image => image.key === key ? { ...image, ...patch } : image));
}
