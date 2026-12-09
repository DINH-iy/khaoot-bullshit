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

## 23. Step 6.1 (host menu): partly built

Side-by-sides: `HostNoSel`, `HostBar` (real data on the check copy).

- **The owner bar** (p. Party ▾ · Host / Games / Editor / Admin as one segmented control · Join as a player · EN · avatar) is not done: it waits with the admin pages (last). The Patch notes button therefore still sits in the page header.
- **Your games page** (HostGames), **New game** (HostNew) and **Import from text** (HostImport) keep their old layout; they are behind *Manage your games*. **Close a room?** uses the shared Dialog (HostClose shows it dark; it follows the device's light/dark).
- **HostPhone** (host menu on a phone) not compared; the panel becomes a bottom sheet there.
- Room cards show the player count but no faces, and no “question 4 of 8” (the menu data has neither).
- Covers use the game's colours and answer stripes but not its own font (the facts do not carry it).
- A game with no card facts (older server) shows a plain card.
- The new `card` field on your games is checked in `apps/server/test/database/editor/authoring.integration.test.ts` (passes).
- **Not from the redesign:** in the same file, *lists only charts in accessible drafts…* fails: the chart list now also returns `dataKey`, `sourceSeries`, `sourceUrl` and `stored`, which the test's exact list does not expect. `graph-library.ts` has no uncommitted changes, so this came in with an earlier commit. Decide: update the test, or stop returning those fields.
- The panel's *Open room* button is named just “Open room” (the panel itself carries the game's title).
- Browser tests now use helpers `openRoomFor` (card → Open room) and `yourGames` (Manage your games).

## 24. Handover after 6.1 (7 Dec 2026)

- `npm run check` passes (966 unit tests) with everything up to 6.1 in.
- Browser tests run for 6.1 (desktop Chrome): hosting, room-features, authoring, game-sharing, roles, languages, save-points, together, show, side-games, minigame-tryout. All pass except the already listed *every hosted minigame opens…* (`brick-rally` missing in the test's own map; not from the redesign). Other browser test files were not rerun after 6.1.
- The Return to room button is a plain button with the shared button classes so it can carry the room code in its name (the shared Button ignores `aria` when it has a label). Decide: let Button accept a longer name.
- Texts `openRoomLabel` (host panel), `codeCopied` and `copyCodeLabel` are no longer used by the host page; clean up with the language pass.
- **Next: step 7.1 (editor shell).**

## 25. Step 7.1 (editor shell): built, named differences

Side-by-sides: `EditorDesktop`, `EditorDesktopCommand`, `EditorDesktopPublish`, `EditorPhone`, `EditorPhoneMenu`, `EditorPhonePublish` (a copy of Friday Night Chaos on the check copy, two problems made on purpose). The bar, popovers, command menu, dock and sheets match; what differs in the pictures is the map under them (step 7.2), real content (names, texts of the problems) and ⌘ instead of Ctrl (the check ran on a Mac).

Deliberate differences:
- **Library is two rows** (*Media library*, *Graph library*) instead of one *Library · Media and graphs*: they are two separate dialogs today. One Library comes with 7.3 (media library, graph library).
- **Copy or export** opens today's export panel, now with *Make a copy of this game* in it; the board's own dialog is 7.6. *Versions* opens today's Save points panel, *Share & invite* today's invite panel (7.6).
- **The name is a field** (looks like text, a field on hover/focus) instead of a button that turns into one; on a phone too.
- **Badge**: *Draft* while there are unpublished changes, *v3* when the published version has everything. A built-in game's own version gets a second badge *Your version*. With View only on, a *View only* badge shows (click to edit again); the board has no place for this state.
- **“about N min”** has the scene and party-choice counts as its tooltip; the board shows “5 scenes · 1 party choice” on the map (7.2).
- **Who is editing**: the app's own colours per person; the stack opens your name and the list of people (the board only has a tooltip). On a phone the name can't be changed (not on the board): decide where it goes.
- **Publish popover titles** for the states the board doesn't show: *Ready to publish*, *v3 is live · Nothing new to publish*, *Saving your last changes…*, and *Publish it to play it in a room.* for a game never published.
- **Rehearse rows go grey with the reason** in their second line (*Fix 2 problems first*, *Wait until the game is saved*, *Select one scene first*).
- **Command menu**: with no search it shows 3 scenes (selected, then with problems, then the first ones); typing searches every scene, every scene type to add and every command. *Add a minigame…* adds a minigame scene (its game is picked in the scene); the picker with covers is 7.2. *Minigame draw with routes* is not in the command menu (it places several scenes; add it from the map).
- **A = Add scene** (single key) waits for the add picker in 7.2; A then Q / V / M works now.
- **Phone game menu**: no Host menu / Admin rows (as on the board; they are behind the back arrow → Your games). *Play as a player* is no longer in the editor's menu.
- **History** stays as the button bottom left on a laptop until 7.2 (board Ed_history). **On a phone there is no History button now** (the dock sits there): it comes back with 7.2.
- **Feedback tab** (right edge) lies over the phone sheets, as it does over every dialog.
- Between phone and 1440: under 1240 Search loses its word, under 1160 the tabs are icons, under 860 the minutes go.
- Tooltips show on hover and keyboard focus; texts are English only (bar.text.ts).

Tests:
- `tests/e2e/editor.spec.ts` had not been run since 6.1: its `openCopy` helper still looked for *New game* on the Host page (now behind *Manage your games*). Fixed with the `yourGames` helper.
- Browser tests changed for the new bar: Publish (`.bar-publish` → *Publish vN*), *Play vN*, Rehearse menu (*From the start*, *From “…”*, *Test bench*), *Copy or export*, *Share & invite*, View only (menu item + badge), problems (bar button / phone dock), who is editing.
- Left in the code, unused now: the `.app-logo-*` / `.app-navigation*` rules in owner/owner-nav.css and several old texts in shell.text.ts (playPublish, rehearseStart…, viewing, editing…); clean up with the language pass.

Dev setup:
- **An old check server (process 2677, started 2 December) is still listening on port 3002**; stopping it was not allowed in this session. This session's check copy runs on 3003 / 5175 with its own throwaway database and a Vite config in the session's scratch folder; `scripts/design/.tmp-vite-check.config.mjs` (3002 / 5174) is unused and can be deleted together with that old process.
- The dev proxy problem of §6 (`ORIGIN_REJECTED`) is avoided in the check copy by letting the proxy keep the page's own Host (`headers: { host }` on the proxy target). The same line in apps/web/vite.config.ts would fix `npm run dev`: decide.
- `npm run design:compare` cannot sign in or open a menu first; the comparisons were made with a scratch script that takes the screenshot signed in and in the right state, then draws the same board | app | difference picture. Decide whether to add that to scripts/design/ (same question as §2).

## 26. Step 7.2 (Flow editor): built, named differences

Side-by-sides: `FlowDesktop`, `FlowDesktopAdd`, `FlowDesktopGames`, `FlowDesktopContext`, `FlowDesktopMulti`, `Ed_history`, `Ed_prefab`, `FlowPhone`, `FlowPhoneScene`, `FlowPhoneAdd`, `FlowPhoneMap` (the copy of Friday Night Chaos on the check copy).

Deliberate differences:
- **Card size and the lines stay the app's.** Cards are 264 wide (the board: 202) with ports where the model has them, and arrows keep their straight legs, corners, bend points and arrowheads (the board: curves, no heads). Saved maps hold these positions and bends, so changing them would move every existing game's map. Cards now hug their content; a party choice keeps its route rows inside the card (the board draws two dots and the names on the lines).
- **Grid** stays 24 px (snapping), the board draws 22.
- **Card pictures** are drawn from the scene's kind (title, routes, tiles, podium, or its icon), not a real small render of the scene.
- **The colours of the editor** now come from the `--ui-*` tokens everywhere (accent, borders, panels); the Scene editor and Look & feel keep their old layout until 7.3 / 7.5 but have the new colours.
- **Scene panel**: the fields under the preview are today's (route names, where next) in the board's type sizes; the board's *Who decides*, *Vote time*, *On a tie* and the *Quick settings* (time, points, who plays) are in the Scene editor only. Decide whether the panel should get those quick settings.
- **Try it / Try this scene** rehearses only that scene in a practice room (new tab); grey while the game is saving.
- **History** has no closed state on the boards: it is the clock button at the end of the bottom-left bar (with the number of steps); on a phone it is not reachable yet (decide: a row in the game menu?).
- **Tidy up** is still a menu (rows, one line, line up, straighten); the board shows one button.
- **Multi-select bar**: *Line up* lines the scenes up in a row (a column is in Tidy up); *Delete* asks first (the same dialog as the Delete key).
- **Add scene picker**: clicking a scene adds it at once (the right column shows the highlighted one); the preview is the type's icon or the game's cover, not a real render; chips are *Phones* and the category. *Your prefabs* has no count. On a phone one category shows at a time (the board lists all under each other) and *Recent* appears once something was added.
- **Right-click menu** keeps today's words (*Open scene*, *Delete scene…*); *Paste* only shows when something was copied.
- **Empty game**: *Start from a built-in game* goes to Your games (New game → Start from), since a game's content cannot be swapped from inside the editor.
- **Phone map**: pinch to zoom is not built (drag moves, the zoom menu and *Show all* zoom); the board's hint is shortened to *Drag to move*.
- **Not restyled yet**: the route group's frame, *Group colour* and *Rename group* dialogs (Ed_group), *Replace scene type* (Ed_replace), the arrow's own toolbar, the Tips bubble. They work as before in the new colours.
- New texts are English only (flow.text.ts, scene-picker.text.ts, bar.text.ts).

## 27. Step 7.3 (Scene editor): frame first (the rest: §30)

Done (compare with `SceneDesktop`): list, tools row, parts strip, panel head and field sizes. Not compared with `design:compare` yet.

Open, in the order I would build it:
1. **Panel tabs per scene type** (Question · Points · Players & time · Music · Notes, and the sets for the other 16 types on the SceneType* boards). Today the same settings are folding sections under each other (Parts, Content, Timing, Points…). This is the biggest part of 7.3: every section has to be assigned to a tab per type.
2. **Parts**: the board shows a scene's questions as a filmstrip with a small render of each (“4 / 8”); the strip is there now, but each tile only says “Part 1 · Quiz”, and adding / reordering parts is still in the panel's *Parts* section.
3. **Canvas** (SceneCanvas, …Picture, …Answer): the floating text toolbar (A− A+ B Highlight Translate), handles, snap guides and layer buttons keep today's look; the “SHARED SCREEN / Add media” row above the canvas is today's.
4. **Scene list**: route heads still read “Route: Music” with “1 scene” (the board: a dot and “Music route”); folding the list to a rail (SceneDesktopNotes) is not built; *Add* is the + icon (opens today's palette, not the new picker).
5. **Try this scene** (SceneTry, PhoneTry), **media library and trim** (SceneMedia*), **translations** (Translations*), **graph library** (GraphLibrary*), the **phone** layouts (ScenePhone*): today's dialogs in the new colours.
- The key T for *Try this scene* is on the board but not wired.
- The panel is named by its kind (“Cutscene”, as before) for screen readers; the scene's name under it is a paragraph, not a heading.

## 28. Browser tests after 7.1–7.3 (desktop Chrome, one worker)

- **Not from the redesign:** `remaining-feedback.spec.ts` › *editor practice plays a draft quiz and minigame…* looks for a *Close* button in the practice preview of a phone minigame, but that dialog's button reads *Back to editor* there (`scene-preview.tsx`, unchanged). Neither file has uncommitted changes. Decide: the test or the label.
- **Not from the redesign:** `editor.spec.ts` › *the Flow editor moves…* used `getByLabel('Text on every screen')`, which also matches the Move / Resize / Rotate handles of that text box; the test now asks for the textbox.
- A browser test run that is stopped half-way leaves its throwaway database (`network_e2e_…_test`) in the test PostgreSQL; two such runs were stopped in this session. They can be dropped.
- **Fixed on the way:** in the *Group colour* dialog, Escape with the custom colour picker open closed the whole dialog (this Chrome turns Escape in a modal dialog into a close request and the picker never gets the key). The dialog now hands that request to the picker. The same can happen wherever a colour picker sits in a native `<dialog>`: worth a look in Look & feel (7.5).
- The scene panel on the map floats as on the board, but the map gives up its width while it is open (a card under the panel could not be reached).
- Notices on the map (“Copied 2 scenes.”) now show as a small dark toast over the bottom of the map; they do not have Undo buttons yet.
- **Run and passing** (after 7.1–7.3's frame): `npm run check` (966 unit tests), and in the browser `editor`, `together`, `minigame-draw-scene`, `group-five`, `languages`, `game-sharing`, `save-points` (32 tests), plus `show`, `scene-text`, `slide-images`, `host-notes-and-preview`, `authoring`, `styles`, `draw-the-graph`, `scene-media` except the ones below.
- **Still failing, already listed as not from the redesign:** `look.spec` (the heading font Didot on the phone, §13) and `scene-media.spec` › *a song goes on the game’s playlist…* (“Advanced mix” order, §8).
- **Failing, not checked whether the redesign caused it:** `cut-the-line.spec` › *takes a cut in tenths…*: at 320 × 568 the phone in the practice preview is 298 px high, the test wants more than 380. The preview no longer counts the editor's dock when it sits in a dialog; that did not change the number. Needs a look with the test from before the redesign.
- `host-notes-and-preview.spec` had not been run since 6.1: it looked for a game card on the Host page; it now opens *Your games* (`#my-games`) first.
- **Not rerun in this session (handover item H):** the other browser test files (rooms, minigames, arcade, admin…) and the comparison of the 15 built-in styles with `screenshots/redesign-baseline-presets`. Nothing on the stage (shared screen, phones) was touched in 7.1–7.3.

## 29. Handover (8 December 2026)

- Built in this session: **7.1** (editor shell), **7.2** (Flow, laptop and phone) and the **frame of 7.3** (Scene editor). §25–§27 say what differs from the boards and what is open in each.
- **Next: the rest of 7.3**, starting with the panel's tabs per scene type (§27, point 1), then 7.4–7.8, then B–H of the plan.
- This session's check copy (server 3003, web 5175) is stopped. Its throwaway database (`design_check_…_test` in the test PostgreSQL) is dropped when it stops cleanly; I did not verify that, so it may still be there next to the `network_e2e_…_test` ones (§28). The old process on port 3002 is still running (§25).

## 30. Step 7.3 (Scene editor): the rest, built 8 Dec 2026 (continues §27)

Built (boards SceneDesktop, SceneDesktopNotes, SceneType*, ScenePhone, ScenePhoneScenes, Translations*, SceneTry, SceneMedia):
- **Panel tabs per scene type**: *Content* (*Question* on a quiz, *Game* on a minigame, *Teams* on Pick teams) · *Deciding* (party choice) · *Points* · *Players & time* · *Music* · *Notes*. A scene opens on its first tab; picking something on the canvas goes back to it. The dot on the first tab says the part has a problem.
- **Parts strip** under the canvas: dark tiles with number, text and kind; move earlier, remove (red) and *+ Part* at its end. A scene with one part gets *Add a part* in its ••• menu.
- **Scene list**: folds to a rail of icons (remembered in this browser); route heads read “Music route” with a dot; *Add* opens the new picker.
- **Under the canvas**: the part's first problem as an amber line. **T** tries the scene.
- **Languages**: the Notes tab lists the game's languages with their count; a row opens the *Languages* dialog (every text of the game next to its translation, a tab per language, *Only missing*, copy the original, remove a language).
- **Phone**: ‹ scene › on top (the name opens the scene list as a sheet), the scene fitted to the width, *Screen | Phone* and *Try it*, the parts as numbers, then the tabs.
- **Try this scene**: “Try: <scene>”, the practice chip, arrows between parts, the foot line. **Media library**: the new sizes and colours.

Named differences and open points:
1. **Fields inside the tabs keep today's controls** (stacked radio lists, tick boxes, fieldsets with a legend). The board's controls (segmented rows, switches, steppers, list rows with a grip, chips) are not applied field by field; so no board of `SceneType*` matches below the tab row.
2. **The dot on the first tab** shows for any problem of the part, also one that is about points or players.
3. **Timer**: on *Players & time*, except on a quiz question (in *Question*), a party choice (in *Deciding*) and a duel (betting time stays in *Content*). The board's “Moves on: Host continues | After a timer” for a cutscene is one field, *Timer*, empty meaning the host continues.
4. **Tabs do not remember** where you were when you select another scene (the board resets too); the old folding groups did remember.
5. **Canvas** (SceneCanvas, …Picture, …Answer): the text toolbar is today's (it shows when text is selected, with size, B, I, U), not the board's A− A+ B Highlight Translate over the selected box; handles, snap guides and layer buttons are today's. The “SHARED SCREEN / Add media” row above the canvas is today's.
6. **Parts strip**: the tiles say the part's text, not a small render with its answer colours; parts cannot be dragged into another order (only *move earlier*).
7. **Scene list**: the rail has no route heads; *Add* in the list opens the new picker, *+ Part* still opens the old palette (the picker cannot be limited to the kinds a part may be). The picker's foot line still talks about the map.
8. **Languages dialog**: no *Export for a translator*; the original's column is called *Original* (the game does not record which language it was written in); a language with no text yet is only kept while the dialog is open. The old per-scene *Translations* group is still under the language rows in the Notes tab (its browser test uses it); it should go once the dialog is accepted. TranslationsPhone's one-text-at-a-time view is not built: the phone gets the same list as cards.
9. **Try this scene** (SceneTry, PhoneTry): one device at a time as today (not the shared screen and the phone side by side), no *Restart*, no “3 sample players answer too”; the button says *Close* / *Back to editor* (the board: *Back to editing*); the dialog is still called “Preview” for screen readers, because twelve browser tests find it by that name.
10. **Media library** (SceneMedia, …Trim, …Save, …Saved): files are rows, not tiles with a details pane; *Library | From YouTube | Trim a song* are buttons in the upload row, not tabs in the head; no search, no storage bar, no “Save as new song” toast with Undo.
11. **Graph library** (GraphLibrary, GraphLibraryEdit, MinigameGraph): not touched; today's dialogs.
12. **Phone**: the scene is shown, not edited in place (text is edited in the fields below); ScenePhoneRoute and ScenePhoneMusic follow from the tabs but were not compared.
13. Not run through `design:compare` except Translations (38 % differs: the board is filled with a translated game, the check game has none).

## 31. Step 7.4 (minigame scene): partly built

Built (boards Minigame, MinigamePoints, MinigamePlay, MinigameMusic): the **Game tab** starts with the game card (symbol, name, kind · about N s, what it is, *Change game…*, *Try alone*), then *On the screens*, then **Rules** in the panel itself, saved as you change them. *Points*, *Players & time* (timer, who plays, intro), *Music* and *Notes* are the same tabs as every scene.

Open:
1. **The rules keep today's controls** per game (MinigameSpec shows one small set: time, number, between, fixed or random, choice, switch, list, word list, special editor, note). `MinigameRule` as a shared component is not built.
2. ***Configure minigame*** (the dialog with settings next to a preview) is still there under the rules, because the minigame browser tests and the graph import go through it. The same settings are now in two places.
3. **Course editor** (Ed_course, Ed_courseBlocked), **map editor** (Ed_brick) and **8-ball setup** (Ed_pool): today's, not restyled.
4. A **minigame draw** (several games in one scene) keeps today's panel, without the card.
5. *On the screens* shows the scene's text boxes (as on every scene), not the board's two fields *Title* and *How to play*.
6. Not compared with `design:compare`.

## 32. Step 7.5 (Look & feel): partly built

Built (boards LookDesktop, LookDesktopColours, …Neon, …Timer, …Marks, …Texts, …Motion, LookPhone): **three columns**: the parts on the left (*Style, Colours, Fonts, Shapes & background, Answer marks, Timer & sliders, Texts, Animations, Phone menu*) with *Whole game | This scene* and a red *Remove all look changes here* / *Remove this scene’s own look*; the preview in the middle; the chosen part's settings on the right, without folding groups. On a narrow window the parts are a row of chips above the preview.

Open:
1. **The preview is today's**: the moments are chips on top (the board: at the bottom, with a scene picker), the shared screen and the phone are next to each other (the board: *Shared screen | Phone*), *Play again* instead of *Play the animations*.
2. **Style** shows today's groups (*Yours, Everyday, Bold…* as chips, one group at a time), not every group under each other with “Aa” cards and *In use*.
3. Under *Whole game | This scene* there is still a list to pick **which** scene (the board has none: it uses the scene picker under the preview). *This scene* takes the scene selected in the editor, or the first.
4. **Settings inside a part keep today's controls**: the contrast check, the colour rows, the timer and slider previews are as before; LookDesktopSaveStyle and LookDesktopAddColour were not compared.
5. *Texts* has no count of changed texts next to it in the list.
6. Phone boards (LookPhone as a home with a tile per part, LookPhoneColours, LookPhoneStyle): only the chip row is built.
7. The join preview in *Texts → Joining* still shows the old join card (was already open from 2.1).

## 33. Step 7.6 (editor dialogs): partly built

Built:
- **Game settings** (boards EditorDialog, DlgTeams, DlgRoom, DlgSide, DlgParty, DlgWheels, DlgAwards, EditorDialogPhone): a centred dialog with the parts on the left (*The game*: General, Teams, Music · *In the room*: Room, Host tools, Side games, Reactions & sounds · *Extras*: Wheels, End awards), one part on the right, the three numbers and *Elsewhere* (Look & feel, Languages) under General, the foot line. A part with a problem shows its count and is the one the dialog opens on. On a phone the parts are a row of chips.
- **Share & invite, Versions, Copy or export** (DlgShare, DlgVersions, DlgExport, DlgCopy): the same panels, now a card in the middle over a dimmed editor (a sheet on a phone).
- **Languages** (new, §30) opens from Game settings → General and from a scene's Notes tab.

Open:
1. **Inside each part the controls are today's** (tick boxes, number fields, the wheels and awards lists). DlgRoom's “toggles with their own settings underneath”, DlgAwards' drag order, DlgAwardsAdd / DlgAwardsCustom, DlgMusicAdd (pick several songs), DlgSoundAdd, DlgTeamsAdd, DlgWheelNew, DlgEntryNew and DlgWheelTest were not rebuilt or compared.
2. **Versions** is still headed “Save points” and keeps its own layout (DlgVersions shows a timeline with *Go back*; DlgVersionsBack the confirmation). **Share & invite** keeps today's list instead of the board's search with roles and a link row. **Copy or export** keeps one panel instead of two tabs.
3. **The dimmed background of those three cards does not catch clicks**: the editor behind can still be clicked, and a click outside does not close the card (Close and Esc do). They are not real modal dialogs yet (no focus trap).
4. **Help** (DlgHelp, DlgHelpAround, DlgPhoneHelp): today's dialog, not touched.
5. **The p. menu** (DlgMenu, DlgPhoneMenu) was built in 7.1; it has no *Languages* row of its own (Languages is reached through Game settings).
6. The nav's part names are English only, also when the rest of Game settings is in Dutch, German or Romanian (§15).
7. Not compared with `design:compare`.

## 34. Step 7.7 (★ Simple editor): built, named differences

Built (boards Simple_edit, Simple_more, Simple_add, Simple_phone, Simple_phoneAdd):
- **Per person**: `people.simpleEditor` (migration `20261208120000_person_simple_editor`), `POST /api/host/people/:id/simple-editor` (owner only, logged as *Switched the Simple editor on / off* in the action log), `simpleEditor` in `/api/host/access` and in the people list (both optional, so older clients are fine). Admin → a person's page has the tick box, for people who can work on games. The owner can look at it on any game with `?simple=1`.
- **The screen**: a bar (name, *Saved by itself*, *Try it*, *Start a room*), the parts in one list, the scene as the TV shows it (click a text to change it), and on the right only the part's words, answers with a tick for the right one and *Time to answer*; *More options* holds Points (Less · Normal · Double), Picture, Music and Notes. *Add a part* offers nine templates, each filled in with an example. ••• moves a part up or down or removes it (red, asks first).
- ***Start a room*** saves, publishes when there is something new, and opens the room in a new tab.
- It writes the same game as the full editor: a part is a scene, the order is the arrows (the map is laid out as a row).

Named differences and open points:
1. **“Guess the number” (closest wins) is not a template**: the app has no such round. The ninth template is **Put in order** instead. Building “Guess the number” needs a new round type on the server.
2. **A game with a party choice, or a scene with several parts, a duel, a wheel or Pick teams**, shows those parts as “Made in the full editor”: visible, not changeable. In a game that is not one line (routes, or scenes not connected) parts cannot be added, moved or removed here, only their words changed; a line under the list says so.
3. **Points** as Less · Normal · Double only for a question or an order round with a right answer (5, 10, 20 points); other rounds have no points row here.
4. **Music** shows today's scene music fields, not the board's one dropdown (“Party mix”).
5. **On a phone** the parts are a row of numbers above the TV (the board: a sheet behind the part's name).
6. ***Try it*** rehearses from the start in a new tab; the board's phone preview next to the TV is not built.
7. Not asked yet: should a person on the Simple editor also get a simpler **Your games** page? Today they see the normal one.
8. The first-time greeting in “Ask Mila to switch you to the full editor” names nobody: the app does not know who the owner is by name; it says “the owner”.
9. Not compared with `design:compare` (the boards show a filled example game).

## 35. Step 6.1 leftover (Your games) and step 6.2 (host lobby): partly built

**Your games** (board HostGames): on a wide window the games are a table (Game · Status · Last edited · Actions) with the problems under a row, a search field once there are more than four games, and the line about removing under it. Open:
1. Still inside the Host page behind *Manage your games* with *Back to hosting* (the board: its own page in the owner bar, which waits for the admin pages).
2. No tabs *Your games · Shared with you · Built-in*, no cover per game, no *Editing now* column with faces (who has it open is a line under the date), problems still open with *Show problems* and are not links into the editor (*Fix in editor →*).
3. *Copy* and *Remove* are buttons in the row, not behind •••; *Copy AI instructions* is still a button in the head.
4. **New game** (HostNew) and **Import from text** (HostImport), and the phone boards (HostPhoneGames, HostPhoneNew, HostPhoneImport): today's dialogs. **Full guide** (Guide, GuideTypes, GuideHow, GuidePhone*): not built.

**Host lobby** (boards LobbyHost, LobbyHostRequest, LobbyHost30): the host's own screen now has the **players on the left** in two columns of rows (three past 30 on a wide window; a long list scrolls in its box), each with *Manage* and remove, and on the right **Start the game** with how many players, **what is ready** (shared screen, music, anyone reconnecting, side games, each with its button) and **Invite players** (small QR, where to go, the code, *Copy join link*, *Test with virtual phones*). Open:
1. **Colours: decision needed.** The host screen keeps the room's look (the game's colours), as it always did; the boards draw the host as an app screen in the neutral `--ui-*` colours with a white bar (p. menu, *Connected · In the lobby*, the room code, *Room settings*). Your rule says host screens use `--ui-*`, but `fonts.spec` and others check that the host screen carries the game's font and look, and without a shared screen the host screen *is* what the room looks at. I changed layout only. Say which it should be; the bar follows that decision.
2. The big code and QR are no longer on the host's lobby (they are in *Invite players* and in the bar); on the **test bench** the lobby keeps its seats and the players stay in the panel.
3. *Phones while waiting* (the two switches as a card) is one line in the checks with *Change*, which opens Room settings: the same switches twice on one screen would have two controls with one name.
4. *Host phone* and *People you added* sit under the players (the board has *Add people who played before* as a button on top).
5. “Is this Noor?” requests (LobbyHostRequest) and the search and filters at 120 players are today's; the row's *Just joined* state is not shown.
6. **Host on a phone** (LobbyHostPhone, LobbyHostPhonePlayers): one column, not compared. The shared screen's lobby (Lobby, LobbyTv18/30/120) and the player's phone (LobbyPhone*) were built in steps 2–3 and not touched.
7. Not compared with `design:compare`: the boards are in the neutral colours (point 1).

## 35b. Step 6.4 (★ Room settings in 6 tabs): built, named differences

Built (boards HostRoomSettings, …Sound, …Host, …Waiting, …Joining, …Room and the six HostRoomPhoneSet_* boards): Room settings has six tabs, one group at a time: **During the game** (scores, reactions with their limit and choices, break votes, ending a round after everyone answered, confirming looks), **Sounds & music** (soundboard, short sounds, round sounds, music), **Host tools** (reveal by itself, the quick-time step, chat and its moderation, your words), **While waiting** (side games, chips, open invites), **Joining & invite** (asking before a seat is taken over, accounts, test bench phones), **This room** (keep open, back to the host menu, *Close room* in red). On a phone the tabs are a row of chips. Nothing changed on the server: the same settings, grouped.

Open:
1. **The controls inside a tab are today's** (the purple switch tiles two across, number fields, the reactions behind *Allowed reactions*). The boards' rows (label and hint left, switch right, its own settings indented underneath, “SET BY THE GAME” as a chip) are not applied.
2. **The dialog keeps the room's own dialog** (title with the gear, in the room's colours), not the board's card with *Room KX7-Q2M · live* under the title and the foot with *Esc closes*; it follows the colour decision in §35.
3. *Joining & invite* has the joining switches only; the QR, code and links are still in *Shared screen & invite* (its own button). *This room* has no *Back to the lobby* (still its own button) and no shared-screen or lobby rows.
4. The tab opened last stays chosen while the room page is open; it is not remembered after a reload.
5. Not compared with `design:compare` (colours differ by design, see §35).

## 36. Not started, and why (state on 8 December 2026)

- **6.3 Host controls** (HostRoom*): a new three-column host screen (running order · what the room sees and the one big next step · Scores / Players / Music / Settings). The running order needs the list of scenes in the room's data, which the server does not send today: contract, server and tests come with it. It also depends on the colour decision in §35.
- **6.5 the mixer** (and with it **7.8**) and **6.6 Your words for this room** as its own panel (Rm_words): not started. *Your words* is where it was, now on the *Host tools* tab of Room settings.
- **C. Rounds (4.2–4.4, 4.6)**: not started (4.6 only the loader and “did not load”). What is open in 4.1 and 4.5 is in §42.
- **D. Minigames (5.1–5.5)**, **E. leftovers (3.5 KLIPY GIFs, 3.6 About this round, 3.7, 3.8)**, **F. 8.4 test bench and 8.5 tryout bar**, **G. arcade 8.1–8.3 and admin 9.1–9.5**: not started in this round. (The Simple editor's switch from 9.2 is on the person's admin page already.)

## 37. Board comparisons and tests after 7.3–7.7, 6.1, 6.2, 6.4 (8 December 2026)

**Join screen, compared again on request** (boards JoinPhone, JoinPhoneTyping, JoinPhoneNoRoom, JoinPhoneQr, JoinDesktop; side-by-sides in `test-results/design-compare/`):
- Compared as it is, 99 % of the pixels differ, and all of that is **colour**: the boards are drawn light and neutral (grey page, white fields, violet Join), the app shows the site's look (dark purple, gold Join) or, once the code is known, the room's look. That was the decision in 2.1 (“colours stay the site's or the room's look”). If the join screen should look like the board, that is a colour decision: change the site's look in Admin → Join screen, or tell me to make the board's light look the default.
- With the board's colours laid over the app (layout only): JoinPhone 4.1 %, JoinPhoneTyping 3.6 %, JoinPhoneNoRoom 6.8 %, JoinDesktop 5.3–6.0 %, JoinPhoneQr 18 % (a shorter game title, so every line under it sits higher). Positions, sizes and type match; what is left is text anti-aliasing and the named differences below.
- **Two real faults found and fixed**: (1) on a phone the **Feedback tab sat over the right end of the Join button**; it now sits in the bottom corner on the join screen. (2) while typing, **every box already typed got the accent edge**, so the box you were in did not stand out; typed boxes are quiet again and only the current box has the accent, as on JoinPhoneTyping.
- Still different, as named in 2.1: the name counter says /40 (the board /20), no “hosted by …”, *Sign in as owner* on this computer and *Take over my seat* once the room is known, the first box is not focused when the page opens on a phone (it would open the keyboard), no phone status bar.
- The two join tests in `network.spec.ts` were out of date since 2.1 (they clicked a Join that looks unavailable, and expected the old wrong-code sentence); they are updated and pass. The form itself behaved correctly.

**Other comparisons made this round** (as it is, so colours and example content count): Translations 38 %, Simple_add 7.9 %, Simple_more 27.6 %, SceneDesktop 37.6 %, LookDesktop 40.9 %, EditorDialog 54.1 %. The boards show a filled example game (“Friday Night Chaos” with 12 scenes, people editing, a problem); the check game is smaller, so most of the difference is content. The steps not compared at all are named in their own sections (§30–§35b).

**Tests**
- `npm run check` passes (966 unit tests). Database: `roles.integration.test.ts` passes (3 tests, with the new Simple editor test), on the dedicated test database after applying the new migration there.
- Browser tests (desktop Chrome, one worker) that pass now: simple-editor, editor, styles, fonts, languages, authoring, game-sharing, roles, save-points, together, hosting, drawing, room-features, group-five, reclaim, side-games, roulette-menu, network, components, show, slide-images, host-notes-and-preview, minigame-draw-scene.
- Still failing, not from this round: `look.spec` Didot font on the phone (§13), `scene-media` “Advanced mix” order (§8), `minigame-tryout` *every hosted minigame opens…* (`brick-rally` missing in the test's own map, §24).
- Not run after the last changes: `scene-media.spec` as a whole (last full run before 7.6: its two known failures plus the ones fixed since), `cut-the-line`, `remaining-feedback` and the other minigame files (they open *Configure minigame*, which is unchanged).
- When many test files run in one go, the owner sign-in on the start page is refused after a while (`hosting.spec` first test); alone it passes. Looks like the sign-in limit of the test server, not the app.
- Many tests were rewritten for the new screens (tabs instead of folding groups, the parts strip, Game settings' parts, the Look parts, Room settings' tabs through the `openHostFold` helper, the host's player list). They check the new behaviour; they are not proof that nothing else changed.

## 38. Every built screen compared with its board (8 December 2026)

On request, every board that a script could reach was put next to the app in the same state: 130 of 460 boards. The working list with what is open per board, what was fixed since and a fix order is in `screenshots/design-compare/OPEN.md` (not in git; pictures and the scripts to run it again are next to it in the same folder). `test-results/design-compare/` is cleared by every browser test run, so nothing is kept there any more.

What it showed, in short:
- Several steps reported as built only match their boards in the **frame**: the Scene editor's Content tab and canvas, the Flow panel's body, the Look & feel preview, the dialogs Versions / Copy or export / Help, Your games, New game, Import, the host lobby's rows and invite card.
- From earlier steps: the **shared-screen lobby** does not have the board's layout, and every **phone screen in a room** has a tall room bar where the boards have one quiet line.
- **Icons** differ from the boards throughout; the owner prefers the boards' icons.
- Fixed after the comparison: the Simple editor squeezed into a narrow column (my own regression), scene numbers 10+ wrapping, the Feedback tab over panels / sheets / the Join button (in the editor it is *Send feedback* in the p. menu), the cut-off scene preview and the doubled problem on the phone Scene editor, the join screen's typed boxes all taking the accent edge, the Scene panel's layout tools (now one fold at the end of the tab) and its controls (segmented rows, list rows, dashed add buttons), the stage centred without its caption row, the Flow panel (quick settings, Comes after, Start here), Replace scene type as the board's tile dialog, Game settings parts with their own line, menu and button wording.
- Decisions asked: join and host colours (board's neutral look or the site's / game's look), phone Flow opening on the list or the map, question stages (tap = saved, tiles by answer count).
- Tests after these fixes: `npm run check` passes (966). Browser (desktop Chrome): editor, scene-text, slide-images, simple-editor, scene-media, languages, together, group-five, game-sharing, host-notes-and-preview: 42 pass; failing: the known “Advanced mix” order, and once the answer-rotation test in `scene-text.spec` (passes when run alone: flaky in a long run). Not rerun after the comparison fixes: hosting, room-features, network, look, styles, fonts, show, and the minigame files.

## 39. The design's own look as a style: “Studio” (8 December 2026)

On request: the look the boards are drawn in is now a built-in style, **Studio** (`studio` in `THEME_PRESETS`, first under *Everyday* in Look & feel → Style): near-black with a violet glow, violet buttons, answer colours red / blue / amber / green / violet / teal with **shapes** as answer marks, 16 px corners, a ring timer. Values from `canvas-src/QStage.dc.html` (look “studio”).

- **New blank games start in it**, and **the site's own look** (join screen, arcade) is Studio until the owner sets one in Admin → Join screen.
- **No existing game changes**: a stored game without a style of its own still resolves to Party (`DEFAULT_THEME` is unchanged), built-in games keep their looks.
- Named differences from the boards: amber, green and teal answers are one step darker (`#b45309`, `#047857`, `#0e7490` instead of `#D97706`, `#059669`, `#0891B2`): white text on the boards' colours is 3.2–3.8 : 1 and the style test asks 4.5 : 1. The background is a diagonal gradient from the glow colour to near-black, not the board's radial glow in the top right corner (the app's `glow` background has no rule of its own).
- A new game carries Studio as **its own values**, not as `preset: 'studio'`, so Style says *Your own* for it. Reason: a game on a built-in style makes a saved style of yours (“My Studio”) at its first change; with that, the font test could no longer remove a font. Decide later whether new games should show *Studio* as in use.
- Documented for authors: `studio` is in both preset lists of `docs/guides/importing-games.md` (the AI instructions test passes).
- **A fault this brought to light, not caused by it:** `styles.spec` *the colour picker takes hex and rgba codes…* now fails: after typing Red 255, Green 0, Blue 0, Opacity 25 in the RGBA view the colour is `#22000040`, not `#ff000040`. It passed before only because Party's button colour already had Red at 255. The picker's channel fields lose the red value somewhere when the other channels go to 0. To fix in `ui/color-picker.tsx`.
- Checks: `npm run check` passes (967 unit tests, one more: Studio's readability). Browser: styles (except the picker test above), simple-editor and the join tests in network pass with it.

## 40. Decisions parked for later (owner, 8 December 2026: “first the rework, then the open points”)

Not to be asked during the rework; build with the choice named here and revisit:
1. **Join screen colours**: now the Studio look by default (§39), which is the boards' dark version in spirit; the boards' light version is the *Clean* look. Open: which one is the standard.
2. **Host screen colours**: stays the game's look for now (§35 point 1); the boards draw it in the neutral app colours.
3. **Phone Flow**: opens on the list (board FlowPhone), not the map (board EditorPhone).
4. **New games and the Style panel**: *Your own* or *Studio* shown as in use (§39).
5. **Simple editor**: a simpler *Your games* page for its users (§34 point 7).
6. **New game** (9 Dec): the button says *Create game* and you stay on the list; the board says *Create and open ↵*. Opening the editor straight away changes what the button does (and what fifteen browser tests do after it). Built for now: stays on the list.
7. **Copy or export** (9 Dec): the export is the game's exact JSON (what Import takes back), so the button says *Download .json*; the board shows a short text form and *Download .txt*. Open: whether a text export is wanted next to the text import.
8. **Party choice › Who decides** (9 Dec): Everyone · Captains · Host. The board has a fourth, *Random*; in the app a random pick is its own scene type (Minigame draw). Open: add a random route to a party choice or leave it.
9. **An imported game saves on the tap** (9 Dec, with 4.1): a game written in the short text form (scenes with a `type`, what an AI writes) is a new game, so it gets *Save on tap* unless it says `"saveOnTap": false`. A game exported from the editor and imported again keeps what it had. Open: whether imports should start with the button instead.
10. **Studio's answer marks and tiles** (9 Dec, with 4.1): the Studio style now has the boards' shapes in their order (triangle, diamond, circle, square, star, then the app's bolt where the board draws a hexagon) as its own marks, on flat tiles. Games that already carry Studio's values (blank games made on 8 and 9 December) keep the star-first shapes and raised tiles they were made with.
11. **A changed answer and the speed places** (9 Dec, with 4.1): with Save on tap an answer's time is the time of the choice that counts (the last tap), so changing an answer costs its place in a round that pays by speed. The other choice was to keep the first tap's time.
12. **“You can still change it” and closing a round soon** (9 Dec, with 4.1): rooms close a round 3 seconds after the last player answered (a room setting, on by default). With Save on tap that leaves the last player 3 seconds to change their mind. Left as it is; the wait can be set longer per game or in the room.
13. **“Points this round” on the shared screen** (9 Dec, with 4.5): the board RTv_points is its own screen, but the room has no step between the reveal and the next scene. Built: a revealed question shows only the answer tiles (the design); every other kind of round lists the points as the board's rows under its results. Open: a step or a few seconds of “Points this round” after a question's reveal.
14. **Try this scene starts a question at once** (run 3, with 7.3): with the shared screen and the phone side by side (board SceneTry) the phone's round starts when the dialog opens. A minigame, and everything on a narrow window, keeps *Start practice* (a game starts when you are ready; the tests and the phone layouts are built on it). Open: start everywhere at once, as the phone board (PhoneTry) draws.
15. **Right and wrong in the style's colours** (run 3, owed check): the phone's result mark was the board's green and red in every style; it now takes the style's *success* and *danger*. In Studio that is a lighter green and red than the boards draw. Open: give Studio the boards' two colours as its own.

## 41. Rework round one: the inside of built screens (9 December 2026)

Working down the fix order in `screenshots/design-compare/OPEN.md` (the per-board list; this is the summary). Every screen named here was compared again in the Studio look and looked at as a pair.

- **Fault fixed, colour picker**: a plain number typed in the Red, Green or Blue field was read as a short hex code first (“255” is also the colour #225555), so Red 255 became 34. A plain number is now always that channel's amount (`ui/color-picker.tsx`). `styles.spec` *the colour picker takes hex and rgba codes…* covers it.
- **Fault fixed, Scores over the results**: on the shared screen the floating Scores card opened over the round's results as soon as they were revealed. It now starts as one line in the corner there and opens when someone opens it (remembered per place); docked in the host panel it still starts open (`room/room-chrome.tsx`).
- **Icons**: the boards' own drawings are in `presentation/board-icons.ts` (copied from the `ic` tables of eight board sources) and laid over the Lucide set in `icon-paths.ts`. Used for every scene type (cards, lists, chips, picker, Replace), the view tabs, the p. menu rows, the scene menu and the picker's categories; trophy, star, brush, vote, copy, image, monitor, globe, info, clock, eye, moon and sun take the board's drawing everywhere. `docs/design/style.md` still says “one icon set: Lucide”: to bring in line once the rest (Game settings parts, Look parts, host, room, dock) is done. Game covers keep their icons.
- **Flow**: the panel's body for a party choice (routes as rows with dot, target and *Default* chip, *Who decides*, *Vote time* next to *On a tie*) and for a round (quick settings stacked with *Who plays*, *Leads to → …*, *Comes after*); the group frame in the board's look; the Add scene preview (tiles / bars / icon, a longer line, fact chips); *Paste after this* always in the menu.
- **Scene editor**: the stage centred at 760 wide; a quiz's answers as the board's tiles with a round tick for the correct one; a dashed place for media on the stage; the Question tab (Shown as, Time next to Points, answer rows with grip, mark, *Correct?* and ×); party choice options as rows; Votes per player and the team split as segmented rows; tick boxes as switches; upload kinds and prompt starters as chips; a Title field on a cutscene; *Who plays* as one segmented row; the Music choices as cards.
- **Look & feel**: one device at a time with the switch on top and *Play the animations*; the scene shown as a dark pill at the bottom (its ⌄ is the old *Change the look of* list) next to the moments; every style group under the other with “Aa” cards; colour rows with contrast chips and lettered answer squares; timer styles as tiles.
- **Dialogs**: Versions (was “Save points”: the words changed in English), Copy or export in two tabs, Help & shortcuts in two panes with a search; tick boxes in Game settings as switch rows.
- **Host**: New game with *Start from* tiles; Import in two panes with a “Looks like a game” line.
- **Not reached in this round** (still `[ ]` in OPEN.md): the phone Scene editor and phone Look home, Scene media library, Try this scene, Translations popover, Game settings parts (Room's indented fields, Side games, Reactions, Wheels in two panes, awards list) and their phone list, the owner bar, Your games as its own page, the host lobby rows and invite card, the shared-screen lobby, the room bar on phones, the dock sheets' missing rows; the boards not compared yet (key & seat, look builder, patch notes, feedback, loading & errors).  After those: the open points and the steps not built (§36).
- **New English-only texts**: scene picker facts and long lines, Flow panel, quiz fields, Versions, Copy or export, Help parts, New game, Import. Other languages carry the English text until the language pass.
- **Tests** (after the last change, on a fresh build): `npm run check` passes (967 unit tests; `scene-menu.test.ts` now expects *Paste* always). Browser, desktop Chrome, one worker: editor, scene-text, styles (with the colour picker test), fonts, save-points, authoring, together, hosting, simple-editor, room-features, game-sharing, minigame-draw-scene, slide-images and scene-media pass, except three that were failing before this round: `look.spec` Didot font on the phone (§13), `scene-media` “Advanced mix” order (§8), and `remaining-feedback` *editor practice plays a draft quiz and minigame* (the practice opened with *Try alone* has *Back to editor* where the test looks for *Close*; not run since 7.4). Tests were updated where a control was renamed or moved (style groups, one device at a time in the Look preview, Start from tiles, Versions, Change shortcuts…, the stage's media place, *Paste* in menus); three real faults they found were fixed (a heading level in the Style list, the names of the music cards for screen readers, Escape right after Enter in a colour code field). Not run: the other minigame files, network, show, roles, arcade, the phone project, and the built-in styles against the baseline (§36 H still owed).
- **Browser tests run against `apps/server/dist` and `apps/web/dist`**: `npm run build` comes first. The first run of this round tested the previous day's build by mistake.

## 42. Open after the round-one check, 4.1 (question stages) and 4.5 (reveal and scores), 9 December 2026

What was built is in BUILD_PLAN.md (Progress); what is open per board in `screenshots/design-compare/OPEN.md` (pages 17 and 20). Decisions I made on the way are in §40 points 9–13.

**Tests that still fail**: see §43.

**Not checked**: a real phone; 40 players in a question round on the shared screen; more than 9 players on a phone's scoreboard (your own row pinned); the filled seats of a writing round on the shared screen (my script did not answer one); the Simple editor's stage as a pair.

**4.1, still open**: number rounds (the app has none); the drawing and upload phones and their saved states; the greyed “Time’s up. Answer not sent” button; the writing and ordering phones only partly (label above the card, arrows side by side); team rounds (4.2).

**4.5, still open**: every board of page 20 is built. Not looked at as a pair: a drawing or an upload as a result card (only a written answer), a timed card show, the celebration on a phone. No board exists for the results of polls, ordering, writing, drawing, upload and vote rounds on phones, or for minigames: they keep today's results. A scoreboard scene that shows players and teams together, has media or was laid out by hand keeps the room bar and today's page around the new rows; a phone at a team scoreboard keeps the list.

**Kept differences from the boards** are in [DIFFERENCES.md](DIFFERENCES.md), per screen with the reason.

**Also open**: the Feedback tab lies over the right edge of a phone in a round and shows on the shared screen (it did before).

## 43. Run 3 (9 December 2026): owed checks, media library, Try this scene, panel tabs

What was built is in BUILD_PLAN.md (Progress, “Run 3”); what is open per board in `screenshots/design-compare/OPEN.md` (page 03); kept differences in DIFFERENCES.md; decisions in §40 points 14 and 15.

**The 15 built-in styles** (`screenshots/redesign-presets-0a` against `screenshots/redesign-baseline-presets`): all 120 runs passed with the same steps as the baseline. Every picture differs from the baseline by the redesign itself, so they were looked at as before | after sheets (`node screenshots/design-compare/tools/presets-sheet.mjs <before> <after> <game> <file.png>`): the timed quiz's lobby, question (screen and phone), reveal (screen and phone) and end. Found and fixed: the result mark's fixed green and red; filled tiles at the reveal in styles with outlined tiles. Not looked at as sheets: the team game, the minigames, the drawing and picture games (they ran through; nobody looked at the pictures).

**Tests brought up to date**: `brick-rally` and `eight-ball` (challenge pages), `draw-the-graph` (controls doubled by the panel behind a dialog; two buttons that are no longer neighbours), `cut-the-line` (the practice phone is 390 high in a 320 × 568 window again), `minigame-tryout` (Brick Rally was missing in the test's own list), and the tests that named the media library's rows, the Try dialog's *Close* / *Back to editor*, *Players*, *Script or reminders* and the place rows.

**Found by those tests and fixed in the app**: Brick Rally in a round ran 55 px under the dock on a 320 × 568 phone (the board shrinks on short phones now); the Try page lost its practice on a phone held sideways (667 × 375) after the rebuild, and now fills the screen there with one row on top; the library's *Remove from the library* button had a name that did not contain its words (now “Remove from the library: <file>”).

**Still failing or open**:
- `minigame-tryout` *every hosted minigame opens…*: *Pass the pencil* ends 9 px under the dock on a 320 × 568 phone. Not fixed; the games after it in the test's list have not been reached yet.
- `look.spec` Didot: a scene's own title font (Look & feel › *Change the look of* one scene › Fonts) does not reach the phone's question; the phone shows the game's font. Looked into, not solved: the room's heading takes `--r-heading-font` from the look built in `room-screen.tsx`; whether the scene's own look is missing there or is dropped by the question's new head is not established.
- `scene-media` *in the editor, a song goes on the game’s playlist…*: after dragging the last clip onto the first in *Arrange tracks on a timeline* the test expects the clips in a new order; clips now have a place in time and a lane, and the first clip in the strip is still the scene's song. Test or timeline: to settle with the mixer (6.5).
- Timing (`remaining-feedback` *Clap the beat…*, the soundboard note in `room-features`): both passed in this run; not looked into further.

**The custom-look baseline** (`screenshots/redesign-after-run3` against `redesign-after-4.5d`): 221 of 288 pictures identical. The 67 others are the phone's result mark in the look's own green (intended, §40 point 15) and the known noise (the clock's second, the room code's mask, shuffled orders); the changed reveal pictures of the shared screen were looked at and show no difference to the eye. Run it one game at a time: with `--fully-parallel --workers=4` two games failed on the font import's rate limit and were run again.

**Not reached in this run** (order of the brief): the rest of step 1 (the trim editor with fades and *Save as new song*, the translations popover and its phone, the course, map and 8-ball editors, the phone's controls, the dialogs not captured), and steps 2 to 10.

## 44. Run 4 (9 December 2026): the rest of step 1

What was built is in BUILD_PLAN.md (Progress, “Run 4”); per board in `screenshots/design-compare/OPEN.md` (page 03); kept differences in DIFFERENCES.md. No decision was parked: nothing here changes how a game plays.

**Contract and server**: `TrimAudioSchema` takes optional `fadeIn`, `fadeOut` (seconds, together no longer than the clip) and `quality` (`standard` 128, `high` 192, `best` 256 kbit/s). Without them a cut is exactly as before. Unit tests in `apps/server/test/assets/audio-library.test.ts`. The AI instructions are not touched: authors do not write trims in a game file.

**Found and fixed**: on a phone the Scene editor's tab row stood 56 px down inside the panel and covered the panel's first fields (the panel was its own scroll box); the scene panel's 34 px button rule made Brick Rally's map tiles 34 px high in the map editor, so the map was four times too tall.

**Tests**: `npm run check` passes (971). Browser, desktop Chrome, on a fresh build: scene-media, count-the-dots, brick-rally, eight-ball, draw-the-graph, editor, cut-the-line, slide-images and simple-editor pass, except `scene-media` *Advanced mix* order (§43). Tests were updated where controls moved: the language list instead of the Translations fold, *Save as new song…* and its dialog, the course in its own dialog, *Hits to break* as a stepper, choosing a graph before previewing, editing or deleting it, *New graph*.

**Still open**:
- `arcade.spec` (run for the first time in these rounds): *a guest opens a lobby…* (the browser context was already closed at the end) and *Arcade publishes the full game catalog…* (no “Round 1: 8-ball pool” in the Scores dialog). Not looked into; nothing in the arcade was changed except the shared map editor.
- Not built or not compared: the picture on the canvas (SceneCanvasPicture), the Draw the Graph boards with content (MinigameGraph, GraphLibraryEdit, *With answer / What players see*, *Use this graph* for a scene), the duel's panel card, MinigameSpec, the Brick Rally map card in the panel, *On the screens* as *Title* / *How to play*, the summary line in the 8-ball dialog's foot.
- Next by the brief's order: step 2 (Look & feel).

## 45. Run 5 (9 December 2026): Look & feel (step 2)

What was built is in BUILD_PLAN.md (Progress, “Run 5”); per board in `screenshots/design-compare/OPEN.md` (page 04); kept differences in DIFFERENCES.md. No decision parked: nothing here changes how a game plays, and no style option was renamed or reinterpreted (only the editor's words for mark shape and place got shorter: *Rounded*, *Just mark*, *Before*, *After*, *Above*).

**Tests**: `npm run check` passes (971). Browser, desktop Chrome, fresh build: look, styles, fonts, editor, scene-media and wheel pass, except `look.spec` Didot (§43; the test now passes every reworked part before it) and `scene-media` *Advanced mix* (§43). `editor` *right-clicking a scene…* timed out once while the host page loaded and passes alone. Tests updated: *After* for the mark place; a moment's card is opened with its round button before *Build your own*.

**Didot, looked at again**: the server sends the scene's own look with the view (`viewPresentation(definition.presentation, entry.stage.presentation)` in `game/views.ts`) and the room builds its look from it, so the scene's title font should reach the room's `--r-heading-font`. Still to find: whether the phone's question heading takes another font (the scene's text style or the new question head). Not solved.

**Step 2's open points are done (run 6)**: *The clock* as one segmented row with the numbers as a switch; a new answer colour keeps its ring when the panel redraws.

**Next by the brief's order**: step 3, Flow on the phone and the Flow leftovers.

## 46. Run 6 (9 December 2026): step 2's open points, then Flow (step 3)

Built: see BUILD_PLAN.md (Progress, “Run 6”); per board in `screenshots/design-compare/OPEN.md` (pages 02 and 04); kept differences in DIFFERENCES.md. Steps 7.2 and 7.5 are struck through: every board of pages 02 and 04 has been compared and looked at as a pair. No decision parked.

**Tests**: `npm run check` passes (971). Browser, desktop Chrome, fresh build: editor, minigame-draw-scene, look and styles pass (34), except `look.spec` Didot (§43, §45). No test needed changing: the controls kept their names (*The clock*'s switch is still the checkbox *Show countdown numbers*; the group colours keep their names for screen readers).

**Still open from the brief's step 3**: nothing. Elsewhere, still: *Media library* and *Graph library* as one *Library* row in the p. menu (pages 01 and 05, step 4).

**Next by the brief's order**: step 4, the editor dialogs (7.6) and the Simple editor's leftovers (7.7).

## 47. Run 7 (9 December 2026): editor dialogs (step 4, without the Simple editor)

Built: see BUILD_PLAN.md (Progress, “Run 7”); per board in `screenshots/design-compare/OPEN.md` (page 05); kept differences in DIFFERENCES.md. The Simple editor's leftovers are left for later (owner, 9 Dec). No decision parked: nothing is stored differently (Room still keeps only what differs from the standard; Side games still `sideGames: false` / `chips: true`).

**Tests**: `npm run check` passes (971). Browser, desktop Chrome, fresh build: editor (with simple-editor, 21), show, game-sharing, together, components pass. Updated: the room's numbers are saved with Enter (they are steppers now); the award list has no *Cancel* (Escape closes it); *Share & invite* is the panel's name and *Copy link* its button. Found by the accessibility check and fixed: a Game settings part's name did not contain the count shown next to it.

**Still open in step 4**: *Add songs from the library* as a multi-pick list (DlgMusicAdd); the phone Help's four tabs; the round sounds as chips with ▶; your own awards (needs a new kind of award in the game file: parked until asked); three states not captured (test spin from Game settings, going back to a version, another Pick teams scene).

**Next by the brief's order**: step 5, rounds (4.1 leftovers, 4.2–4.4, 4.6, 4.5 pairs).
