import { defineTexts } from '../i18n/texts.js';

// Social stages on the redesign's boards (canvas page 18: vote, party choice, teams, duel, challenge, how it works).
// English only for now (OPEN_POINTS.md, language pass).
const EN = {
  voteRound: 'Vote', minigameRound: 'Minigame', routeRound: 'Party choice', teamsRound: 'Pick teams', duelRound: 'Duel', challengeRound: 'Challenge · host judges',
  voteHint: 'Votes are secret. You can’t vote for your own.', rankHint: 'Tap in order: 1st, 2nd, 3rd. Tap again to remove.',
  yours: 'Yours', pickFirst: 'Pick your favourite first', pickUpTo: 'Pick up to {count} first', tapFirst: 'Tap your favourite first',
  saveVote: 'Save vote', saveVotes: 'Save my {count} votes', saveVoteOne: 'Save my 1 vote', saveTop: 'Save my top {count}',
  screenVoteHint: 'Vote on your phone. Names come at the reveal.', voted: '{count} of {total} voted',
  joinTeam: 'Join a team', teamsTitle: 'Your teams', playersN: '{count} players', playerOne: '1 player', inTeam: '{count} of {total} in a team',
  youreInTeam: 'You’re in this team', teamsNote: 'The host checks the teams and starts the round. You can still switch until then.', teamsSet: 'The teams are set. The round starts soon.', captainsLine: 'Captains: {names}', teamsLabel: 'Teams',
  betsPlaced: '{count} bets placed', betPlacedOne: '1 bet placed', betPlaced: 'Bet placed!', whoWins: 'Who wins? Bet on one', getReady: 'Get ready!',
  pickWinner: 'Pick who wins first', yourBet: 'Your bet', youDuel: 'You’re in the duel against {name}!', duelFirst: 'First duel', bets: 'Bets',
  noTimer: 'No timer', doItInRoom: 'Do it in the room!', challengeText: 'Nothing to tap on your phone. The host watches and gives up to {points} points to whoever does it best.',
  challengeTextPlain: 'Nothing to tap on your phone. The host watches and gives the points.', upToPoints: 'Up to {points} points', hostJudges: 'The host judges',
  beforeStart: 'Before it starts', toWin: 'To win', timeLabel: 'Time', seconds: '{count} seconds', readyTitle: 'Ready!', waitHost: 'Waiting for the host to start',
  youAnswerFor: 'You answer for {team}', answersFor: '{name} answers for {team}', talkOver: 'Talk it over with your team', helpOut: 'Help out loud · only {name} taps',
  pickedThis: '{name} picked this', choosing: '{name} is choosing…', choosingSub: 'Talk it over. Only the captain’s tap counts.', captainAnswered: '{name} answered {answer} for {team}', captainAnsweredPlain: '{name} answered for {team}',
  teamsAnswered: '{count} of {total} teams answered', canStillChange: 'can still change it', captainsOnly: 'Team round · only captains answer. Talk it over!', captain: 'captain',
  routeVotes: '{count} votes · {pct}%', routeVoteOne: '1 vote · {pct}%',
} as const;
export const SOCIAL_TEXTS = defineTexts('social', EN, { nl: EN, de: EN, ro: EN });
