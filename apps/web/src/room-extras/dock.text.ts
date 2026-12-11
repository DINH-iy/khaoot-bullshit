import { defineTexts } from '../i18n/texts.js';

// The phone's menu sheet, Players and Leave as on canvas page 21 (DockMenu, DockPlayers, DockLeave) and the lobby's
// menu (LobbyPhoneMore). English only until the language pass; nl/de/ro hold the English words.
const EN = {
  duringGame: 'During the game', sideGames: 'Side games', editLook: 'Edit look', roomLine: 'Room {code}', points: '{points} points',
  sideGamesPausedTile: 'Side games', voteBreak: 'Vote break', micTest: 'Mic test', settings: 'Settings', leaveRoom: 'Leave room',
  feedback: 'Feedback',
  findPlayer: 'Find a player', challenge: 'Challenge', challengeName: 'Challenge {name}', captain: '{name} (captain)', you: '{name} (you)',
  seatKept: 'Phone disconnected · seat kept', morePlayers: 'and {count} more · search to find someone', noPlayer: 'Nobody called that here.',
  leaveTitle: 'Leave the room?', leaveText: 'You’ll go back to the join screen. Your seat and {points} points stay here: join again with the code and tap your name.',
  leaveTextNoPoints: 'You’ll go back to the join screen. Your seat stays here: join again with the code and tap your name.',
  leaveConfirm: 'Leave the room', stay: 'Stay', scoresLater: 'Scores show here after the first round.',
} as const;
export const DOCK_TEXTS = defineTexts('phone-dock', EN, { nl: EN, de: EN, ro: EN });
