/**
 * One day of notes. A change may start with its area (“Editor: …”, “Host: …”, “Players: …”, “Games: …”, or “All: …” for none), in this list
 * and in a commit's Patch-note line; without one the area is guessed from its words (notes.ts).
 */
export type PatchNoteDay = { date: string; changes: string[] };
export const COMMIT_NOTES_PATH = 'patch-notes/commits.json';

// The bundled history is also available when the build has no Git history.
export const PATCH_NOTES: PatchNoteDay[] = [
  {
    date: '2026-11-29',
    changes: [
      'Editor: In the Scene editor, one sidebar field follows the title, question or text box you select. Position and size changes appear on the shared screen as you adjust the controls, while phone previews keep their responsive layout.',
      'Editor: Add inline media and freely placed pictures from the same media picker.',
      'Editor: Move the countdown on the shared slide. In Look & feel, try a shrinking clock, progress bar, ring or arcade segments, preview the colours and choose whether to show the numbers.',
      'Editor: The route-free Minigame Draw preview lists the possible games. Use the pencil next to Draw the Graph to pick a saved chart from the game’s Graph Library.',
      'Editor: When you try to import the same YouTube audio again, the media library names the existing track and skips saving a second copy.',
      'Host: Open Music controls on the host screen to see the track’s waveform, seek, play or pause, change tracks and adjust volume, including when the music plays on the shared display.',
      'Editor: Open Advanced mix in a scene or on a playlist track in Game settings. Drag start, end and fade handles, adjust the fade curves, and preview the loop. Scene and playlist waveforms share a ruler and scroll together. Overlay tracks shows both waveforms in different colours.',
      'Host: Lobby music starts automatically by default. Authors can change this under Game settings → Music, and hosts can change it in the lobby’s Room settings.',
      'Host: In Room settings, choose, upload, preview or mute each round cue separately, including the countdown, round end, reveal and winner.',
      'Editor: Editor History names what changed in a scene, such as the answer choices, time limit, host notes or song fades.',
    ],
  },
  {
    date: '2026-11-28',
    changes: [
      'Editor: Your games shows when each draft was last saved, who saved it and who has it open. The phone Test Bench has a Back to editor button.',
      'Host: Add private host notes to a scene so the host can read the script or reminders during the round.',
      'Editor: Add, move, resize and rotate text boxes, pictures and answer cards on the shared slide. Select text to format individual words or letters. Answer cards grow to fit their text.',
      'Games: Add a placement breakdown that takes its points from the scene’s scoring settings.',
    ],
  },
  {
    date: '2026-11-27',
    changes: [
      'Games: Brick Rally gained more map editing and round rules for hosted games, Arcade and phone challenges.',
      'Host: Admin Health can retry stalled room updates and mark reported problems as reviewed. The reports stay available in Device logs.',
    ],
  },
  {
    date: '2026-11-26',
    changes: [
      'Games: Hangman players can guess the whole word. A wrong guess costs a life and appears alongside the wrong letters.',
      'Players: Teams can use their own emoji and upload or record a short sound for their celebration.',
      'Host: The host menu has separate lists for your games and built-in games. The top-bar Editor link reopens the last draft you edited in this browser.',
      'Editor: Save and reuse charts from the Graph Library. The Flow editor can group related scenes and collapse them into a single card.',
      'Games: Added Brick Rally for hosted games, Arcade solo play and player challenges.',
    ],
  },
  {
    date: '2026-11-25',
    changes: [
      'Games: Added Hangman (Galgje) and Undercover / Mr. White to hosted games and Arcade. Hosts can supply their own words and word pairs for a room.',
      'Players: Teams can elect captains by phone or have the host assign them. They can also pick an emoji, cheer and sound to play when they win.',
      'Games: Added options for carrying team scores over when teams are formed again, including sharing out old scores or entering new totals.',
      'Host: Hosts can correct quiz and ordering verdicts after the reveal, with the corresponding points updated.',
      'Editor: Authors can set room defaults per game and add custom reactions and soundboard clips.',
      'Host: Added per-game sharing and configurable roles. Editors can see their own games and games shared with them.',
      'Host: Added Device logs to help diagnose failed actions, reconnects and slow requests. Admin gained live-room controls, storage cleanup, an action log and a health view.',
      'Editor: Added screen reader descriptions for pictures, captions for scene media, shared-screen playback controls, and playlist shuffle and fades.',
      'Games: Added custom game names in Arcade and refined the join-screen look, Speed Run and player statistics.',
      'Games: Added a host-controlled coin flip for Heads or Tails, the Rainbow bet in Drive the Bus, and more avatar parts such as facial hair, piercings and tattoos.',
      'Editor: Added Flow editor context menus and clearer controls for giving a scene its own look or returning it to the game-wide style.',
    ],
  },
  {
    date: '2026-11-24',
    changes: [
      'Games: Expanded Roulette into a full European table with number, colour, parity, range, dozen and column bets across hosted games, Arcade and solo play.',
      'Games: Redesigned Arcade lobbies around a next-round card, player and invite controls, lobby locking, and a picker for solo, team and head-to-head games. Improved round results and shared-screen setup.',
      'Games: Cut the Line and Match the Angle now let players aim in tenths. Refined dot patterns, the reveal and result displays for Count the Dots.',
      'Games: Updated 8-ball pool with live aiming, clearer pocketed-ball displays and changes to table styling and shot playback.',
      'Editor: Added editor save points, named reusable styles, a shared media library menu and more realistic phone previews with selectable device models.',
      'Editor: Added the Minigame Draw scene, Flow groups and layout shortcuts, and team colour settings.',
      'Editor: Improved drawing controls, scene media tools, graph data imports, and People search for names with accents.',
    ],
  },
  {
    date: '2026-11-22',
    changes: [
      'Games: Expanded Arcade to the minigame and head-to-head catalog, including team rounds, round results and optional shared screens.',
      'Games: Refined Minigame Tryout and scene practice, including an option to practice 8-ball and replay rounds quickly.',
      'Games: Improved 8-ball physics, aiming, shot sounds, table visuals and replays. Added more options for configuring Count the Dots patterns.',
      'Games: Expanded the Draw the Graph importer and improved graph previews.',
      'Editor: Added shared custom fonts, including font uploads and font selection for game and join-screen styles.',
      'Host: Added direct owner sign-in on eligible local development servers and improved navigation when pages or rooms become unavailable.',
    ],
  },
  {
    date: '2026-11-21',
    changes: [
      'Games: Added Minigame Tryout to play and replay stock minigames from the host menu or Test Bench.',
      'Games: Added 8-ball pool as a head-to-head game and phone challenge, with optional chip stakes.',
      'Games: Improved Draw the Graph with data import and reveal playback, and refined Count the Dots patterns and judging.',
      'Games: Updated minigame setup previews, drawing controls and phone layouts.',
    ],
  },
  {
    date: '2026-11-20',
    changes: [
      'Games: Added Speed Run, Clap the Beat, Cut the Line, Match the Angle, Count the Dots, Heads or Tails, Red or Black Roulette and Draw the Graph.',
      'Games: Speed Run gained a course editor, and Clap the Beat gained an optional microphone mode and a mic test.',
      'Players: Added configurable phone menu icons and expanded room, arcade and side-game options. New rooms enable side games with chip play disabled by default.',
      'Host: Improved room leaving and closing, the Test Bench, editor guidance, edit history, group management and screen layouts.',
    ],
  },
  {
    date: '2026-11-19',
    changes: [
      'Editor: Added an English, Dutch, German and Romanian language picker and tools for authors to translate their game text.',
      'Editor: Added music and video scenes, more scene media controls, audio trimming and playlist tools.',
      'Host: Added People groups, password protection for Arcade lobbies, more player moderation controls and an option to use a connected player phone for host controls.',
      'Games: Added automatic reveal options and single-choice, multiple-choice and ranked voting.',
      'Editor: Improved the editor, phone menus and feedback tools, and fixed the room’s People panel after the translation changes.',
    ],
  },
  {
    date: '2026-11-18',
    changes: [
      'Games: Opened Arcade so friends can start standalone minigame lobbies without a hosted party game.',
      'Players: Expanded chips and packs with configurable earnings, custom packs and owner controls. Updated the side-game and Arcade interfaces.',
      'Host: Added optional account creation at join, a host list of expected players and more People statistics.',
      'Editor: Improved the built-in game picker, draft handling and the editor’s problems and history panels.',
    ],
  },
  {
    date: '2026-11-17',
    changes: [
      'Games: Added Drive the Bus and Left or Right, and expanded team choice controls for step games.',
      'Editor: Added configurable explanations for games and improved scene templates and text settings.',
      'Editor: Expanded Look & feel with custom answer marks, palettes and animation controls. Updated the Flow and Scene editors, wheel testing and editor menus.',
      'Host: Added bulk completion for filtered feedback reports and reorganized the code for rooms, minigames and the editor.',
    ],
  },
  {
    date: '2026-11-16',
    changes: [
      'Editor: Added Pick teams scenes and support for awarding and spending chips in more parts of a game.',
      'Players: Made awards swipeable, applied player look changes immediately and improved the return to the lobby.',
      'Host: Added submission on time-up where supported, and refined room settings, reconnects, drawing and editor controls after playtesting.',
    ],
  },
  {
    date: '2026-11-14',
    changes: [
      'Players: Added in-app bug reports and suggestions, with the option to point at the part of the screen involved.',
      'Host: Added People profiles and personal sign-in keys. Owners can grant editor access, and profiles keep looks and chips across games.',
      'Players: Introduced phone side games and head-to-head challenges in rock paper scissors, tic-tac-toe and chess.',
      'Games: Added hosted duels, points by place and reusable scene prefabs. Refined editor controls and collaboration.',
      'Host: Added owner navigation and improved visitor address handling for locally hosted games shared through a tunnel.',
      'All: Paused the automatic CI workflow and documented how to share a test version.',
    ],
  },
  {
    date: '2026-11-13',
    changes: [
      'Editor: Expanded the Flow, Scene and Look & feel editors with draft rehearsal, media and more room and scene settings.',
      'Editor: Added collaborative editing and live changes to upcoming scenes during a hosted game.',
      'Games: Added drawing and voting rounds, new minigames, player reactions, break votes, wheels of fortune and a configurable awards finale.',
      'Players: Improved the phone lobby, seat recovery, game picker and host tools.',
    ],
  },
  {
    date: '2026-11-12',
    changes: [
      'Host: Built the first playable browser rooms with host controls, a shared display, room codes and QR joining.',
      'Games: Added timed stages, private submissions, reveals, scoring and support for teams and branching routes.',
      'Players: Added reconnect and seat recovery, media uploads and local owner hosting.',
      'Editor: Introduced the game library and first draft editor, with text import, publishing and rehearsal.',
    ],
  },
  {
    date: '2026-11-11',
    changes: [
      'All: Set up the web app, server and shared game contracts, with the first PostgreSQL migrations and server health checks.',
      'All: Documented the room reliability, editor, testing and accessibility plans, and saved the first design references.',
    ],
  },
  {
    date: '2026-11-09',
    changes: [
      'All: Started the project and wrote the first plan for a browser-based party game builder with a shared screen and phone controllers.',
    ],
  },
];
