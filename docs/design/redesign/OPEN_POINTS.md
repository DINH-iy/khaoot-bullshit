# Open points (redesign)

The one list of what is still open: decisions, things not built, tests that fail, housekeeping. What is built is in BUILD_PLAN.md (Progress); where a built screen differs from its board on purpose is in [DIFFERENCES.md](DIFFERENCES.md). When a point is done, delete it here (no strike-through, no “done”).

Cleaned up 9 December 2026: the per-board working list (`screenshots/design-compare/OPEN.md`) is merged in here, and everything finished, handed over or only a test-run log is gone. The comparison pictures and scripts are still in `screenshots/design-compare/` (not in git).

## 1. Decisions for the owner

Each was built one way so work could go on; say if it should be the other.

**About the screens built 8–9 December**
1. **Simple editor**: should its users get a simpler *Your games* page? (Owner, 9 Dec: decide later.)
2. **Games made on 8–9 December** in Studio keep the star-first answer shapes and raised tiles they were made with (newer ones get the boards' shapes on flat tiles). Update them? (Owner, 9 Dec: not yet.)

**Older, still open**
3. **Room closed** (board StRoomGone): today a phone whose room closed goes straight back to the join screen. Should it stay on a “This room is closed · you came 2nd” page?
4. **GIFs in the chat** need a KLIPY API key (kept on the server) and a check of its terms. Get one?
5. **Break icon**: the default break mark is a pause icon / 🚬 text; the board draws a cigarette. Changing the default changes existing games.
6. **More or Menu**: the dock's first item is *More* in the lobby and *Menu* in a game, as the boards do. Pick one.
7. **Any minigame alone or as a challenge** (★ in FEATURES.md, “Minigames · 19” in side games, “Minigame” in the challenge grid): server and screens, a big piece. When?
8. **“Guess the number”** (Simple editor template, and the number rounds QPhone_number / QTv_number) needs a new round type on the server. Build it?
9. **Your own awards** (DlgAwardsCustom) need a new kind of award in the game file. Build it?
10. **Foundation details** (board 00), each OK or “match the board”: toast 44 px (board image 56, its source 44); undo countdown a ring (board a pie); warning toast has ✕; locked switch faded (board full accent); list rows 56 px (board 52); list-row icon square purple (board grey); switch rows 3–4 px taller; avatar colours by name (board by position); phone sheet tabs scroll (board wraps); key chip 18 px (board 26); ••• heavier; `/?components` without hex captions; cover corner icon heavier.
11. **ActionMenu** (editor/controls/action-menu.tsx) still has a ▾ text caret and no grow-from-corner motion. Do it now or with the screens that use it?
12. **The chart list test** (`authoring.integration.test.ts` › *lists only charts in accessible drafts…*) fails because the list also returns `dataKey`, `sourceSeries`, `sourceUrl`, `stored` (from a commit before the redesign). Update the test, or stop returning those?
13. **`npm run dev` proxy**: same-origin GETs are refused (`ORIGIN_REJECTED`) because Vite's proxy rewrites the Host header. `headers: { host }` on the proxy in apps/web/vite.config.ts fixes it (the check copy uses it). Change it?
14. **Comparison scripts**: the scripts that sign in, set up a state and draw board | app | difference live in `screenshots/design-compare/tools/` (not in git); `npm run design:compare` cannot sign in or open menus. Move them into `scripts/design/`?

## 2. Not built yet

**Steps not started**: the rest of 4.6 (StSlow, StNotFound, toasts, StSkeleton: app-wide, not the game) · 5.1–5.5 minigames · 6.5 mixer and 7.8 mixer in the editor · 6.6 *Your words* as its own panel (Rm_words) · 8.1–8.3 arcade · 8.4 test bench · 8.5 tryout bar · 9.x admin, patch notes, feedback, and the owner bar.

**Loading and errors in the game (4.6)**
- StRoomGone, StDenied, StOffline and StTv are built but not compared with their boards (the check copy cannot drop a connection or close a room on cue).

**Media stages (4.4)**
- *Zoom-out picture* (MPhone_zoom, MTv_zoom) and *Get ready for the next round* (MPhone_ready) are new features, not built: a picture scene that starts zoomed in, and a countdown before a round.
- MTv_paused, MTv_youtube, MHost_buffer and MHost_error are built but not compared with their boards (the check copy cannot make a clip fail or stall on cue).
- Phones get no clip time (the strip and the eyes card have no bar); relaying the screen's clip status to every phone would add traffic per player.

**Team rounds (4.2)**
- QPhone_memberIn (a teammate after the captain answered) is built but not compared with its board yet.

**Host controls (6.3)**
- ★ Undo toasts (“Answers closed · Undo”) and the “Saved” toast after a setting are not built: the server has no undo for close, reveal or next yet.
- The board's *Show scores first* and *Show scores on screen now* are left out (DIFFERENCES.md §16); add them when the scoreboard step can be inserted by hand.
- No browser test of the new host screen on a phone width yet (the specs use the desktop host).

**Players and the room (steps 2–3)**
- Every phone screen in a room has the tall room bar; the boards have one quiet line in the lobby and the round's own head in a round.
- Lobby phone: the dock has no *Chat*; no chips total. LobbyPhoneMore: the board's head (face, name, points, *Edit look*), *During the game* and *Side games* tiles, wide language and *Leave room* buttons.
- Dock sheets: the menu's line “Side games pause while a round needs you.”; Players without search, *Challenge* per row and the team · points line; the lobby's Scores sheet is empty; *Leave* is still a dialog, not a sheet. React's *Recent* and *This game's own* groups: built in 3.4, but the board check says missing: check.
- Chat: photos go to the whole room only; the GIF button waits for the KLIPY key (point 4). The host's chat keeps the old list.
- *About this round* in minigames and duels: still the (i) popover (their own head lines come with step 5).
- Side games: the games' own layouts (play area in the middle, bet row and buttons pinned at the bottom, result pill), Side_packs, Side_reveal, Side_board, Side_wallet, Side_paused.
- Challenges: the new-challenge form's board layout (faces for Who, 3-column game grid, settings card, the send button pinned).

**Rounds (4.1, 4.5)**
- QPhone_uploadSaved not compared (needs a real upload in the check); QPhone_listLate captured without a picked answer.
- QPhone_text: the label inside the card and the “you can change it” tip. QPhone_order: arrows above each other.
- The editor stage: kicker top centre (board: over the question); the ring can sit under *Add media*.
- The Feedback tab lies over the right edge of a phone in a round, and shows on the shared screen.

**Host (step 6)**
- Owner bar (p. ▾ · Host / Games / Editor / Admin · Join as a player · language · avatar); *Patch notes* still in the page head.
- Host page covers: every built-in cover came out the same blue in the check copy: check whether the card facts carry each game's look. Chip names differ slightly.
- Your games: its own page with tabs *Your games · Shared with you · Built-in*; a cover per row; *Editing now* with faces; problems as a chip with *Fix in editor →*; one main action per row and the rest behind •••; short dates; no *Copy AI instructions* in the head. The phone versions. *Full guide* (Guide*) not built.

**Editor (step 7)**
- Scene editor, Content tab: *Moves on* on info scenes, the doodle card, team-name rows with grip and dot, *The team votes*, *Test spin* in the wheel's tab, the add-media row's words per type.
- Canvas: the board's text toolbar over a selected text; the round's own timer ring, “4 / 8” counter and kicker (with 4.1's stage).
- Points tab: board's *On a tie* and *How points are given* (not settings of the app); the summary line on top is not on the board.
- Music tab: *Volume in this scene* and *Edit the game playlist…* (with the mixer); *Advanced mix* stays until then.
- *Try this scene* says so on every non-minigame scene (board: “Try question 4”). SceneTry: no “SHARED SCREEN” caption and no phone model line in the head. SceneDesktopPhone: the phone model is a select (board: one line).
- Minigame scene: *On the screens* as *Title* and *How to play*; games with their own picture (course, map, graph) show it; the rules in a shared `MinigameRule` control; *Configure minigame* is still there next to the rules (two places for the same settings); a minigame draw keeps the old panel; the duel's game card and tabs (SceneTypeDuel); Brick Rally's map as a card in the panel; 8-ball's summary line.
- Media: “Uses 0.2 MB of your 1.7 GB left” in the save dialog; *Saved* as a toast with Undo (today a line in the library).
- Graph library: with real graphs, *With answer / What players see*, *Use this graph* for a scene.
- Phone: the scene list's *+ Add* (today a +).
- Dialogs: round sounds as chips with ▶ (DlgRoom); *Add songs from the library* as a multi-pick list (DlgMusicAdd); the phone Help's four tabs; DlgPhoneShare's faces and the wide *Copy link* button.
- Simple editor (left for later by the owner): the stage still has answer fields (board: the plain TV with tiles and a ✓); *Picture* is the old media box (board: *Add a picture*); *Music* is today's fields (board: one select); answer marks without their shape; parts on a phone as numbers (board: a sheet); *Try it* without the phone preview.

**Everywhere**
- Board icons: still to do in Game settings parts, Look parts, host and room screens and the phone dock; `docs/design/style.md` still says “one icon set: Lucide”. Emoji still used as UI icons in side games, admin, game symbols and a few editor spots.
- Language pass: texts from step 3.7 on are English only (nl/de/ro hold the English words); steps 2.1–3.6 have real translations to review. Game settings part names are English in every language. Unused texts (`openRoomLabel`, `codeCopied`, `copyCodeLabel`, old shell texts) and the old `.app-logo-*` / `.app-navigation*` rules go in the same pass.

## 3. Not compared with their boards yet

KeySignIn, PatchDesktop, PatchPhone, LookChar, FbPanel; JoinPhoneTaken, …Asking, …Linked; LobbyTv30 / 120, LobbyHost30, LobbyHostPhonePlayers, LobbyPhoneClean, LobbyPhoneGames; HostClose, HostBar, HostPhoneGame, HostPhoneImport; DockChat, DockGifs, DockPicture, DockMic, DockLanguage, Rm_break*; QTv_text with answers, QTv_drawing, QTv_drawing40; SPhone_duelist (the phone of a duelist), SPhone_route and SPhone_teams saved states, the vote with a choice made; RTv_cards with a drawing or upload or as a timed show; RPhone_celebrate; SceneCanvasPicture, MinigameGraph, GraphLibraryEdit, MinigameSpec; DlgWheelTest, DlgVersionsBack, DlgTeamsAdd; challenges in their states.

Not checked at all: a real phone; 40 players in a question round; more than 9 players on a phone's scoreboard; the team game, minigames, drawing and picture games of the 15 built-in styles as before | after sheets (they ran, nobody looked).

## 4. Tests

**Failing**
- `look.spec` › Didot: a scene's own title font does not reach the phone's question (the server sends the scene's look; where the phone drops it is not found).
- `scene-media.spec` › *a song goes on the game's playlist…* (“Advanced mix” order): settle with the mixer (6.5).
- `minigame-tryout.spec` › *every hosted minigame opens…*: *Pass the pencil* ends 9 px under the dock on a 320 × 568 phone; the games after it were not reached.
- `arcade.spec` › *a guest opens a lobby…* (times out) and *Arcade publishes the full game catalog…* (no 8-ball scores): fail on the last commit too (checked 9 Dec); not looked into.
- `languages.spec` › *the editor's frame in Dutch*: the Help dialog's tabs and headings are English only since it was rebuilt (the test expects “Sneltoetsen”): with the language pass.
- The chart list test (decision 12).

**Flaky**: `editor` › *right-clicking a Scene editor row…* and *right-clicking a scene or an arrow…* (the host page does not load late in long runs; both pass alone); `scene-text` › answer rotation in long runs; the owner sign-in limit in long runs (`hosting.spec` first test).

**Not run since the latest changes**: the other minigame files, network, show, roles, the phone project.

## 5. Housekeeping

- The dev database may be behind the migrations (`games.authorPersonId`, `device_logs` were missing on 2 Dec): run the project's migrate command on it when you choose.
- An old check server from 2 December still listens on port 3002 (process 2677).
- Stopped browser test runs and check copies leave databases (`network_e2e_…_test`, `design_check_…_test`) in the test PostgreSQL; they can be dropped.
