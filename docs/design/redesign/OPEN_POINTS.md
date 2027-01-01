# Open points (redesign)

The one list of what is still open, one line per point. What still has to be built is in [BUILD_PLAN.md](BUILD_PLAN.md); where a built screen differs from its board on purpose is in [DIFFERENCES.md](DIFFERENCES.md). When a point is done, delete it (no strike-through, no “done”). Checks on real phones, TVs and the Pi are the owner's and are not listed here. The old, longer list (with notes and decisions) is in git before 23 December 2026.

## 1. Your decisions

None open (the last six were answered on 23 Dec 2026; the kept differences are in DIFFERENCES.md).

## 2. Waiting on you

- **Keys:** add a KLIPY key (Admin → GIFs) and a Mapillary token (Admin → Keys), then check the GIF picker and a street view round.
- **Hosted database:** run `migrate deploy` with the next upgrade (`20261211120000_studio_boards_look`, `20261221120000_server_runs`), then publish the Studio games of 8–9 December (they show *unpublished changes* until then).
- **Pi power:** `vcgencmd get_throttled` said `0xf0000` (1 Jan 2027): since the last boot the Pi has been short of power (under-voltage) and has slowed itself down for heat. A good 5 V / 3 A supply; check again after a game night.
- **Pi runs as development:** `/etc/party/party.env` has `NODE_ENV=development` on the Pi that is on the internet, with the local owner token. The rule is production with creator sign-in; switching needs sign-in set up first. Your call when.
- **Place search:** a full Overture import once (docs/guides/where-in-the-world-places.md).
- **Boards to design:** the music screens (prompt in [prompts/music-screens.md](prompts/music-screens.md)); results without a board: shared screen — challenge, ordering, writing, vote without cards, duel result, guess the number, nobody uploaded or drew, a minigame's list; phone — challenge, ordering, writing, drawing, vote, poll, guess the number, duel, upload.

## 3. Bugs and work for me

**Bugs**
- Failing browser specs (desktop, 23 Dec): `hosting` (line 283: the host's *Correct scores* button), `media` (axe: the results card's *Points this round* is an h4 under an h2), `teams` (line 103: the results card shows *Red 10*, not *Red · 10*), `scene-media` (line 208: the editor canvas picture is 0.75 px wide); `group-five` (line 63: Speed run shows a *Left* button at the start), `roulette-menu` (line 61: the side games list has 11 buttons, not 10), `show` (line 207: axe, the host's gallery link `.hr-button` in #c9b8ff on white); `cut-the-line` (line 35: the editor's *Try this scene* phone is 300 high at 320 × 568); `eight-ball` (line 242: the shared screen's pool table is 584 px of 960 wide, the test wants over two thirds; since the 21–23 Dec screen layout; line 241, the table 0 high, was fixed in 10.9); also failing on main on 31 Dec, before the slide fix: `criteria` (line 9: the challenge's *Judging categories* strip is not on the shared screen while it runs), `challenge-fit` (line 47, the same strip), `scene-canvas` (line 81: 8 answer boxes, not 4), `scene-text` (line 11: the slide text on the results); `hosting` (line 236: axe *landmark-unique*, the playing screen's section and the stage card share the question as their name); re-run `drawing`, `host-controls`; flaky: `network`, `room-features` (the host's 3-second sound note), `question-stage` (line 179: the join form once did not show).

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
- *About this round* in minigames and duels is still the (i) popover; Reactieduel's phone does not look like its board.
- The host's chat keeps the old list.
- Which way?: *Draw both by chance* (`pair`) is in the rules but not offered. Paint it's reveal flips by itself instead of the host flipping (board 13).
- Song and video rounds: a setting to open the answers only after the clip (53/36, 37).
- Territory has no *Undo* for its commands.
- A photo played in a map round is not in the gallery.
- `npm run geo:counts` counted only part of the World cities pack: run it again to fill the rest.
- Board icons spot by spot (Game settings, Look parts, host and room screens, the dock); emoji still used as UI icons in admin, game symbols and a few editor spots.
- Admin: a per-game summary in Device logs.

**Checks and tests still missing**
- Page 55, the part itself (11.1 part 1): not looked at in German and Romanian, with *Bigger text*, or with a screen reader (VoiceOver, TalkBack); the browser specs that choose from dropdowns ran only for look, languages and minigame tryout.
- Page 55, Places (11.1 part 2): not looked at in German and Romanian, with *Bigger text*, or with a screen reader; not checked on a real phone; the boards in light colours were not compared (the boards are dark).
- Page 55, the other lists (11.1 part 3): the 27 lists were compared with the board's kinds, not each against its own screen (no board shows them in place); the browser specs that choose from them were moved to the app's dropdown and ran as listed in the report. The media library's folder field still offers the browser's own suggestions while you type (a `datalist`: typing a new folder name must stay possible, which the dropdown cannot do).
- Not compared with their boards: the map games (44/01–13, 31, 32; 46/01, 10–14; 48/15–20; 49), Territory boards 19–21 (not reached by the script), *No borders* in the editor's Map tab, the team screens, Mixer_deskMuted and Mixer_phoneTiming; KeySignIn, LookChar, FbPanel; JoinPhoneTaken, …Asking, …Linked; LobbyTv30 / 120, LobbyHost30, LobbyHostPhonePlayers, LobbyPhoneClean, LobbyPhoneGames; HostClose, HostBar, HostPhoneGame, HostPhoneImport; DockChat, DockGifs, DockPicture, DockMic, DockLanguage, Rm_break*; SPhone_duelist, SPhone_route and SPhone_teams saved states, the vote with a choice made; SceneCanvasPicture, MinigameGraph, GraphLibraryEdit, MinigameSpec; DlgWheelTest, DlgVersionsBack, DlgTeamsAdd; challenges in their states; the foundation details of board 00 (switch rows' spacing, the ••• button, the cover corner icon).
- Page 50 (the line): 01 (try it), 12 (answer in), 16 (the dot) and 17 not compared; the line in the 15 built-in styles not looked at.
- Page 53 (while you answer, 10.5): 33 (pick a player, 10.9), 36 and 37 (answers after the clip, 10.9), 42 (slow) and 43 (gone) and 14 (the pill) not compared; the how-to-play steps are English only (functional change 7 asks for all four languages); not looked at in Dutch, German and Romanian, sideways, with Bigger text on 320×568, or on a real phone.
- Page 52 (side games, 10.6): the dealt and played states (02, 05, 07–11, 14, 16) not compared (the server shuffles); blackjack's moves and the odds sheet only checked in tests and on 390×844; the new texts are English only; not looked at in Dutch, German and Romanian, sideways, with Bigger text on 320×568, or on a real phone.
- Page 52 (against someone, 10.7): 8-ball pool upright with power left, fine aim right, potted balls above and Assist/Swap/Rotate in ⋯ (52/25); the creature duel's big pictures beside the health cards (52/24); a replay for Brick Rally; 51/21 compared with one challenge, not four; Bigger text, sideways and the other languages not looked at.
- Page 53 (the other rounds, 10.9): only 390×844 upright looked at; Bigger text, sideways, 320×568, teams and the other languages not; the Quiz about a player picture is not repeatable (the script's random person); the showcase of vote cards not pictured.
- Page 52 (your look, 10.8): the look boards in the five styles (36–41) not compared; Bigger text and sideways not looked at.
- Page 53 (your result, 10.4): 21 (vote) and 23 (pick a player, 10.9) not compared; 18, 19, 22, 26 and 27 compared with other data than the board (other faces and points); the other minigames' results, a phone at the end in the arcade and with teams not looked at; not looked at in Dutch, German and Romanian, sideways, or on a real phone.
- Page 53 (answer in, 10.3): 01, 04, 06, 07, 09, 10 not compared (a poll, a guess, writing, a vote, pick a player and a minigame need more set-up; pick a player is 10.9); not looked at in Dutch, German and Romanian, sideways, with teams of more than six, or on a real phone.
- Page 51 (the menu): 06, 11–13, 17, 23–33 not compared (private chat, GIFs and the microphone need a second phone, a GIF key or a microphone); the five styles of 29–33 and German and Romanian not looked at.
- The 15 built-in styles' before | after sheets (team game, minigames, drawing and picture games, the gallery on their end screens) ran but nobody looked.
- Editor = game parity (`editor-room-parity.spec`) does not cover duels, party choices, Show answers, Who wrote this?, Most likely to…, Quiz about a player; a long text with a picture still grows instead of shrinking.
- Database tests: a team round's `teamResult`; Territory's mover (`rounds.moveOn`), `seatAlone` and `territoryResults`. Browser tests: the Chips & packs admin.
