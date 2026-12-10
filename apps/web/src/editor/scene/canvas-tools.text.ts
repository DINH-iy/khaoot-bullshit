import { defineTexts } from '../../i18n/texts.js';

// The scene canvas's own tools (board SceneCanvas): the toolbar over a selected item, its right-click menu and the resets.
const EN = {
  toolbar: '{item} tools',
  resetPosition: 'Reset position', resetPositionHint: 'Back to its own place, size and turn; text and formatting stay',
  resetLayout: 'Reset layout', resetLayoutHint: 'Every item of this scene back to its own place',
  positionReset: '{item} is back in its place', layoutReset: 'The layout of this scene is reset',
  nothingToReset: 'Nothing on this scene was moved', canvasMenu: 'Canvas',
  smaller: 'Smaller', larger: 'Larger', size: 'Size',
  alignLeft: 'Align left', alignCenter: 'Align centre', alignRight: 'Align right',
  makeCorrect: 'Make correct', isCorrect: 'Correct answer', removeAnswer: 'Remove answer',
  bringForward: 'Bring forward', sendBackward: 'Send backward', removePicture: 'Remove picture',
  timer: 'Timer', question: 'Question', title: 'Title', answer: 'Answer {number}', picture: 'Picture {number}', textBox: 'Text box {number}', media: 'Picture',
  hints: 'Drag the edge to move · Corners resize · Top knob rotates · Shift snaps 15° · Alt drags freely · Arrow keys nudge · Shift ×10 · Esc deselects',
} as const;
// English for now: the other languages are written later (redesign: new texts in English only).
export const CANVAS_TOOLS_TEXTS = defineTexts('scene-canvas-tools', EN, { nl: EN, de: EN, ro: EN });
