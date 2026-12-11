# Open points (redesign)

The one list of what is still open: decisions, things not built, tests that fail, housekeeping. What is built is in BUILD_PLAN.md (the step tables); where a built screen differs from its board on purpose is in [DIFFERENCES.md](DIFFERENCES.md). When a point is done, delete it here (no strike-through, no “done”).

Cleaned up 9 December 2026: the per-board working list (`screenshots/design-compare/OPEN.md`) is merged in here, and everything finished, handed over or only a test-run log is gone. The comparison pictures and scripts are still in `screenshots/design-compare/` (not in git).

## 1. Decisions for the owner

None open. The owner answered all 17 on 11 December 2026; the lasting rules are in BUILD_PLAN.md (*Owner's decisions*), the work they started is in the sections below.

**To build from the 11 December answers**
- **Studio games made on 8–9 December** (decision 2): migrate them to the boards' answer shapes and flat tiles, with a migration and a test that opens them before and after.
- **KLIPY GIFs** (decision 3): server side behind `KLIPY_API_KEY`; the GIF button stays hidden while the key is missing. The owner gets the key and checks the terms.
- **Break icon** (decision 4): the board's cigarette for new games only; existing games keep theirs.
- **Menu** (decision 5): the dock's first item is *Menu* in the lobby too.
- **Any minigame alone or as a challenge** (decision 6): with step 5, after the game kit frame.
- **Your own awards** (decision 7): an optional award kind in the game file with a default; AI instructions and the text import updated.
- **Foundation details** (decision 8, board 00): match the board on all of them (toast 44 px, undo pie, warning toast ✕, locked switch in full accent, list rows 52 px, grey list-row icon, switch rows, avatar colours by position, phone sheet tabs wrap, key chip 26 px, •••, `/?components` hex captions, cover corner icon) except where a style test or accessibility rule says otherwise; those go in DIFFERENCES.md.
- **ActionMenu** (decision 9): the board's caret and the grow-from-corner motion, in phase 1.
- **Chart list test** (decision 10): keep `dataKey`, `sourceSeries`, `sourceUrl`, `stored` if the editor uses them and update the test; otherwise stop returning them.
- **`npm run dev` proxy** (decision 11): `headers: { host }` on the proxy in apps/web/vite.config.ts.
- **Comparison scripts** (decision 12): move them into `scripts/design/`, with no secrets or generated state in git.
- **Host controls** (decision 14): *Show scores first* and *Show scores on screen now*; the host can insert a scoreboard step by hand.
- **Owner bar avatar** (decision 15): the person's initial; the host menu learns the signed-in person's name.

## 2. Not built yet

**Steps not started**: 5.1–5.5 minigames · 6.5 mixer and 7.8 mixer in the editor · 6.6 *Your words* as its own panel (Rm_words) · 8.1–8.3 arcade · 8.5 tryout bar · 9.x admin, patch notes, feedback, and the owner bar.

**Test bench (8.4)**
- Not checked on a real phone or a small laptop screen yet (the stacked layout under 900 px was only seen in the browser tests).

**Host controls (6.3)**
- The board's *Show scores first* and *Show scores on screen now* are left out (DIFFERENCES.md §16); add them when the scoreboard step can be inserted by hand.
- No browser test of the new host screen on a phone width yet (the specs use the desktop host).

**Players and the room (steps 2–3)**
- Lobby phone: the dock has no *Chat*; no chips total. LobbyPhoneMore: the board's head (face, name, points, *Edit look*), *During the game* and *Side games* tiles, wide language and *Leave room* buttons.
- Dock sheets: the menu's line “Side games pause while a round needs you.”; Players without search, *Challenge* per row and the team · points line; the lobby's Scores sheet is empty; *Leave* is still a dialog, not a sheet. React's *Recent* and *This game's own* groups: built in 3.4, but the board check says missing: check.
- Chat: photos go to the whole room only; the GIF button waits for the KLIPY key (point 3). The host's chat keeps the old list.
- *About this round* in minigames and duels: still the (i) popover (their own head lines come with step 5).
- Side games: the games' own layouts (play area in the middle, bet row and buttons pinned at the bottom, result pill), Side_packs, Side_reveal, Side_board, Side_wallet, Side_paused.
- Challenges: the new-challenge form's board layout (faces for Who, 3-column game grid, settings card, the send button pinned).

**Host (step 6)**
- Host page on a phone (HostPhone): the game cards are tall cards under each other (board: a cover on the left, the text on the right) and the filters wrap (board: one row that scrolls); the cover fonts per game (Fredoka, Oswald…) are not there. Chip names differ slightly.
- The avatar in the owner bar shows O (owner) or E (editor), not the person's initial: the host menu does not know the signed-in person's name.

**Editor (step 7)**
- Music tab: *Volume in this scene* and *Edit the game playlist…* come with the mixer (6.5, 7.8); *Advanced mix* stays until then.
- Media: “Uses 0.2 MB of your 1.7 GB left” in the save dialog.

**Everywhere**
- Board icons: still to do in Game settings parts, Look parts, host and room screens and the phone dock; `docs/design/style.md` still says “one icon set: Lucide”. Emoji still used as UI icons in side games, admin, game symbols and a few editor spots.
- Language pass: texts from step 3.7 on are English only (nl/de/ro hold the English words); steps 2.1–3.6 have real translations to review. Game settings part names are English in every language. Unused texts (`openRoomLabel`, `codeCopied`, `copyCodeLabel`, old shell texts) and the old `.app-logo-*` / `.app-navigation*` rules go in the same pass.

## 3. Not compared with their boards yet

KeySignIn, PatchDesktop, PatchPhone, LookChar, FbPanel; JoinPhoneTaken, …Asking, …Linked; LobbyTv30 / 120, LobbyHost30, LobbyHostPhonePlayers, LobbyPhoneClean, LobbyPhoneGames; HostClose, HostBar, HostPhoneGame, HostPhoneImport; DockChat, DockGifs, DockPicture, DockMic, DockLanguage, Rm_break*; SPhone_duelist (the phone of a duelist), SPhone_route and SPhone_teams saved states, the vote with a choice made; RTv_cards with a drawing or upload or as a timed show; SceneCanvasPicture, MinigameGraph, GraphLibraryEdit, MinigameSpec; DlgWheelTest, DlgVersionsBack, DlgTeamsAdd; challenges in their states.

Not checked at all: a real phone; the team game, minigames, drawing and picture games of the 15 built-in styles as before | after sheets (they ran, nobody looked).

## 4. Tests

**Failing**
- `look.spec` › Didot: a scene's own title font does not reach the phone's question (the server sends the scene's look; where the phone drops it is not found).
- `scene-media.spec` › *a song goes on the game's playlist…* (“Advanced mix” order): settle with the mixer (6.5).
- `minigame-tryout.spec` › *every hosted minigame opens…*: *Pass the pencil* ends 9 px under the dock on a 320 × 568 phone; the games after it were not reached.
- `arcade.spec` › *a guest opens a lobby…* (times out) and *Arcade publishes the full game catalog…* (no 8-ball scores): fail on the last commit too (checked 9 Dec); not looked into.
- `languages.spec` › *the editor's frame in Dutch*: the Help dialog's tabs and headings are English only since it was rebuilt (the test expects “Sneltoetsen”): with the language pass.
- The chart list test (decision 10).

**Flaky**: `editor` › *right-clicking a Scene editor row…* and *right-clicking a scene or an arrow…* (the host page does not load late in long runs; both pass alone); `scene-text` › answer rotation in long runs; the owner sign-in limit in long runs (`hosting.spec` first test).

**Not run since the latest changes**: the other minigame files, roles; the phone project ran only question-stage, round-extras and connection-states (10 Dec).

## 5. Housekeeping

- The dev database may be behind the migrations (`games.authorPersonId`, `device_logs` were missing on 2 Dec): run the project's migrate command on it when you choose.
- An old check server from 2 December still listens on port 3002 (process 2677).
- Stopped browser test runs and check copies leave databases (`network_e2e_…_test`, `design_check_…_test`) in the test PostgreSQL; they can be dropped.
