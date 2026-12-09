import { defineTexts } from '../i18n/texts.js';

// Room settings as rows (canvas page 16, boards HostRoomSettings*). English only for now (OPEN_POINTS.md, language pass).
const EN = {
  title: 'Room settings', live: 'Room {code} · live', close: 'Close', escCloses: 'closes', setByGame: 'Set by the game', less: '{name}: less', more: '{name}: more',
  foot: 'Only this room changes. The game’s own starting values are in the editor’s Game settings.',
  tabGame: 'During the game', tabSound: 'Sounds & music', tabHost: 'Host tools', tabWaiting: 'While waiting', tabJoining: 'Joining & invite', tabRoom: 'This room',
  scoresSub: 'When off, scores stay secret on phones and the shared screen until a scoreboard scene or the end.',
  saveOnTapSub: 'No separate Save button on the phones.',
  reactions: 'Players can send reactions to the screen', reactionsEvery: 'Reactions per player every 10 seconds', reactionsWhich: 'Which reactions',
  breakSub: 'A break starts when enough players agree.', mustAgree: 'Players who must agree',
  autoCloseSub: 'Answers close a few seconds after the last one.', autoCloseLocked: 'Set by the game; it stays like this until the end.', autoCloseWait: 'Seconds after the last answer',
  looks: 'Players confirm their look before it is used', looksSub: 'Their character, photo or drawing.',
  music: 'Music plays on the shared screen', musicVolume: 'Music volume',
  soundboard: 'Players can play sounds on the shared screen', soundboardSub: 'One at a time, each player 20 s apart.',
  events: 'The shared screen plays short sounds', eventsSub: 'Choose which ones; tap to listen.',
  quick: 'Quick time button adds', quickSub: 'One tap on +{time} in the round tools.',
  autoReveal: 'Reveal results automatically', autoRevealSub: 'When results are ready.', revealDelay: 'Reveal delay (0 = as soon as ready)',
  hostPhone: 'Host phone', hostPhoneSub: 'Control the room from a player’s phone too.', chatSub: 'Players write to the room, their team or one person.',
  side: 'Side games', sideSub: 'Slots, blackjack, packs and challenges on the phones between rounds.',
  chips: 'Play with chips', chipsSub: 'Play money only: bets, stakes in challenges and a leaderboard.', chipsNeedGames: 'Only with side games on.',
  invites: 'Challenges a player can have waiting at once',
  invite: 'Invite players', inviteSub: '{host} · code {code}', showQr: 'Show QR', copyJoin: 'Copy join link', copied: 'Copied',
  signupSub: 'Next time they are themselves again: look, chips and stats.',
  seatSub: 'For when a phone dies or someone switches phones.',
  benchSub: 'Virtual phones for trying things out.',
  testPhones: 'Test with phones', testPhonesSub: 'The host screen with virtual phones next to it.', openBench: 'Open test bench ↗',
  screen: 'Shared screen', screenSubOn: 'Questions and scores on a TV or second screen. Connected.', screenSubOff: 'Questions and scores on a TV or second screen.', screenOpen: 'Shared screen & invite…',
  keepOpenSub: 'Otherwise the room closes {minutes} min after the last host or player leaves.',
  backLobby: 'Back to the lobby', backLobbySub: 'Start again in a new lobby; everyone comes along.', backLobbyButton: 'Back to lobby…', backLobbyAsk: 'Back to the lobby? The game starts again in a new lobby with a new code.',
  closeRoomTitle: 'Close the room', closeRoomSub: 'The game ends for everyone in it.',
  hostMenu: 'Host menu', hostMenuSub: 'Your games and rooms. This room stays open.',
} as const;
export const SETTINGS_TEXTS = defineTexts('room-settings', EN, { nl: EN, de: EN, ro: EN });
