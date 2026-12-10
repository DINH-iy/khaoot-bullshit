import { defineTexts } from '../i18n/texts.js';

/** About this round (board Rm_about). New texts: English only for now (the redesign's rule). */
const en = {
  about: 'About this round', roundOf: 'Round {index} of {count}', time: 'Time', noLimit: 'No time limit', playing: 'Playing',
  players: '{count} players', playerOne: '1 player', alone: 'alone', inTeams: 'in teams', connection: 'Connection',
  good: 'Good', slow: 'Slow', offline: 'Reconnecting…', measuring: 'Measuring…',
  question: 'Question', writing: 'Writing', drawing: 'Drawing', picture: 'Picture', ordering: 'Ordering', number: 'Guess the number', vote: 'Vote', route: 'Party choice', duel: 'Duel', challenge: 'Challenge',
  questionHint: 'Pick your answer before the time runs out.', writingHint: 'Write your answer and send it before the time runs out.',
  drawingHint: 'Draw your answer and send it before the time runs out.', pictureHint: 'Send a picture, GIF or short video from your phone.',
  orderingHint: 'Put the answers in the right order, then save.', numberHint: 'Slide to your guess and lock it in. The closest guess gets the most points.', voteHint: 'Pick your favourite answer.', routeHint: 'Vote for where the game goes next.',
  duelHint: 'Bet on who wins the duel.', challengeHint: 'Do the challenge. The host gives the points.',
};
export const ROUND_ABOUT_TEXTS = defineTexts('round-about', en, { nl: en, de: en, ro: en });
