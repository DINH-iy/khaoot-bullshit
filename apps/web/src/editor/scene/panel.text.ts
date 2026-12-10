import { defineTexts } from '../../i18n/texts.js';

// The Scene editor panel's newer parts (redesign step 7: boards SceneType*, Minigame*). English for now: the other
// languages are written later (redesign: new texts in English only).
const EN = {
  movingOn: 'Moving on', movesOn: 'Moves on', hostContinues: 'Host continues', afterTimer: 'After a timer', shownFor: 'Shown for', sec: 'sec',
  drawBlind: 'Draw blind', drawBlindHint: 'Players can’t see their own lines until the end.',
  tryQuestion: 'Try this question',
  whichWheel: 'Which wheel', wheelSlices: '{wheel} · {count} slices', slices: 'Slices on this wheel', editsEverywhere: 'Edits the wheel everywhere',
  moveSlice: 'Move slice {number}', addSlice: 'Add slice', wheelsLive: 'Wheels live in Game settings, so several scenes can spin the same one.', testSpin: 'Test spin',
  addInfoMedia: 'Add a picture, video or song', addCaption: 'Add a picture to caption', addChallengeMedia: 'Add a picture or video',
  minigameTitle: 'Title',
  raceLength: 'Race length', clockTarget: 'Target', clockGone: 'Clock disappears after',
  poolSummary: 'Match: {match} · Points: winner {points}', poolPickRandom: '2 players picked by the room', poolPickHost: '2 players picked by the host', poolPickTeams: 'one player per team',
  addSongs: 'Add songs', addFromLibrary: 'Add songs from the library', songsChosen: '{count} chosen', findSong: 'Find a song', yourLibrary: 'Your library', standardSongs: 'Standard songs',
  inPlaylist: 'already in the playlist', playSong: 'Listen to {name}', stopSong: 'Stop {name}', songsGoLast: 'Chosen songs go to the end of the playlist.',
  uploadSong: 'Upload a song…', addOneSong: 'Add 1 song', addCount: 'Add {count} songs', songsLoading: 'Loading songs…', songsFailed: 'The library could not be loaded.',
  noSongMatch: 'No song has that name.', noSongsYet: 'No songs in the library yet: upload one.',
  moveTeam: 'Move team {number}', removeTeam: 'Remove team {number}', addTeam: 'Add team',
  doodleTitle: 'A doodle to finish', doodleText: 'Optional: every player gets this start and finishes it their own way.',
} as const;
export const PANEL_TEXTS = defineTexts('scene-panel', EN, { nl: EN, de: EN, ro: EN });
