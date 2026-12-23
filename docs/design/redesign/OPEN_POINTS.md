# Open points (redesign)

The one list of what is still open, one line per point. What is built is in BUILD_PLAN.md; where a built screen differs from its board on purpose is in [DIFFERENCES.md](DIFFERENCES.md). When a point is done, delete it (no strike-through, no “done”). Checks on real phones, TVs and the Pi are the owner's and are not listed here. The old, longer list (with notes and decisions) is in git before 23 December 2026.

## 1. Your decisions

None open (the last six were answered on 23 Dec 2026; the kept differences are in DIFFERENCES.md).

## 2. Waiting on you

- **Keys:** add a KLIPY key (Admin → GIFs) and a Mapillary token (Admin → Keys), then check the GIF picker and a street view round.
- **Hosted database:** run `migrate deploy` with the next upgrade (`20261211120000_studio_boards_look`, `20261221120000_server_runs`), then publish the Studio games of 8–9 December (they show *unpublished changes* until then).
- **Place search:** a full Overture import once (docs/guides/where-in-the-world-places.md).
- **Boards to design:** the music screens (prompt in [prompts/music-screens.md](prompts/music-screens.md)); results without a board: shared screen — challenge, ordering, writing, vote without cards, duel result, guess the number, nobody uploaded or drew, a minigame's list; phone — challenge, ordering, writing, drawing, vote, poll, guess the number, duel, upload.

## 3. Bugs and work for me

**Bugs**
- Failing browser specs: `editor`, `host-controls`, `minigame-draw`, `team-colors`, `timer-clock`, `remaining-feedback` (android), `criteria`, `teams`, `languages`, `page-access`, `round-edit`, `drawing`, `drawing-tools`, `hosting`, `host-notes-and-preview` (android), `answer-verdicts`; flaky: `network`, `scene-media`.

**Not built yet**
- Language pass: texts from step 3.7 on are English only in nl, de and ro (`npm run texts:missing nl`); also step texts and the phone's own title per scene, the server's Health lines, Game settings part names.
- Texts still written in code, in English: the arcade leader's big buttons (arcade-round.tsx), the test bench (test-bench.tsx).
- A room language for everyone, the shared screen included (feature request 13). Later (owner, 12 Dec): translating with an AI provider, a grandma/grandpa mode.
- A credits page: Natural Earth, Wikidata, OpenStreetMap, Mapillary, Wikimedia Commons.
- Pick teams: the *Make teams* and *Set up* headings editable per scene.
- Results: a writing round's reveal does not send what people wrote; a phone does not show your own drawing.
- Three screens per scene: the canvas shows the results of rounds other than a choice round as the scene itself.
- The editor's phone preview of a vote and a scoreboard lacks the phone's own text line.
- Music tab: *Volume in this scene* and *Edit the game playlist…* (board MinigameMusic). Mixer: more than one clip on a sound track from the library; a scene song cut by its end moment is not shaded.
- Pool's upright table with a power bar and spin (H2H_pool).
- *About this round* in minigames and duels is still the (i) popover; the phones of a party choice and Reactieduel do not look like their boards.
- The host's chat keeps the old list.
- Which way?: *Draw both by chance* (`pair`) is in the rules but not offered. Paint it's reveal flips by itself instead of the host flipping (board 13).
- Territory has no *Undo* for its commands.
- A photo played in a map round is not in the gallery.
- `npm run geo:counts` counted only part of the World cities pack: run it again to fill the rest.
- Board icons spot by spot (Game settings, Look parts, host and room screens, the dock); emoji still used as UI icons in admin, game symbols and a few editor spots.
- Admin: a per-game summary in Device logs.

**Checks and tests still missing**
- Not compared with their boards: the map games (44/01–13, 31, 32; 46/01, 10–14; 48/15–20; 49), Territory boards 19–21 (not reached by the script), *No borders* in the editor's Map tab, the team screens, Mixer_deskMuted and Mixer_phoneTiming; KeySignIn, LookChar, FbPanel; JoinPhoneTaken, …Asking, …Linked; LobbyTv30 / 120, LobbyHost30, LobbyHostPhonePlayers, LobbyPhoneClean, LobbyPhoneGames; HostClose, HostBar, HostPhoneGame, HostPhoneImport; DockChat, DockGifs, DockPicture, DockMic, DockLanguage, Rm_break*; SPhone_duelist, SPhone_route and SPhone_teams saved states, the vote with a choice made; SceneCanvasPicture, MinigameGraph, GraphLibraryEdit, MinigameSpec; DlgWheelTest, DlgVersionsBack, DlgTeamsAdd; challenges in their states; the foundation details of board 00 (switch rows' spacing, the ••• button, the cover corner icon).
- The 15 built-in styles' before | after sheets (team game, minigames, drawing and picture games, the gallery on their end screens) ran but nobody looked.
- Editor = game parity (`editor-room-parity.spec`) does not cover duels, party choices, Show answers, Who wrote this?, Most likely to…, Quiz about a player; a long text with a picture still grows instead of shrinking.
- Database tests: a team round's `teamResult`; Territory's mover (`rounds.moveOn`), `seatAlone` and `territoryResults`. Browser tests: the Chips & packs admin.
