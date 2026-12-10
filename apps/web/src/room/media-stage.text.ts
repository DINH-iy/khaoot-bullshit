import { defineTexts } from '../i18n/texts.js';

// Media stages on the redesign's boards (canvas page 19: clip controls, clip problems, eyes on the screen).
// English only for now (OPEN_POINTS.md, language pass).
const EN = {
  onScreenNow: 'On the screen now', replay: 'Replay', pause: 'Pause', play: 'Play', forward: '+10 s', forwardLabel: 'Skip 10 seconds',
  skip: 'Skip the clip, show the question', skipShort: 'Skip to the question', retry: 'Try again', loading: 'Loading…',
  failed: 'The video can’t play', failedSong: 'The song can’t play', failedWhy: 'The shared screen could not load it.',
  failedHint: 'Players see “One moment” on the screen. Skipping keeps the question and its points.', skipped: 'The clip was skipped. The question stays.',
  ended: 'The clip has ended', youtube: 'YouTube', plays: 'plays {from} to {to}', video: 'Video', song: 'Song',
  pausedByHost: 'Paused by the host', oneMoment: 'Loading the clip…', oneMomentFailed: 'One moment…',
  playingOnScreen: 'Playing on the screen', eyesTitle: 'Eyes on the screen',
  eyesAnswers: 'Answers open when the clip ends.', listenTitle: 'Listen closely',
  zoomRound: 'Zoom-out picture', zoomText: 'The picture zooms out. Answer early for more points.', zoomTextPlain: 'The picture zooms out. Answer when you know it.',
  zoomChip: 'Zooms out over {seconds} s', zoomProgress: 'How far the picture has zoomed out',
  answerWhilePlays: 'Answer on your phone while it plays.', answerOnPhone: 'Answer on your phone', fixingClip: 'The host is fixing the clip. Your points are safe.',
  videoRound: 'Video round', soundRound: 'Sound round', musicRound: 'Music round', pictureRound: 'Picture round',
} as const;
export const MEDIA_STAGE_TEXTS = defineTexts('media-stage', EN, { nl: EN, de: EN, ro: EN });
