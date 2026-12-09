import { defineTexts } from '../i18n/texts.js';

// Question stages on the redesign's boards (canvas page 17: time's up, upload). English only for now (OPEN_POINTS.md, language pass).
const EN = {
  lateNotSent: 'Time’s up. Answer not sent',
  camera: 'Camera', photos: 'Photos', replace: 'Replace', picture: 'Picture', gif: 'GIF', video: 'Video', sizeMb: '{kind} · {size} MB',
  limitImage: 'Pictures up to 8 MB', limitGif: 'GIFs 12 MB', limitVideo: 'videos 40 MB',
} as const;
export const QUESTION_TEXTS = defineTexts('question', EN, { nl: EN, de: EN, ro: EN });
