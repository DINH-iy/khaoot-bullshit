import { defineTexts } from '../../i18n/texts.js';

// The Simple editor (canvas page 34): plain words, no routes. English only for now (OPEN_POINTS.md §15).
const EN = {
  gameName: 'Name of your game', savedItself: 'Saved by itself', saving: 'Saving…', notSaved: 'Not saved yet, trying again', backToGames: 'Back to your games',
  tryIt: 'Try it', startRoom: 'Start a room', startRoomWhy: 'Fix {count} first: the parts with a mark in the list', oneThing: '1 thing', things: '{count} things',
  yourGame: 'Your game', partsOne: '1 part', partsMany: '{count} parts', parts: 'The parts of your game, in the order they play', addPart: 'Add a part', needsFix: 'Something is missing here',
  tvShows: 'This is what the TV shows. Click any text to change it.', tvShowsLocked: 'This is what the TV shows.',
  whatNext: 'What comes next?', startsFilled: 'Every part starts filled in with an example, so you only change the words.', close: 'Close',
  tQuestion: 'Question', dQuestion: 'Pick the right answer', tOpen: 'Open question', dOpen: 'Everyone types an answer', tOrder: 'Put in order', dOrder: 'Drag into the right order',
  tDrawing: 'Drawing', dDrawing: 'Everyone draws on their phone', tPhoto: 'Photo round', dPhoto: 'Send a photo', tVote: 'Vote', dVote: 'Pick the best answer of the part before',
  tMinigame: 'Minigame', dMinigame: 'One of the {count} quick games', tMessage: 'Message', dMessage: 'A title or a short text', tScores: 'Scores', dScores: 'Show who is winning',
  kQuestion: 'Question', kOpen: 'Open question', kOrder: 'Put in order', kDrawing: 'Drawing', kPhoto: 'Photo round', kVote: 'Vote', kMinigame: 'Minigame', kMessage: 'Message', kTitle: 'Title screen', kScores: 'Scores', kChallenge: 'Challenge', kOther: 'Made in the full editor',
  partN: '{kind} {number}', question: 'Question', instruction: 'What players should do', title: 'Title', text: 'Text', heading: 'Heading',
  answers: 'Answers', tapRight: 'tap the tick on the right one', answerN: 'Answer {number}', rightAnswer: '{answer} is the right answer', makeRight: 'Make {answer} the right answer', removeAnswer: 'Remove answer {number}', addAnswer: 'Add an answer', newAnswer: 'New answer',
  items: 'In the right order', itemN: 'Item {number}', itemUp: 'Move item {number} up', removeItem: 'Remove item {number}', addItem: 'Add an item', newItem: 'New item', shuffled: 'Players see them shuffled.',
  time: 'Time to answer', seconds: '{count} s', noLimit: 'No limit',
  more: 'More options', moreSub: 'Points, picture, music, notes', points: 'Points', less: 'Less', normal: 'Normal', double: 'Double', picture: 'Picture', music: 'Music', notes: 'Notes for the host', notesHint: 'Only the host sees these.',
  fullOnly: 'This part was made in the full editor, so you can see it here but not change it.', askFull: 'Need routes, layouts or scoring rules? Ask the owner to switch you to the full editor.',
  partActions: 'More for this part', moveUp: 'Move up', moveDown: 'Move down', remove: 'Remove this part', removeAsk: 'Remove “{title}”?', removeText: 'The part and everything in it are gone. You can undo this with Ctrl/⌘ Z.', removeConfirm: 'Remove',
  exQuiz: 'What is the capital of France?', exA1: 'Paris', exA2: 'London', exA3: 'Rome', exA4: 'Madrid', exOpen: 'Give the worst excuse for being late.', exDrawing: 'Draw your dream holiday.', exPhoto: 'Show us your pet (or your plant).',
  exVote: 'Which one is the best?', exMessageTitle: 'Next round!', exMessage: 'Grab a drink. We go on in a moment.', exScores: 'Who is winning?', exOrder: 'From small to big', exO1: 'Mouse', exO2: 'Dog', exO3: 'Elephant',
  hasRoutes: 'This game has routes or loose scenes, made in the full editor. You can change the words of its parts here, not add, move or remove parts.',
  aPicture: 'A picture', aVideo: 'A video', aSong: 'A song', addPicture: 'Add a picture', change: 'Change', removePicture: 'Remove the picture',
  musicKeep: 'The game’s playlist', musicQuiet: 'Playlist, softer', musicStop: 'Silence', musicOwn: 'Its own song', musicPick: 'A song of its own…',
  allParts: 'All parts', partOf: '{kind} {number} of {count}',
  undo: 'Undo', empty: 'Your game has no parts yet. Add the first one.',
  tNumber: 'Guess the number', dNumber: 'Closest wins', kNumber: 'Guess the number', exNumber: 'How tall is the Eiffel Tower?', exUnit: 'm',
} as const;
export const SIMPLE_TEXTS = defineTexts('editor-simple', EN, { nl: EN, de: EN, ro: EN });
export type SimpleKey = keyof typeof EN;
