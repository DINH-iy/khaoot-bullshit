# Open points (redesign)

Everything from the foundations check and steps 2.1–2.3 that is not settled yet, to go through later. Written 2 December 2026. Board images and comparisons are in `test-results/design-compare/` (not tracked; rerun to refresh).

## 1. Foundations (1.1–1.7): differences found, not fixed yet

Compared with board 00 (`Components`, `ComponentsDark`, `CompDialog`, `CompSheet`). Nothing below has been changed; each needs an OK or a "leave it".

| # | What | Board | App now |
|---|---|---|---|
| F1 | Toast height | 56 px in the image, but 44 px in its source (`UiToast.dc.html`): image and source disagree | 44 px |
| F2 | Undo countdown | a filling pie | a thin ring |
| F3 | Warning toast | no close button | has a ✕ |
| F4 | Locked switch (“Game”) | full accent | faded |
| F5 | List row height | 52 px | 56 px (taller line height) |
| F6 | List row icon square, default | neutral grey square, dark icon | light purple square, purple icon |
| F7 | Switch row | label and hint closer together | 3–4 px taller per row |
| F8 | Avatar stack colours | by position (orange, green, blue, pink, purple) | by name (the same person always the same colour) |
| F9 | Phone sheet tabs | wrap onto two lines | scroll sideways |
| F10 | Key chip on buttons (↵, A) | 26 px wide | 18 px wide |
| F11 | Icon-only ••• button | lighter dots | heavier dots |
| F12 | `/?components` page | hex values and captions under each card | names only, no captions (gallery only, not the components) |
| F13 | Cover corner icon | slightly thinner and fainter | slightly heavier |

### Motion (1.7): not everywhere yet

The shared Dropdown and Dialog grow from their opener, turn their chevron, and have reduced-motion versions (checked). These menus do not yet:

- **ActionMenu** (editor/controls/action-menu.tsx, 5 uses): still a ▾ text caret that does not turn, a menu icon that does not change to ✕, and no grow-from-corner.
- room-chrome.tsx, owner-nav.tsx, editor-shell.tsx, scene-palette.tsx, presence.tsx, inspector.tsx, scene-view.tsx, text-boxes.tsx, flow-view.tsx.

The plan moves these over with their own steps (6.x, 7.x, 9.x). Decide whether ActionMenu should be done now.

### Icons (1.2)

- Emoji still used as UI icons in a few places (e.g. admin/leaderboard.tsx award icons, side games, game symbols, some editor spots). The plan moves them with 1.5, 3.7 and 9.

## 2. “Nothing may break”: baseline and checks

- **Baselines of the built-in styles** (Party, Neon night, Pub quiz, Clean, Retro arcade, ASCII Terminal, Bright & playful, Gala, Space, Mars, Saturn, Neptune, Ocean, Christmas, Birthday) were missing. They are being made now **from the current state** (after 1.1–1.7, before the 2.1 and 2.2 changes) into `screenshots/redesign-baseline-presets/`: 65 of 120 done when this was written. They cannot show changes made before today.
- **Visible change on the stage since the baseline**: the 1.2 icon swap. The room header's flag/star/info icons, the lobby seat icons, the player count icon and the phone dock icons went from filled to Lucide outline. Everything else was run-to-run noise (room-code and timer masks, shuffled ordering rounds). Needs your OK as intended.
- **Not run yet** (they share the test server with the baseline run, so they wait for it):
  - a fresh custom-look run of the current code and `node scripts/design/compare-baseline.mjs` against the baseline;
  - the browser tests touched by 2.1 and 2.2: `reclaim`, `side-games`, `device-logs`, `scene-media`, and the 52 join steps renamed from “Join room” to “Join”;
  - `npm run check`.
- The comparison scripts used for 2.1 and 2.2 (board colours laid over the app, stubbed room data, the 47 px status-bar offset) live only in the session's scratch folder. Decide whether to add them to `scripts/design/` so every step can rerun them.

## 3. Step 2.1 (join screen): OK'd, with these named differences

Accepted with the OK; listed so they can be revisited.

- Colours stay the site's look, then the room's game look (your choice). Sizes follow the look's text size; corners never rounder than the look's.
- No “hosted by …”: the server has no host name.
- Name limit stays 40 (shown /40); the board shows /20. Could limit new names to 20.
- “Take over my seat” stays under Join once the room is known (the canvas has no way in to the seat screens).
- The local owner sign-in button stays (self-hosted only).
- Default game texts changed: “Join room” → “Join”, wrong-code text → “No open room has that code. Check the big screen.” Games with their own text keep it.
- The join previews in Look & feel and Admin → Join screen still show the old card (planned for 7.5 and 9.3).

## 4. Step 2.2 (key and seat pages): accepted (“continue”), with these named differences

- “Question 6” on the seat page is “Game in progress” / “In the lobby” (flows branch; no question number).
- No “the host will be asked to approve” note on the seat page.
- “Left N min ago” is kept in server memory (capped); unknown after a restart.
- The welcome card and Save as picture use the look's accent instead of the board's purple; the shown-once warning is an amber mix on the look's surface.

## 5. Step 2.3 (look builder): built, named differences

Side-by-sides: `LookChar`, `LookColour`, `LookHat`, `LookPhoto`, `LookPhotoSending`, `LookDraw` (`-neutral.png` = board colours, 10–21 %; without = the room's look).

- The character is the app's own drawing (Avatar), not the board's simplified shapes; the option names are the app's (e.g. its own hat names).
- Colours come from the room's look (as everywhere on phones).
- The eraser is kept (not on the board), as an icon at the end of the size row.
- Undo / “Start over” keep the drawing pad's own words (the board says “Clear”); “Start over” is a game text.
- While a photo is sent, the tabs, Cancel and Save are disabled (shown faded); the board shows them normal.
- In rooms where looks are used at once (room setting off): no Cancel and no Save on top, only Done at the bottom.
- With no photo yet, the Photo tab's circle shows the character (the board shows a sample photo).
- On a laptop the builder is a 440-wide full-height column over the room (the board is phone only).

## 6. Dev setup (found while checking 2.3)

- **The dev database is behind the code's migrations**: `games.authorPersonId` and the `device_logs` table are missing, so the host menu fails on `npm run dev` (500). Not touched: needs `npm run db:migrate` (or the project's own command) on your dev database when you choose.
- **Same-origin GET requests are rejected in dev** (`ORIGIN_REJECTED`, e.g. `/api/people/me`): the Vite proxy (`'/api': 'http://127.0.0.1:3001'`) rewrites the Host header to 127.0.0.1:3001, and a GET without an Origin header then fails the server's origin check. Probably existed before; check whether it affects you in daily use.
- For the 2.3 check I started a throwaway copy (own temporary database, ports 3002 / 5174, temporary `scripts/design/.tmp-vite-check.config.mjs`); it is removed again when the checks are done.

## 7. Step 3.1 (lobby phone): built, named differences

Side-by-sides: `LobbyPhone`, `LobbyPhoneClean` in `test-results/design-compare/` (real room on the check copy; the game's style).

- The header line (“Room KX7-Q2M · ● Connected”) is not changed yet: the phone still shows the brand, game title, room and the status button. Belongs with the dock (3.2) or the room chrome (4.6).
- The bottom dock (More, Scores, React, Chat, Sounds) is 3.2; today's two round buttons stay until then.
- The incoming challenge card stays as today's alert at the top of the screen (not inline under the games) until 3.8.
- “All N games” counts the 4 side games the app has (slots, blackjack, roulette, heads or tails); the board's 11 includes minigames, which come with 3.7.
- Quick picks come from this phone's own history (stored on the phone), not the person's history on the server. Games never played say “Not played yet”.
- Faces and the big picture are the players' own characters (or photo), not coloured letter circles.
- Game names are the app's (“Slot machine”; the board says “Slots”).
- Default text changed: “You’re in!” → “You’re in, {name}!” (en/nl/de/ro). Games that wrote their own text keep it; the Texts panel now explains {name}.

## 8. Found while testing (2.1–3.1)

- **Fixed:** a game's own join heading (e.g. “Welcome to quiz night”) was replaced by “You’re joining …” when the code came from a QR link; now the game's own heading wins (look.spec).
- **Test changed:** device-logs used a room code without a room; since 2.1 a code without an open room is said at once, without asking the server to join, so the test now stubs an open room.
- **Flaky with 4 workers:** several host-menu tests hit “Too many attempts” (sign-in rate limit) when run in parallel; reran with one worker.
- **scene-media “Advanced mix” order** (first clip “Scene theme.wav” instead of “Quiz loop”): not from the redesign steps as far as I can see; see the one-worker rerun result below.

## 9. Step 3.2 (dock): built, named differences

Side-by-sides: `DockRound`, `DockBetween` (real game on the check copy; game style).

- Break uses the game's phone-menu icon for “break”, which is a pause icon by default; the board shows a cigarette (DESIGN.md: “🚬 Smoke break by default”). Changing the default icon would change existing games: decide.
- “Sounds” in the lobby opens the React sheet (which holds the sounds); the separate soundboard sheet comes with 3.3.
- The first item is “More” in the lobby (LobbyPhone) and “Menu” in the game (DockRound, DockBetween), as on the boards; the boards disagree with each other, so pick one.
- The rest of those screens (the question layout, “Eyes on the screen”, the header) is 4.1 / 4.6.

## 10. Step 3.3 (dock sheets): built, named differences

Side-by-sides: `DockMenu`, `DockSettings`, `DockLanguage`, `DockMic` (real game on the check copy; game style). Not compared yet: DockPlayers, DockScores, DockLeave, DockSounds.

- **Players**: team and points under each name are in; the search field (past 12), the Challenge button per player and “and 31 more” are not (Challenge comes with 3.8; search could reuse the host list rule from 1.4).
- **Scores**: “you” highlighted/pinned is not done here; the scoreboard is the game's own component (4.5).
- **Leave** stays the existing confirmation dialog (“Leave the room?” with Stay), not a sheet with the points line.
- **Soundboard**: the React sheet's existing Sounds tab; the board's 2-column sound grid with emoji is not restyled.
- **Language**: the sheet keeps its title “Language on this phone” (the board says “Language”); no flags (emoji flags would be UI icons).
- **Test my microphone** is only offered in the lobby (as before; the board shows it during a round). The test now starts listening as soon as it opens.
- **Bigger text** enlarges the whole round area on this phone (CSS zoom 1.15), not only questions and answers.
- **Effects** off sets the screen effect to “plain”; on brings back the chosen one (confetti by default).
- The “you” card shows place and points only when scores are shown to players, and only once there are points.
- Menu tile names: “Scores”, “Players” are new short labels; the sheets keep the game's own titles (“Scoreboard”, “Players · N”).
- Removed: the fixed blue and green colours of the old This phone/Language buttons (not from the game's style).

## 11. Step 3.4 (React): built, named differences

Side-by-side: `DockReact`.

- The sheet keeps the game's own title (“Send a reaction”, a game text); the board says “React”.
- The count line scrolls with the list instead of being pinned under it.
- Recent keeps only the standard reactions (the game's own ones differ per game), newest first, up to 3 shown.
- The recent row also counts towards nothing on the server; it is a convenience on this phone.

## 12. Step 3.5 (chat): partly built

- **GIFs from KLIPY are not built.** They need a KLIPY API key (in .env, never in the browser: the server would search for the phone) and a check of KLIPY's API and terms; I could not test without a key. Decide whether to get a key.
- The chat's own layout is still the old one (channels, list, input); the DockChat board's composer, bubbles and layout are not applied. DockPicture (the viewer) and DockGifs are not compared.
- Photos go to the whole room only (not team or private chat).
- Photos are kept in the server's memory with the chat (as the chat is), capped at 16 per room and 64 MB in total; a server restart forgets them, like the chat.
- A photo message has no text, so “Show on final scoreboard” is refused for it.
- Rate limit: 3 photos per player per minute (plus the chat's own limits).

## 13. Browser test run after 3.3 (two workers)

36 passed, 8 failed. Fixed since: the dock's React button name (axe: visible “React” must be in the name; 4 tests), the menu tile “Players” (room-features), Speed run's arrows under the taller dock on a 320 × 568 phone (board 50svh on short screens), device log names without hidden key chips. Still open: look.spec (scene heading font Didot not applied on the phone, probably not from the redesign), scene-media “Advanced mix” order (probably not from the redesign), group-five (timed out opening This phone; rerun pending).

## 14. Step 3.6 (break, About this round)

- Break: the tile shows the game's break mark (the text in Look → Texts, 🚬 by default), not the board's Lucide cigarette; the game's own text “Back in a moment.” stays (the board says “Back soon.”). Rm_breakHost and Rm_breakTv are not compared (host phone and shared screen).
- **About this round** (Rm_about: tap the round name → sheet with the cover, “Round 6 of 12 · Minigame”, the description and rows Time / Scoring / Playing / Connection) is not built: today it is the (i) popover with the same facts. It needs the new round header (4.1 / 5.1) and a round number the flow does not have; do it with 5.1.

## 15. Texts: English only from step 3.7

On request, new texts from 3.7 on are written in English only; nl/de/ro hold the same English words (so the completeness test and types stay happy) until the planned language pass. Steps 2.1–3.6 still have real nl/de/ro texts (written before this decision); they will be reviewed in that pass too.

## 16. Step 3.7 (side games): partly built

Side-by-side: `LobbyPhoneGames`.

- **★ “Minigames · 19”** (any minigame alone or as a challenge, NEW) is not in the list: it needs the any-minigame-solo / any-minigame-challenge feature (server and screens; FEATURES.md). Big piece of work: decide when.
- **Prediction** (on the board) is not a side game the app has.
- Heads or tails is tagged Solo · Chips (the board also says Against someone: as a challenge it is in the challenge list, not here).
- Head-to-head rows open the challenges sheet; they do not preselect that game yet (3.8). Their names are English (from the contracts).
- The sheet keeps its title “Side games” without the count, the (i) button and the chip pill on their own row above the list (the board has the chips next to the title).
- An open side game is now a full page (Side_slots, Side_coin compared: the bar matches). **The games' own layouts are not redone**: on the boards the play area is in the middle (big reels / green table / big coin) and the bet row plus the main buttons are pinned at the bottom (SPIN · 10, Hit / Stand / Double, Heads / Tails), with the result as a pill above. Also not done: Side_packs, Side_reveal, Side_board, Side_wallet (the (i) as a page), Side_paused (the paused bar).
- The side game page has an (i) and a close button in its bar (the board shows only the chips).
- The leaderboard row has no mode tags.

## 17. Step 3.8 (challenges): partly built

- The new challenge form keeps its old layout: the board has a row of faces for Who, a 3-column game grid, a settings card (First to 1/2/3 as buttons, Stake with − / +) and “Send challenge to Mila” pinned at the bottom.
- **★ Any minigame as a challenge** (“Minigame” in the game grid) is not built (server + screens; see 3.7).
- The list of games to challenge with (the old “Games” section on the hub) is gone from the hub, as on the board; games are picked in the new challenge form or from the side games list.
- Not compared yet with the board (needs a room with challenges in several states).

## 18. Browser tests after 3.8 (one worker)

- side-games, roulette-menu, heads-or-tails, room-features, hosting: pass (19 passed). Fixed on the way: the menu helper (`openPhoneMenu`) matched the join screen's “More options” as the open menu (now exact), Speed run's arrows on a 320 × 568 phone (the dock sits 12 px from the edge on short screens instead of changing the board).
- **minigame-tryout fails on Brick Rally, not from the redesign:** `brick-rally` is now in `MINIGAME_KEYS`, but the test's `playSurface` map has no entry for it (TypeError reading `_frame`). The spec is apparently not typechecked (the `Record` type would catch it). Needs Brick Rally's play-area selector added by whoever made it a hosted minigame.
- Still to run: `npm run check`, the full set of specs touched (look, scene-media failures are logged above as probably unrelated), and the stage baseline comparison (custom look + the 16 built-in styles) against the current code.

## 19. Step 4.1 (question stages): decisions needed before building

Boards read: QPhone_tiles, QPhone_tilesSaved, QPhone_tiles3 (and the list of 17 phone + 9 shared-screen boards on page 17). Two parts of these boards change **how existing games play**, so they wait for you (rule one):

1. **Tap = saved.** On the boards a tile saves the answer at once (no *Save answer* button) and a bar says “Answer saved! · 7 of 9 answered · you can still change it”. Today every choice question needs *Save answer*. Options: (a) tap saves for every game; (b) a game/room setting “Save on tap” with today's behaviour as the default; (c) keep the button and only restyle. 12 browser test files answer through *Save answer* and would need updating for (a).
2. **Tiles or list by answer count.** The boards pick the layout from the number of answers (2–4 tiles 2×2, 3 full-width, 5–6 tiles in 3 rows, 7–12 a list). Today the author chooses *tiles* or *list* per question (`input.layout`). Options: (a) follow the boards for every game (overrides authors' choice); (b) only when the author left the layout on its default; (c) keep the author's choice.
3. **“Question 4 of 8”** in the header: the flow has no question numbers (routes branch); the header could show the game's title and the time instead.

Not started yet: the header line with the time bar, the shared-screen layouts (QTv_*), writing / order / number / drawing / upload phones, time's up, team captain rounds (4.2 needs server work).

## 20. Step 4.6 (loading and errors): started

- Done: the page loader (StLoader); *This page did not load* (StFailed, side-by-side `StFailed.png`) on a shared StatePage. Its detail line shows the error text shortened + the time and a copy icon (the board: “ERR 503 · 14:02:11 · Copy details” as text).
- **Room closed (StRoomGone)** is a flow change: today a phone whose room closed goes straight back to the join screen; the board shows a page “This room is closed · The host ended Friday Night Chaos. You came 2nd with 3,110 points.” with *Join another game* and *See the final scores*. Decide whether phones should stay on such a page.
- Not done: StSlow (loading slowly), StFailed / StFailedDesktop (page did not load), StNotFound, StDenied (seat taken on another phone), StOffline (no connection in a round), toasts on phone and desktop, StSkeleton (host menu skeleton), StTv (shared screen keeps code + QR while reconnecting, ★).

## 21. Stage check after 3.8 (custom look, all 8 built-in games)

`screenshots/redesign-after-3.8` against `screenshots/redesign-baseline`; side-by-sides in `test-results/baseline-3.8/` (before | after | difference). 240 of 288 shots differ:
- **Phones:** intended (join screen 2.1, lobby 3.1, dock 3.2 on every phone shot).
- **Shared screen:** at most 1.4 %: the dashed room code (1.6), the outline icons (1.2: room header info icon, seat icons, Scores trophy) and run-to-run noise (shuffled doors, ordering rounds). Nothing else on the stage changed.
- The 15 built-in styles' new baselines (`screenshots/redesign-baseline-presets`) were taken before 2.1; a comparison run for them is not done yet (about an hour).

## 22. Where the build stands (end of this session)

- Done or partly done: 2.1–2.3, 3.1–3.8 (3.5, 3.7, 3.8 partly), 4.6 (loader, did not load). Each step's entry in BUILD_PLAN.md says what is in; this file says what is not.
- Waiting for your decisions: 4.1 (tap = saved, tiles by answer count), 4.6 (room closed page, seat taken page), 3.5 (KLIPY key), 3.2 (break icon default), the “More/Menu” name.
- Next to build (no game-style decisions): **6.1 host menu** (boards Host, HostNoSel, HostBar, HostClose, HostGames, HostNew, HostImport, HostPhone; today's menu was screenshotted as `test-results/design-compare/Host-app.png`). It is a big rebuild: the owner bar (Host · Games · Editor · Admin as one segmented control, Join as a player, language, avatar), open rooms as two cards a row with the code large and Return to room, “Choose a game” with search and category filters, game cards with a cover in the game's own colours and answer-colour stripes, Your games / Built-in games sections.
- The check copy of the app (ports 3002/5174, throwaway database) and the comparison scripts live in the session's scratch folder; `scripts/design/.tmp-vite-check.config.mjs` is the only temporary file in the repo and can be deleted.
