# Build plan: the redesign in the app

How the canvas “Party game redesign” (screens 00–34) gets into the app, step by step. Every step is one small change you can try on its own; nothing waits for a big bang.

- **Redesign** = a screen the app already has, rebuilt to match the canvas.
- **★ New** = something the app doesn’t do yet (the full list is in FEATURES.md).
- Screen numbers match the screen map and canvas pages.

## Match the board (definition of done)

Claude Code (or anyone building) works from the boards, not from memory or the words in this plan. Every board is in the repo: `docs/design/redesign/boards/<page>/<Board>.jpg` (the board at its real size), its source in `canvas-src/<Board>.dc.html` (exact sizes, colours, spacing and texts), and the list in `BOARDS.md`.

For every screen or state a step touches:

1. **Name the boards first.** Before writing code, list the boards from BOARDS.md that the step must match, and read their `.dc.html` sources for the exact values.
2. **Build it, then compare.** Run `npm run design:compare -- <Board> "<url of that screen in the running app>"` for each board. It screenshots the app at the board’s size and writes board | app | difference to `test-results/design-compare/`.
3. **Fix until it matches.** Layout, sizes, spacing, type, colours, icons, texts and states must match. Differences that are only real content (names, numbers, the game’s own style on the stage) are fine.
4. **Name every deliberate difference.** If something can’t match (an existing game style must stay, the app lacks the data, a text differs per language), list it with the reason in the step’s summary. Silent changes to the design are not allowed.
5. **Show the side-by-sides.** The step is done when the comparison images are shared and the owner says OK.

## Rule one: nothing that exists today may break

Every game and every style that exists now must keep working and look the way its maker set it up. This rule beats everything else in this plan.

- **Game styles stay in charge of the stage.** The new tokens are for the app’s own chrome (editor, host, admin, menus). The shared screen and player phones keep taking their colours, fonts, shapes, timers and animations from the game’s style. The redesign only changes layout and parts, never a style’s values.
- **Saved styles and presets keep their meaning.** Every built-in preset and every saved style renders as before; a style option is never renamed, removed or reinterpreted. New options get a default that matches today’s look.
- **Game files stay compatible.** No change to the game definition that old games can’t read. New fields are optional with defaults that keep today’s behaviour (e.g. fade points: a clip with only fade-in/fade-out plays exactly as now; covers: a game without one gets the default). If a format change is unavoidable, it comes with a migration plus a test that opens every built-in game and a set of real saved games before and after.
- **Rooms in progress are safe.** A deploy never changes a running room’s rules or look; contract changes are additive.
- **Check against real games.** Before each step lands: open every built-in game and the saved games in the editor, play them on the test bench, and compare the shared screen and phones in each built-in style (Party, Pub quiz, Ocean, Space, Neon night, Retro arcade, Bright & playful…) with screenshots taken before the step. Any difference that isn’t the intended redesign is a bug.

## 0. How every step is done

- Read DESIGN.md (the redesign rules) and the app’s docs/design/style.md before a screen. Tokens and motion (DESIGN.md §2–3) are merged into style.md (step 1.1); the other sections follow as their steps land, so there is one source.
- Build phone and desktop together from the same parts; phone previews keep the shared Phone model picker (AGENTS.md).
- All texts in en, nl, de and ro (the app’s defineTexts).
- Author-facing changes (scene types, settings, look options…) also update the AI instructions in docs/guides/importing-games.md and the text import.
- Each step: npm run check + tests for permissions, scoring and recovery where they change, and the board comparison above.
- **Motion is part of done.** A screen isn’t finished until its menus open from the right corner, its panels slide, its icons show their state and its reduced-motion version works (DESIGN.md §3). Each step checks this on the canvas board and on a real phone.
- No new runtime packages for visuals: icons are copied paths (like presentation/icons.tsx today), covers are images.

## 1. Foundations (everything else stands on these)

| # | Step | Canvas | Where in the app |
|---|---|---|---|
| 1.1 | **Tokens**: colours (light/dark), type sizes, spacing, radius, motion, reduced motion. Merge DESIGN.md into docs/design/style.md. | DESIGN.md §2–3 | style.css, theme.ts, docs/design/style.md |
| 1.2 | ★ **Lucide icons**: replace the Font Awesome solid set with Lucide outline paths, one Icon component; emoji only for content (reactions, chat, cards). Tinted rounded squares for list icons. | DESIGN.md §10 | presentation/icons.tsx and every FaIcon use |
| 1.3 | **Shared components**: Button, Switch row, Segmented, Stepper, List row, Toast (with ★ Undo), Dialog/phone sheet shell, Avatar stack (“+N”). One file each in ui/. | 00 | ui/, room-extras/bottom-sheet.tsx |
| 1.4 | **Growing lists**: seats → smaller seats → name wall “and N more”; host list search/filters after 12; scoreboards 2 columns then “and N more”. ★ no hard limits in the UI. | DESIGN.md §6 | shared helpers used by 15, 17, 20 |
| 1.5 | ★ **Minigame covers**: 24 default covers (colour + icon) and the cover slot (16:10) used by pickers, lobby, headers, TV intro. | 32, DESIGN.md §10 | presentation/game-symbol.tsx → GameCover |
| 1.6 | **Formats**: room code shown KX7-Q2M, personal key K7QM-4XPT-9RWD everywhere. | DESIGN.md §8 | formatRoomCode and key display |
| 1.7 | ★ **Motion and micro-interactions**: motion tokens and the three curves; menus, popovers and dropdowns grow from their trigger’s corner; sidebars and sheets slide from their edge; icons that show state (chevrons rotate, menu ↔ ✕, + ↔ ✕, sidebar open/closed icons, play/pause, copy → check, refresh spins); list enter/leave/reorder; numbers count up; reduced-motion versions. Built once into the shared components (1.3) and an Icon state helper (1.2), so every screen gets them for free. | DESIGN.md §3 | ui/, presentation/icons.tsx, style.css |

## 2. Players: getting in

| # | Step | Canvas | Notes |
|---|---|---|---|
| 2.1 | Join screen: code in 3+3 boxes, wrong code, asking the host, name taken, from a QR (just a name); desktop join. ★ Room name, host and player count shown before joining. | 06 | room/join-option.tsx, join-qr.tsx |
| 2.2 | Key and seat reclaim: sign in with a key, new key shown once, take over your seat, no free seat, waiting for the host. | 07 | people/key-sign-in.tsx, room/seat-reclaim.tsx |
| 2.3 | Look builder: character parts, colour, hat, draw your picture (16 colours, 4 brushes), photo. | 08 | players/look-builder.tsx |

## 3. Players: in the room

| # | Step | Canvas | Notes |
|---|---|---|---|
| 3.1 | Lobby phone: “You’re in”, your games (3 quick picks + All games), Clean look. | 15 | room/room-screen.tsx |
| 3.2 | ★ Dock always at the bottom: full bar between rounds, slim bar (Menu, React, Break) during a round. | 21 | room-extras/phone-dock.tsx |
| 3.3 | Dock sheets: Menu, Players, Scores (you pinned), This phone (★ Vibrate, Bigger text), Language, Leave, Microphone test, Soundboard. | 21 | phone-dock.tsx, microphone-test.tsx |
| 3.4 | React: ★ Recent first, the game’s own, all 20; 6 per 10 s. | 21 | reactions.tsx |
| 3.5 | ★ Chat with photos and KLIPY GIFs (no video), picture viewer with Download, Report link; nothing kept after the room. | 21 | chat.tsx + server upload/expiry + KLIPY key |
| 3.6 | Break (vote, then the break screen on every device, host Continue) and About this round sheet. | 21 | room-extras/show-extras.tsx, room-chrome.tsx |
| 3.7 | Side games: list with ★ mode filters (Solo, Against someone, Chips; neutral chips, coloured dot), slots, blackjack, heads or tails, packs and reveal, chips, leaderboard, paused-by-the-game bar. ★ “Minigames · 19” instead of Brick Rally only. | 15, 25 | side-games/ |
| 3.8 | Challenges: incoming + yours, challenge someone. ★ Any minigame as a challenge. | 25 | side-games/challenges.tsx |

## 4. Rounds: phones and the shared screen

| # | Step | Canvas | Notes |
|---|---|---|---|
| 4.1 | Question stages: tiles (2–4, 3, 5–6), list (7–12), number, order, writing, drawing, upload; time’s up. Shared screen for each, 40 players. | 17 | room/answer-input.tsx, stage views |
| 4.2 | ★ Team rounds: only the captain answers; teammates see the captain’s choice. | 17 | answer-input + server rule |
| 4.3 | Social stages: challenge, duel bets, how it works, party choice, pick teams, vote (one, up to 3, rank). | 18 | vote.tsx, duel.tsx, teams.tsx, route-choice.tsx |
| 4.4 | Media stages: clip controls on the host phone, clip loading/failed (★ Try again or Skip), music round, sound clip, picture, zoom-out, get-ready. | 19 | stage-media.tsx |
| 4.5 | Reveal and results: ★ your result first (verdict, points, place, ↑1), answer reveal, points this round, scoreboards (9, 40), team scores and celebration, wheel, finale podium and award slides. | 20 | results.tsx, celebration.tsx |
| 4.6 | Loading and errors: page loader, slow, did not load, not found, no connection in a round, room closed, seat taken, toasts, ★ shared screen keeps code + QR while reconnecting. | 11 | lazy-page.tsx, room-chrome.tsx |

## 5. Minigames and head-to-head

| # | Step | Canvas | Notes |
|---|---|---|---|
| 5.1 | **Game kit frame**: How to play → Ready → 3-2-1 → Play → Done → Result; paused; header with cover; team banner; TV intro, live race (9, 40), podium. | 22 | minigames/shared |
| 5.2 | Minigame draw: highlight runs over the covers, lands, host can choose it instead. | 22 | room/minigame-draw.tsx |
| 5.3 | The 19 minigames on phone + TV, one control pattern each, choices sized to content. ★ Scrambled arrows, ★ all 4 bus cards + Rainbow, ★ pencil tools, ★ team versions (shared runner, door vote). | 23 | minigames/* |
| 5.4 | Roulette: the app’s real wheel and table everywhere, ★ your own chip amount. | 23 | minigames/red-or-black-roulette |
| 5.5 | Head-to-head: RPS, tic-tac-toe, chess, creature duel, 8-ball (pool pockets as on the canvas), give up, watch and pick, replay. | 24 | head-to-head/ |

## 6. Host

| # | Step | Canvas | Notes |
|---|---|---|---|
| 6.1 | Host menu, your games, built-in games, new game, import from text, full guide; owner nav. | 12–14 | hosting/, owner/ |
| 6.2 | Host lobby: players, checks, Start; 120 players with search; “Is this Noor?” requests; host on a phone. | 15 | room-people.tsx, host-player-list.tsx |
| 6.3 | Host controls: one big next step, time tools, Pause, Back to the lobby (asks first), ★ Undo toasts, slow connection “not confirmed yet”; host on a phone. | 16 | room-screen.tsx |
| 6.4 | ★ Room settings in 6 short tabs (During the game, Sounds & music, Host tools, While waiting, Joining & invite, This room), desktop + phone. | 16 | room-extras/room-settings.tsx |
| 6.5 | ★ **One mixer**: tracks under each other with volume, Mute, Solo; clips with volume points (+ / −); split, join, move, zoom; scene moments on the timeline; round sounds tab. Opens from the Music tab. | 16 | presentation/track-sequence.tsx grows into the mixer; audio-controls.tsx |
| 6.6 | Your words for this room (Hangman words, Undercover pairs). | 16 | room-extras/room-words.tsx |

## 7. Editor

| # | Step | Canvas | Notes |
|---|---|---|---|
| 7.1 | Shell: top bar (Flow / Scene / Look), command menu with Ctrl/⌘ detected, save state, Rehearse, Publish with problems; phone shell and sheets. | 01 | editor/shell/editor-shell.tsx |
| 7.2 | Flow: scenes and routes, add scene picker, right-click menu, multi-select, empty game, minigame picker; History, Save as prefab, route group colour, Replace scene type; phone list and map. | 02 | editor/flow/ |
| 7.3 | Scene editor: canvas (text, answers, pictures with handles and snapping), tabs per type, all scene types, try this scene, media library + trim, translations, graph library. | 03 | editor/scene/ |
| 7.4 | Minigame scene: one standard settings panel for all 19; course editor (Speed run), map editor (Brick Rally), 8-ball setup. | 03 | minigame-configuration.tsx, speed-run-course.tsx, map-fields.tsx, pool-configuration.tsx |
| 7.5 | Look & feel: style presets, colours with contrast check, answer marks, animations, shapes and background, texts per moment, timer and sliders, save a style; phone. | 04 | editor look |
| 7.6 | Editor dialogs: p. menu, game settings tabs, end awards, copy/export, help and keyboard, songs, reactions and sounds, share and invite, side games, teams, versions, wheels and test spin; phone versions. | 05 | editor/shell/* |
| 7.7 | ★ **Simple editor**: parts in a list, 9 pre-filled templates, essentials up front, More options, Start a room; per person. | 34 | new editor mode, uses 7.1–7.3 parts |
| 7.8 | The mixer (6.5) in the scene’s Music tab and for the game playlist. | 03, 16 | music-fields.tsx |

## 8. Arcade, test bench, tryout

| # | Step | Canvas | Notes |
|---|---|---|---|
| 8.1 | Arcade home (lighter: two actions, open lobbies with covers, two links), open a lobby sheet, join with password, leaderboards. ★ Play alone: any minigame solo. | 26 | arcade/arcade-home.tsx |
| 8.2 | Arcade lobby: next round card, game picker with covers, game settings sheet, teams, invite, players, lobby settings, scores; player watching. | 27 | arcade/arcade-lobby.tsx |
| 8.3 | Arcade round: leader tools pill, result for leader and players. | 28 | arcade/arcade-round.tsx |
| 8.4 | Test bench: host frame + phones, phone model, real phones too; ★ no 4-phone cap. | 29 | room/test-bench.tsx |
| 8.5 | Minigame tryout bar (8-ball options, free play). | 30 | room/tryout/controls.tsx |

## 9. Admin and the rest

| # | Step | Canvas | Notes |
|---|---|---|---|
| 9.1 | ★ Admin sidebar (People / Content / System, counts that need you). | 31–33 | admin/admin-page.tsx, owner-nav |
| 9.2 | People: list, add a person, key shown once, person page with ★ Simple editor switch, groups, roles, leaderboard. | 31 | admin/people-panel.tsx, person-page.tsx… |
| 9.3 | Content: feedback list + detail, chips & packs, join screen, ★ minigame covers upload. | 32 | admin/feedback-list.tsx, packs-panel.tsx, join-look-panel.tsx |
| 9.4 | System: live rooms, health (one verdict), device logs, storage + clean up, action log. | 33 | admin/system-panels.tsx, logs-panel.tsx |
| 9.5 | Patch notes (★ area filters, search, new since your last visit) and Feedback (point at something, sheet on phone). | 09, 10 | patch-notes/, feedback/ |

## Progress

- **0. Baseline: done.** `BASELINE_SHOTS=<folder> BASELINE_STYLE_FILE=.local/baseline-styles.json npm run test:e2e -- redesign-baseline --project=desktop-chrome --workers=4` plays every built-in game in the saved custom look (Jost, 105 %; built-in styles only with BASELINE_PRESETS) and saves the shared screen and a phone at each host step; `node scripts/design/compare-baseline.mjs <before> <after>` lists what differs. Run-to-run noise to expect: the room-code and timer masks change width, ordering rounds shuffle (so scores and awards differ), and some minigame results vary.
- **1.1 Tokens: done.** `--ui-*` tokens in apps/web/src/ui/tokens.css; DESIGN.md §2–3 merged into docs/design/style.md. Nothing uses them yet: before/after showed 489 of 576 shots identical, the other 87 only the noise above.
- **1.2 Lucide icons: done.** One `Icon` component and one Lucide set (presentation/icons.tsx + icon-paths.ts) replace the Font Awesome set and the old line icons; answer marks keep their filled drawings (mark-icons.tsx); saved phone-menu glyph names are unchanged and drawn with Lucide. Comparison: only the saved custom look counts from now on (MBO Utrecht ignored). Open: emoji still used as UI icons in side games, admin, game symbols and a few editor spots; they go with steps 1.5, 3.7 and 9.
- **1.3 Shared components: done.** Button, Switch row, Segmented, Stepper row, List row, Toast (with Undo), Dialog / phone sheet, Avatar stack in apps/web/src/ui/, on the tokens, en/nl/de/ro; `/?components` shows them light and dark as on canvas page 00. No screen uses them yet, so nothing on the stage changes; the room's own BottomSheet (36 uses, game-styled) moves over with the phone steps (3.x).
- **1.4 Growing lists: done.** Shared rules in apps/web/src/ui/growing-lists.ts (tested at every step). Applied now: lobby seats shrink at 13 and 21 and become a name wall past 30 (newest first, 48 and “and N more”); the shared-screen scoreboard goes to two columns past 12 and “and N more” past 16; the host list gets search and an All / Reconnecting filter past 12. Up to 12 players everything looks as before. The “who answered” rule (18, then “+N more”) is ready for the question screens (4.1), which do not show seats yet. Browser test: a room of 40.
- **1.5 Minigame covers: done.** `GameCover` (presentation/game-cover.tsx) draws the 24 default covers from the canvas (colour, dot grid, icon on a frosted tile and large in the corner; colours and icons in game-covers.ts) and takes an uploaded picture when there is one. `GameSymbol` (small badges in the arcade, challenges and the editor preview) now shows the same Lucide icon, which also fixes Speed run's symbol. `/?components` shows all 24. The pickers, lobby, round headers and TV intro start using covers when those screens are built (5.1, 5.2, 8.1–8.2); uploading pictures comes with 9.3.
- **1.6 Formats: done.** The room code shows as KX7-Q2M everywhere it is read: the room header, the host menu's room labels, the QR and big-code labels, the admin's live rooms, the action log and device logs (copying, links and QR codes keep the plain code). Personal keys were already K7QM-4XPT-9RWD everywhere. Browser tests read the dashed header (`dashedCode` in tests/e2e/helpers.ts). The 3 + 3 code boxes come with the join screen (2.1).
- **1.7 Motion: done.** Shared helpers (ui/motion.ts, motion-hooks.tsx, motion.css, state-icons.tsx): popovers grow from their trigger's corner, dialogs from their opener; tab content shifts in the direction moved; TurnIcon, SwapIcon, CopyButton; count-up; rows that move to their new place and slide in; phone sheets that follow a drag and close past a third; reduced-motion versions. Applied now to the app's Dropdown (grows from its button, chevron turns) and the shared Dialog; `/?components` has a Motion card. Sidebars slide when the editor shell gets them (7.1); screens pick up the rest as they move to the shared parts.
- **2.1 Join screen: done (OK'd).** room/join-screen.tsx and room/code-boxes.tsx, checked against all nine boards on page 06 (JoinPhone, …Typing, …Qr, …NoRoom, …Taken, …Asking, …Linked, JoinDesktop, JoinDesktopDark) with the room's answers stubbed and the board's colours laid over the app for the layout check (4–15 % of pixels differ, the rest is named below). Sizes, spacing, type, order and states are the board's: brand and globe + EN on top (on a laptop also What’s new, Arcade and a Host a game button; the column 440 wide in the middle), heading 30 / 36, the code in 3 + 3 boxes (58 / 64 high) with a red ring and the problem under it, the room's name and player count, a 54-high name field with its count, Join (48 high) that looks unavailable until code and name are there but still says what is missing when pressed, “Have a personal key? Sign in” as plain words, “Played with us before? Tap your name” as chips between the name and Join, “Almost in” with the asking card and Use another name, “Playing as …” card, and Host a game · Arcade · What’s new at the bottom of a phone. Default texts now “Join” and “No open room has that code. Check the big screen.” (games that set their own text keep it). Colours stay the site's or the room's look (owner's decision); sizes follow the look's text size and corners never get rounder than the look's. Different from the boards: no “hosted by …” (the server has no host name), the name may be 40 characters (shown /40, the server's limit, the board shows /20), “Take over my seat” stays under Join once the room is known (the canvas has the seat screens but no way in), the local owner sign-in stays, and no phone status bar (that is the phone's own). The join previews in Look & feel and Admin → Join screen still show the old card; they follow with 7.5 and 9.3.
- **2.2 Key and seat reclaim: done.** Four full pages on one shared frame (room/step-page.tsx: Back bar, heading, content, actions pinned at the bottom), checked against all seven boards on page 07 (KeyWelcome, KeySignIn, KeyWrong, KeyLinked, SeatReclaim, SeatWaiting, SeatNone; 4.6–12 % in the board's colours): *Sign in with your key* (people/key-pages.tsx: its own page instead of the small form under Join, the key in groups of four, the problem under the field, I don’t have a key), *This phone now plays as …* (after a key or a personal link, with the person's chips and games played), *Welcome* with the new personal code (card in the look's accent, Copy code, ★ Save as picture, shown-once warning, what it is for), and *Take over your seat* (room/seat-reclaim.tsx: the room and whether the game is on, the free seats as big radio rows with team, points and how long ago the phone left, Almost back while the host is asked, the empty state with Refresh seats). Server (optional, additive): the seat list gives each free seat's team, points (only when the room shows scores) and minutes since its phone left (kept in memory, capped; unknown after a restart) and whether the game started; /api/people/me gives the person's chips and games played. Tests: database tests for both, browser tests updated. Different from the boards: “Question 6” is “Game in progress” (flows branch, so there is no question number), the approval note (“the host will be asked”) is gone as on the board, colours from the look as on the join screen, no phone status bar.
- **2.3 Look builder: done (open points in OPEN_POINTS.md).** players/look-builder.tsx is now a full page as on page 08 (LookChar, LookColour, LookHat, LookPhoto, LookPhotoSending, LookDraw; 10–21 % in the board's colours, the rest is the app's own character drawing): Cancel · Your look · Save on top, Character / Photo / Draw as a segmented control, the character at 150 on a soft glow with Surprise me, the parts as one scrolling row of chips, options as a 4-column grid of cards, colours as 6 circles a row, Photo with a 200 round preview and *Take a selfie* / *Choose a photo* (two buttons, camera and file), the sending state over the photo and on the button, Draw with a round canvas, the 16 colours 8 a row and named sizes (DrawingPad's new optional `namedSizes`; the drawing games are unchanged), Save my look pinned at the bottom. Behaviour unchanged: confirm vs. used at once, drawings and photos sent the same way, finishing when the game starts.
- **3.1 Lobby phone: done (open points in OPEN_POINTS.md).** room/lobby-phone.tsx, checked against LobbyPhone and LobbyPhoneClean (Clean style: 28 % with the header and dock still to come): you at 104 with a pencil badge for Change my look, “You’re in, {name}!” (default text; a game's own text stays), the line under it, everyone's faces and “N players here”, then *Your games*: three quick picks from this phone's history (played last, most played, played N×; side-history.ts, tested), an “All N games” tile and the chip balance. A tile opens that game in the side-games sheet. Colours, fonts and shapes stay the game's style.
- **3.2 Dock always at the bottom: done (open points in OPEN_POINTS.md).** room-extras/phone-dock.tsx: one bar at the bottom in the game's style (blurred surface, 22 corners, icon + short label), checked against DockRound and DockBetween in a real game: between rounds and in the lobby the full bar (Menu — “More” in the lobby — Scores, React, Chat, Sounds in the lobby, Break n/m while the game runs), while the phone is needed the slim bar (Menu, React, Break). Items follow the room settings; the menu's dot shows challenge news. The drawing pad still measures the dock (class phone-dock-bar); browser tests use the new names.
- **3.3 Dock sheets: done (open points in OPEN_POINTS.md).** room-extras/phone-dock.tsx and microphone-test.tsx, checked against DockMenu, DockSettings, DockLanguage and DockMic: the Menu with a “you” card (place, points, team, Change look), tiles four a row, the paused note and This phone · language · Leave (in the style's “bad” colour) at the bottom; a back arrow on every sheet opened from the menu; *This phone* as switch rows (Sound, Effects on/off with the chosen style kept, Vibrate, ★ Bigger text — the round a size up on this phone —, Test my microphone in the lobby); the microphone test as a big round mic with 18 level bars that starts listening when opened; Language with each name in its own words and yours; Players with team and points. Sheet close buttons use the Lucide x.
- **3.4 React: done (open points in OPEN_POINTS.md).** room-extras/reactions.tsx, checked against DockReact: React · Sounds as a segmented control, ★ *Recent* first (the standard reactions this phone sent last, kept on the phone), then *This game's own*, then *All* the standard ones the host allows, 52-high tiles with text stickers two wide, and “Shows on the big screen · n of 6 left for now” at the bottom. The limit (6 per 10 s, the host's number) is unchanged.
- **3.5 Chat photos: partly done (GIFs open, see OPEN_POINTS.md).** ★ A photo button in the chat composer (room channel): the phone redraws the photo as a JPEG of at most 1280 px (no camera data) and sends it; the server accepts only a real JPEG up to 1.5 MB from a player, keeps it with its message in memory (16 a room, 64 MB for all rooms, oldest first; gone with the message after 30 minutes or when the room's chat ends) and serves it only to those who can see the message (private, not cached). Messages show the photo; tapping opens the viewer with Download, Report, and Remove for the host (new moderation action). Database test for all of it.
- **3.6 Break: done; About this round: open (see OPEN_POINTS.md).** room-extras/show-extras.tsx, checked against Rm_breakPhone: the game's break mark in a tinted rounded tile, the title, the line, a time pill with a clock, and for the host Continue the game with “Only you see this button. 6 of 9 voted for the break.”. Same overlay on the shared screen, scaled up.
- **3.7 Side games list: partly done (see OPEN_POINTS.md).** side-games/side-games.tsx, checked against LobbyPhoneGames: the picker is now the board's list: Find a game, filters All / Solo / Against someone / Chips (a coloured dot and the word: teal, orange, yellow), and one row per game with its icon, name and mode tags (read as the button's description); the head-to-head games are in the list and open the challenges. An open game now fills the screen as on page 25 (Back to the list, the game's name, chips, (i), close); the games' own insides (reels, table, coin, packs, leaderboard) keep their old layout for now.
- **3.8 Challenges: partly done (see OPEN_POINTS.md).** side-games/challenges.tsx is a full page as on Side_challenges / Side_newChallenge: Back (to all challenges, or close), the title (“Challenge someone” while making one), the chips; incoming challenges first in the accent with Accept / No thanks across, then *Your challenges* with their action on the right, “Games and replays are only kept while the room is on.”, and Challenge someone pinned at the bottom. A head-to-head game picked in the side games list opens a new challenge for that game.
- **4.1 Question stages: waiting for decisions (OPEN_POINTS.md §19).** Tap-to-save and tiles-by-count change how existing games play.
- **4.6 Loading and errors: started.** The full-screen loader is now the board's (StLoader): the p. mark in a grey tile, “Loading…” under it, a thin bar along the top, in the calm app colours (light or dark with the device) instead of the dark room screen with dots. *This page did not load* (StFailed) is the board's: the plug in an amber tile, Try again / Go to the start, and a short detail line with Copy details; built on a new shared ui/state-page.tsx for the other state screens.

## Order and checkpoints

0. Before anything: take baseline screenshots of every built-in game in every built-in style (shared screen + phone) and save a set of real games, so every later step can be compared against them.
1. Step 1 completely (foundations), then a visual check of 00 against the app, and the baseline comparison: no existing game or style may look or behave differently on the stage.
2. Steps 2–4: a full player night on real phones (join → rounds → results), including 40 players on the test bench.
3. Step 5, then step 6: host a full game with minigames and the mixer.
4. Step 7, then 8 and 9.

★ items that need server work as well as screens (chat pictures, team captain answers, any-minigame challenges, covers upload, simple editor permission, mixer volume points) get their contract and server change in the same step, with tests.
