import { defineTexts } from '../i18n/texts.js';

// Question stages on the redesign's boards (canvas page 17: time's up, upload). English only for now (OPEN_POINTS.md, language pass).
const EN = {
  getReady: 'Get ready', upNext: 'Up next', questionRound: 'Question', startsIn: 'Starts in {seconds}',
  readyDraw: 'Turn your phone upright. You’ll draw with your finger.', readyAnswer: 'Answers open when the count reaches zero.',
  readyUpload: 'Have a picture ready to send.', readyScreen: 'Grab your phone · {ready} of {total} ready',
  lateNotSent: 'Time’s up. Answer not sent',
  camera: 'Camera', photos: 'Photos', replace: 'Replace', picture: 'Picture', gif: 'GIF', video: 'Video', sizeMb: '{kind} · {size} MB',
  limitImage: 'Pictures up to 8 MB', limitGif: 'GIFs 12 MB', limitVideo: 'videos 40 MB',
  // Guess the number (boards QPhone_number, QTv_number).
  numberRound: 'Guess the number', yourGuess: 'Your guess', lockIn: 'Lock in {value}', closestHint: 'Closest guess gets the most points.',
  typeTip: 'You can also type: tap the number.', typeGuess: 'Type your guess', guessSlider: 'Your guess', nudge: '{amount}',
  screenNumberHint: 'Slide to your guess on your phone. Closest wins.', rightNumber: 'The right number', closestWas: 'Closest: {names}', yourGuessWas: 'You guessed {value}',
  offBy: '{amount} off', spotOn: 'Spot on!', noGuesses: 'Nobody guessed.',
  // Writing (board QPhone_text): inside the card, under it, and under the question when a vote follows.
  withoutNames: 'Answers are shown without names', changeTip: 'Tip: you can change it until you save it or time is up. What you typed is sent when time is up.',
  voteAfter: 'Everyone votes on the answers afterwards.',
} as const;
export const QUESTION_TEXTS = defineTexts('question', EN, { nl: EN, de: EN, ro: EN });
