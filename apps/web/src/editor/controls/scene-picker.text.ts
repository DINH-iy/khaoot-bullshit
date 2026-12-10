import { defineTexts } from '../../i18n/texts.js';

// The Add scene picker on the map (controls/scene-picker.tsx). English only for now (OPEN_POINTS.md §15).
const EN = {
  longNumber: 'Everyone slides to a guess on their phone. The closest guess gets the most points; the others less the further off they are.',
  searchLabel: 'Search scenes', searchPlaceholder: 'Search: quiz, vote, tap race, teams…', searchShort: 'Search quiz, vote, tap race…', searchGames: 'Search games…', recent: 'Recently used', yourPrefabs: 'Your prefabs',
  foundOne: '{count} scene found', foundMany: '{count} scenes found', nothing: 'Nothing found for “{query}”.', sharedScreen: 'Shared screen', phones: 'Phones', kinds: '{count} to choose from',
  add: 'Add {name}', choose: 'Choose: {name}', toChoose: 'choose', toCategory: 'change category', toAdd: 'add', also: 'Also: drag from a scene’s ○, or right-click the map',
  // The preview's longer line and facts per scene type (board FlowDesktopAdd).
  exampleQuestion: 'Who sang “Dancing Queen”?', fScored: 'Scored', fSeconds: '{count} s', fPairsVote: 'Pairs with Vote', fMedia: 'Media', fInRoom: 'In the room', fHostScores: 'Host scores', fGames: '{count} games',
  fRandom: 'Random', fSharedRoute: 'Shared route', fBranches: 'Branches', fTwoPlayers: '2 players', fBets: 'Bets', fHostSpins: 'Host spins', fEveryScreen: 'Every screen', fVote: 'Vote', fTeams: 'Teams',
  longQuiz: 'Everyone answers on their phone. Correct answers score, faster answers can score more.', longOrder: 'Players drag items into the right order. Closer orders score more.',
  longWriting: 'Everyone types an answer. Pair it with a vote so the room picks the best one.', longUpload: 'Players upload a photo or short video. Show them on the big screen or vote on them.',
  longDrawing: 'Everyone draws on their phone; drawings appear on the shared screen.', longChallenge: 'Something to do in the room. The host decides who earns points.',
  longVote: 'Players vote for their favourite answers from an earlier round. Votes become points.', longMinigame: 'Short phone games with their own rules and scoring. Pick one of {count}.',
  longDraw: 'A random draw on screen picks which minigame is played.', longDrawRoutes: 'Like a minigame draw, but every game leads somewhere different.',
  longDuel: 'Two players play each other. Everyone else bets points on the winner.', longWheel: 'A spin decides a bonus, a punishment or the next round.', longIntro: 'A welcome slide while people join.',
  longInfo: 'Text, an image or a video on every screen. The host moves on.', longPoints: 'Put it after a question: every player with the points that round gave them, most first. The totals stay on the scoreboard.', longScoreboard: 'The current scores, animated from the last time they were shown.',
  longRoute: 'Players or the host pick what happens next. Each option leads to its own scenes.', longTeams: 'Random, by skill, by the host or by players themselves.',
  prefabsHint: 'Prefabs are scenes you saved to use again: select scenes on the map and choose Save as prefab.',
} as const;
export const PICKER_TEXTS = defineTexts('editor-scene-picker', EN, { nl: EN, de: EN, ro: EN });
