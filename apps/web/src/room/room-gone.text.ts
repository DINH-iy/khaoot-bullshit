import { defineTexts } from '../i18n/texts.js';

// The room ended for this phone, or its connection dropped (canvas page 11: StRoomGone, StDenied, StOffline, StTv). English only for now (OPEN_POINTS.md, language pass).
const EN = {
  youCame: 'You came {place} with {points} points.', finalScores: 'See the final scores', hideScores: 'Hide the final scores', finalList: 'Final scores',
  closedTitle: 'This room is closed', closedText: 'The host ended {game}.', closedTextPlain: 'The host ended the game.', joinAnother: 'Join another game',
  offline: 'No connection. Reconnecting…', offlineKept: 'Your answer is kept and sent when you’re back.', offlineSafe: 'Everything you sent is saved.',
  tvReconnecting: 'Reconnecting', tvAttempt: 'Reconnecting · attempt {count}', tvTitle: 'One moment, the screen lost its connection',
  tvText: 'Phones keep working. Nothing is lost: the game continues where it was.', tvJoinable: 'Still joinable',
  seatTitle: 'You’re playing on another phone now', seatText: 'Your seat was taken over on another phone. If that wasn’t you, ask the host.', joinAgain: 'Join again',
} as const;
export const ROOM_GONE_TEXTS = defineTexts('room-gone', EN, { nl: EN, de: EN, ro: EN });
