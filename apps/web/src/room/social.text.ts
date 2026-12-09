import { defineTexts } from '../i18n/texts.js';

// Social stages on the redesign's boards (canvas page 18: vote, party choice, teams, duel, challenge, how it works).
// English only for now (OPEN_POINTS.md, language pass).
const EN = {
  voteRound: 'Vote', routeRound: 'Party choice', teamsRound: 'Pick teams', duelRound: 'Duel', challengeRound: 'Challenge · host judges',
  voteHint: 'Votes are secret. You can’t vote for your own.', rankHint: 'Tap in order: 1st, 2nd, 3rd. Tap again to remove.',
  yours: 'Yours', pickFirst: 'Pick your favourite first', pickUpTo: 'Pick up to {count} first', tapFirst: 'Tap your favourite first',
  saveVote: 'Save vote', saveVotes: 'Save my {count} votes', saveVoteOne: 'Save my 1 vote', saveTop: 'Save my top {count}',
  screenVoteHint: 'Vote on your phone. Names come at the reveal.', voted: '{count} of {total} voted',
} as const;
export const SOCIAL_TEXTS = defineTexts('social', EN, { nl: EN, de: EN, ro: EN });
