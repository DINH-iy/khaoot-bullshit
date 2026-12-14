# Build plan: the redesign in the app

How the canvas “Party game redesign” (screens 00–34) gets into the app, step by step. Every step is one small change you can try on its own; nothing waits for a big bang.

- **Redesign** = a screen the app already has, rebuilt to match the canvas.
- **★ New** = something the app doesn’t do yet (the full list is in FEATURES.md).
- Screen numbers match the screen map and canvas pages.

## Match the board (definition of done)

Claude Code (or anyone building) works from the boards, not from memory or the words in this plan. Every board is in the repo: `docs/design/redesign/boards/<page>/<Board>.jpg` (the board at its real size), its source in `canvas-src/<Board>.dc.html` (exact sizes, colours, spacing and texts), and the list in `BOARDS.md`.

For every screen or state a step touches:

1. **Name the boards first.** Before writing code, list the boards from BOARDS.md that the step must match, and read their `.dc.html` sources for the exact values.
2. **Build it, then compare.** Run `npm run design:compare -- <Board> "<url of that screen in the running app>"` for each board (`--signed-in` uses the check copy's owner sign-in; see below for screens that need a room or a menu). It screenshots the app at the board’s size and writes board | app | difference to `test-results/design-compare/`.
3. **Fix until it matches.** Layout, sizes, spacing, type, colours, icons, texts and states must match. Differences that are only real content (names, numbers, the game’s own style on the stage) are fine.
4. **Name every deliberate difference.** If something can’t match (an existing game style must stay, the app lacks the data, a text differs per language), write it with the reason in [DIFFERENCES.md](DIFFERENCES.md) and name it in the step’s summary. Silent changes to the design are not allowed.
5. **Show the side-by-sides.** The step is done when the comparison images are shared and the owner says OK.

**Screens behind a sign-in, a room or a menu** are compared on the *check copy*, a throwaway app with its own database (scripts in `scripts/design/check/`, everything they write in `.local/design-check/`, not in git):

1. `npm run design:check -- start` (runs until stopped; web on 5175, server on 3003), then `npm run design:check -- setup` (signs in as owner, makes the main check game); `types`, `ed`, `empty`, `media`, `studio` make the other check games.
2. `npm run design:compare -- <manifest.json> [Board…]`: a manifest from `scripts/design/manifests/` (one per canvas page, e.g. `m17.json`) lists per board what to open and do (rooms with N phones, host steps, menus, dark mode; the actions are described in `check/batch.mjs`). Board | app | difference go to `.local/design-check/compare/`, a small board | app pair to `.local/design-check/view/`.
3. `npm run design:check -- stop` when done (frees 5175 and 3003, drops its database).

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
- All texts in en, nl, de and ro (apps/web/src/i18n/texts.json; new texts English only for now, see OPEN_POINTS.md).
- Author-facing changes (scene types, settings, look options…) also update the AI instructions in docs/guides/importing-games.md and the text import.
- Each step: npm run check + tests for permissions, scoring and recovery where they change, and the board comparison above.
- **Motion is part of done.** A screen isn’t finished until its menus open from the right corner, its panels slide, its icons show their state and its reduced-motion version works (DESIGN.md §3). Each step checks this on the canvas board and on a real phone.
- No new runtime packages for visuals: icons are copied paths (like presentation/icons.tsx today), covers are images.

**How to read the tables:** a step with a line through it is done. *Partly* and *Mostly* say what is built and what is still open; the per-board list of what is open is OPEN_POINTS.md, kept differences and their reasons are in DIFFERENCES.md. Status as of 11 December 2026 (each table's column says when it was last brought up to date).

## 1. Foundations (everything else stands on these)

| # | Step | Canvas | Where in the app | Status (9 Dec 2026) |
|---|---|---|---|---|
| ~~1.1~~ | ~~**Tokens**: colours (light/dark), type sizes, spacing, radius, motion, reduced motion. Merge DESIGN.md into docs/design/style.md.~~ | DESIGN.md §2–3 | style.css, theme.ts, docs/design/style.md | Done |
| ~~1.2~~ | ~~★ **Lucide icons**: replace the Font Awesome solid set with Lucide outline paths, one Icon component; emoji only for content (reactions, chat, cards). Tinted rounded squares for list icons.~~ | DESIGN.md §10 | presentation/icons.tsx and every FaIcon use | Done. Since 9 Dec the boards’ own drawings lie over Lucide for scene types, view tabs and menu rows |
| ~~1.3~~ | ~~**Shared components**: Button, Switch row, Segmented, Stepper, List row, Toast (with ★ Undo), Dialog/phone sheet shell, Avatar stack (“+N”). One file each in ui/.~~ | 00 | ui/, room-extras/bottom-sheet.tsx | Done |
| ~~1.4~~ | ~~**Growing lists**: seats → smaller seats → name wall “and N more”; host list search/filters after 12; scoreboards 2 columns then “and N more”. ★ no hard limits in the UI.~~ | DESIGN.md §6 | shared helpers used by 15, 17, 20 | Done |
| ~~1.5~~ | ~~★ **Minigame covers**: 24 default covers (colour + icon) and the cover slot (16:10) used by pickers, lobby, headers, TV intro.~~ | 32, DESIGN.md §10 | presentation/game-symbol.tsx → GameCover | Done |
| ~~1.6~~ | ~~**Formats**: room code shown KX7-Q2M, personal key K7QM-4XPT-9RWD everywhere.~~ | DESIGN.md §8 | formatRoomCode and key display | Done |
| ~~1.7~~ | ~~★ **Motion and micro-interactions**: motion tokens and the three curves; menus, popovers and dropdowns grow from their trigger’s corner; sidebars and sheets slide from their edge; icons that show state (chevrons rotate, menu ↔ ✕, + ↔ ✕, sidebar open/closed icons, play/pause, copy → check, refresh spins); list enter/leave/reorder; numbers count up; reduced-motion versions. Built once into the shared components (1.3) and an Icon state helper (1.2), so every screen gets them for free.~~ | DESIGN.md §3 | ui/, presentation/icons.tsx, style.css | Done |

## 2. Players: getting in

| # | Step | Canvas | Notes | Status (9 Dec 2026) |
|---|---|---|---|---|
| ~~2.1~~ | ~~Join screen: code in 3+3 boxes, wrong code, asking the host, name taken, from a QR (just a name); desktop join. ★ Room name, host and player count shown before joining.~~ | 06 | room/join-option.tsx, join-qr.tsx | Done (OK’d). Colours parked: OPEN_POINTS §40 |
| ~~2.2~~ | ~~Key and seat reclaim: sign in with a key, new key shown once, take over your seat, no free seat, waiting for the host.~~ | 07 | people/key-sign-in.tsx, room/seat-reclaim.tsx | Done. Boards not compared again in the rework yet |
| ~~2.3~~ | ~~Look builder: character parts, colour, hat, draw your picture (16 colours, 4 brushes), photo.~~ | 08 | players/look-builder.tsx | Done, with open points. Boards not compared again in the rework yet |

## 3. Players: in the room

| # | Step | Canvas | Notes | Status (9 Dec 2026) |
|---|---|---|---|---|
| ~~3.1~~ | ~~Lobby phone: “You’re in”, your games (3 quick picks + All games), Clean look.~~ | 15 | room/room-screen.tsx | Done, with open points (room bar on top is taller than the board) |
| ~~3.2~~ | ~~★ Dock always at the bottom: full bar between rounds, slim bar (Menu, React, Break) during a round.~~ | 21 | room-extras/phone-dock.tsx | Done, with open points |
| ~~3.3~~ | ~~Dock sheets: Menu, Players, Scores (you pinned), This phone (★ Vibrate, Bigger text), Language, Leave, Microphone test, Soundboard.~~ | 21 | phone-dock.tsx, microphone-test.tsx | Done, with open points (players search, empty scores sheet in the lobby) |
| ~~3.4~~ | ~~React: ★ Recent first, the game’s own, all 20; 6 per 10 s.~~ | 21 | reactions.tsx | Done, with open points |
| 3.5 | ★ Chat with photos and KLIPY GIFs (no video), picture viewer with Download, Report link; nothing kept after the room. | 21 | chat.tsx + server upload/expiry + KLIPY key | Partly: photos work; the phone's chat matches DockChat (9 Dec: bubbles with faces, composer); KLIPY GIFs built 11 Dec (keys in Admin, picker DockGifs), to check with a real key |
| 3.6 | Break (vote, then the break screen on every device, host Continue) and About this round sheet. | 21 | room-extras/show-extras.tsx, room-chrome.tsx | Mostly: Break done; About this round on the phone in every round with the new head line (questions, votes, party choice, duel bets, challenges) (9 Dec, room/round-about.tsx); minigames keep the (i) until step 5 |
| 3.7 | Side games: list with ★ mode filters (Solo, Against someone, Chips; neutral chips, coloured dot), slots, blackjack, heads or tails, packs and reveal, chips, leaderboard, paused-by-the-game bar. ★ “Minigames · 19” instead of Brick Rally only. | 15, 25 | side-games/ | Done (11 Dec 2026), apart from the minigames as side games (step 5) |
| 3.8 | Challenges: incoming + yours, challenge someone. ★ Any minigame as a challenge. | 25 | side-games/challenges.tsx | Partly: the page; any minigame as a challenge open |

## 4. Rounds: phones and the shared screen

| # | Step | Canvas | Notes | Status (10 Dec 2026) |
|---|---|---|---|---|
| ~~4.1~~ | ~~Question stages: tiles (2–4, 3, 5–6), list (7–12), number, order, writing, drawing, upload; time’s up. Shared screen for each, 40 players.~~ | 17 | room/answer-input.tsx, room/question-stage.tsx, room/number-input.tsx, editor/scene/phone-question.tsx | Done (10 Dec): every board of page 17 compared; the number round (server and phone), team rounds (*Mila picked this*), writing, drawing, upload saved, the late list, the shared screen with 40 players; the editor stage shows the room's head, ring and sample seats. QPhone_text and QPhone_order matched; after the host confirms the teams, phones and the shared screen keep the teams board read-only; differences in DIFFERENCES.md §17 |
| ~~4.2~~ | ~~★ Team rounds: only the captain answers; teammates see the captain’s choice.~~ | 17 | answer-input + server rule | Done (9 Dec): the captain's phone answers for the team, teammates see *Choosing…* then the captain's choice, the shared screen shows the team chips; the server already allowed only the captain. Differences in DIFFERENCES.md §17. |
| ~~4.3~~ | ~~Social stages: challenge, duel bets, how it works, party choice, pick teams, vote (one, up to 3, rank).~~ | 18 | vote.tsx, duel.tsx, teams.tsx, route-choice.tsx | Done (9 Dec): phones and shared screen match the boards; differences in DIFFERENCES.md §18 |
| ~~4.4~~ | ~~Media stages: clip controls on the host phone, clip loading/failed (★ Try again or Skip), music round, sound clip, picture, zoom-out, get-ready.~~ | 19 | stage-media.tsx, room/screen-song.tsx, room/get-ready.tsx, room/media-stages.css | Done (10 Dec): zoom-out picture (the phone gets no picture until the reveal) and *Get ready* countdown on the server and screens; MTv_paused, MTv_youtube, MHost_buffer and MHost_error compared; MTv_music and MTv_audio (the shared screen shows a mystery cover or a sound wave instead of a player) and MTv_error (a failed clip stays failed, with “One moment…” and the host's note in the frame) compared; phones get no clip time (DIFFERENCES.md §19) |
| ~~4.5~~ | ~~Reveal and results: ★ your result first (verdict, points, place, ↑1), answer reveal, points this round, scoreboards (9, 40), team scores and celebration, wheel, finale podium and award slides.~~ | 20 | results.tsx, celebration.tsx | Done (10 Dec): the result cards, the phone celebration, a phone scoreboard with 14 players (top nine, then your row) and 40 players in a question round compared, with the boards compared on 9 Dec; RTv_points and RTv_celebrate compared; differences in DIFFERENCES.md §20 |
| ~~4.6~~ | ~~Loading and errors: page loader, slow, did not load, not found, no connection in a round, room closed, seat taken, toasts, ★ shared screen keeps code + QR while reconnecting.~~ | 11 | ui/loader.tsx, ui/state-page.tsx, ui/skeleton.tsx, ui/toasts.tsx, ui/did-not-load.tsx, ui/not-found.tsx, room/room-gone.tsx, lazy-page.tsx, room-chrome.tsx | Done (10 Dec): *Still loading…* after 6 s, did not load (also the host page), not found, the page skeleton on the host page, one toast stack for the whole app (at most 3; bottom right, at the top on a phone), room closed with your place, seat taken, no connection on the phone and the shared screen keeping code and QR. one *did not load* page for every page (also the test bench and admin). Every board of page 11 compared (DIFFERENCES.md §11) |

## 5. Minigames and head-to-head

| # | Step | Canvas | Notes | Status (9 Dec 2026) |
|---|---|---|---|---|
| ~~5.1~~ | ~~**Game kit frame**: How to play → Ready → 3-2-1 → Play → Done → Result; paused; header with cover; team banner; TV intro, live race (9, 40), podium.~~ | 22 | minigames/shared/frame | Done 13 Dec (team banner, race and podium with 5.3) |
| ~~5.2~~ | ~~Minigame draw: highlight runs over the covers, lands, host can choose it instead.~~ | 22 | room/minigame-draw.tsx, server game/minigame-draw.ts | Done 14 Dec (both kinds of draw) |
| 5.3 | The 19 minigames on phone + TV, one control pattern each, choices sized to content. ★ Scrambled arrows, ★ all 4 bus cards + Rainbow, ★ pencil tools, ★ team versions (shared runner, door vote). | 23 | minigames/* | Under way. **Done (14 Dec):** phone play of all 19: Speed run (★ scrambled arrows, ★ shared runner), Stop the clock, Cut the line (scissors bar), Match the angle, Heads or Tails (guess changeable until the flip), Lucky doors (★ door vote), Left or right, Hangman (keyboard), Drive the bus (★ all 4 cards + Rainbow), Tap race (Mg_tap), Reaction, Clap the beat, Brick rally, Perfect circle, Count the dots, Draw the graph, Pass the pencil (★ pencil tools), Undercover. TV boards: Count the dots, Heads or Tails, Hangman, Left or right, Drive the bus (★ new *Cards* setting: each team its own bus, or one bus for all played card by card), Undercover, Pass the pencil. The look's slider style setting removed. Kept differences in DIFFERENCES.md §23. **Still to do:** the step games' phone results and waiting screens; the page-22 team boards (MgPhoneTeam, MgPhoneTeamResult, MgTvTeamPlay, MgTvTeamResult); roulette is 5.4 |
| 5.4 | Roulette: the app’s real wheel and table everywhere, ★ your own chip amount. | 23 | minigames/red-or-black-roulette | Not started |
| 5.5 | Head-to-head: RPS, tic-tac-toe, chess, creature duel, 8-ball (pool pockets as on the canvas), give up, watch and pick, replay. | 24 | head-to-head/ | Not started |

## 6. Host

| # | Step | Canvas | Notes | Status (9 Dec 2026) |
|---|---|---|---|---|
| ~~6.1~~ | ~~Host menu, your games, built-in games, new game, import from text, full guide; owner nav.~~ | 12–14 | hosting/, owner/ | Done (9 Dec 2026): Host page, New game, Import, Your games as its own page (tabs, covers, problems with *Fix in editor →*, •••), the full guide, the owner bar and the built-in covers |
| ~~6.2~~ | ~~Host lobby: players, checks, Start; 120 players with search; “Is this Noor?” requests; host on a phone.~~ | 15 | room-people.tsx, host-player-list.tsx | Done (9 Dec): host lobby in room/host/host-lobby-screen.tsx (players, Start, checks, invite, phones while waiting, phone order and players sheet); shared screen in room/tv-lobby.tsx |
| ~~6.3~~ | ~~Host controls: one big next step, time tools, Pause, Back to the lobby (asks first), ★ Undo toasts, slow connection “not confirmed yet”; host on a phone.~~ | 16 | room/host/ (host-room.tsx, running-order.tsx, round-tools.tsx, host-tabs.tsx, screen-frame.tsx); server running-order.ts, game/undo.ts | Done (10 Dec): every board of page 16 compared; Undo for Close, Reveal and Next on the server; Saved; “Not confirmed yet” retried with the same id; host screens in the app's colours |
| ~~6.4~~ | ~~★ Room settings in 6 short tabs (During the game, Sounds & music, Host tools, While waiting, Joining & invite, This room), desktop + phone.~~ | 16 | room-extras/room-settings.tsx | Done (9 Dec): rows with the switch right, indented sub-settings, “Set by the game”, steppers, the foot (room-extras/room-settings-dialog.tsx, room-settings.tsx) |
| ~~6.5~~ | ~~★ **One mixer**: tracks under each other with volume, Mute, Solo; clips with volume points (+ / −); split, join, move, zoom; scene moments on the timeline; round sounds tab. Opens from the Music tab.~~ | 16 | mixer/ (model, dialog, preview, room mixer); scene-sounds.tsx; contracts media.ts, rooms.ts; server scene-mixes.ts | Done 14 Dec (Advanced mix stays beside it for crossfades) |
| 6.6 | Your words for this room (Hangman words, Undercover pairs). | 16 | room-extras/room-words.tsx | Not started (the words are on the Host tools tab) |

## 7. Editor

| # | Step | Canvas | Notes | Status (9 Dec 2026) |
|---|---|---|---|---|
| ~~7.1~~ | ~~Shell: top bar (Flow / Scene / Look), command menu with Ctrl/⌘ detected, save state, Rehearse, Publish with problems; phone shell and sheets.~~ | 01 | editor/shell/editor-shell.tsx | Done |
| ~~7.2~~ | ~~Flow: scenes and routes, add scene picker, right-click menu, multi-select, empty game, minigame picker; History, Save as prefab, route group colour, Replace scene type; phone list and map.~~ | 02 | editor/flow/ | Done (run 6): every board of page 02 compared; kept differences in DIFFERENCES.md |
| ~~7.3~~ | ~~Scene editor: canvas (text, answers, pictures with handles and snapping), tabs per type, all scene types, try this scene, media library + trim, translations, graph library.~~ | 03 | editor/scene/ | Done (10 Dec): canvas selection, fit-text, Reset position / layout with Undo, text toolbar, snapping and nudge; the Content tab per type, Points tab, Try label, the phone’s *+ Add*, *Saved* as a toast; kept differences in DIFFERENCES.md |
| ~~7.4~~ | ~~Minigame scene: one standard settings panel for all 19; course editor (Speed run), map editor (Brick Rally), 8-ball setup.~~ | 03 | minigame-configuration.tsx, speed-run-course.tsx, map-fields.tsx, pool-configuration.tsx | Done (10 Dec): *Title* on the screens, the rules as `MinigameRule` steppers, the duel’s game card, Brick Rally’s map card, 8-ball’s summary; kept differences in DIFFERENCES.md |
| ~~7.5~~ | ~~Look & feel: style presets, colours with contrast check, answer marks, animations, shapes and background, texts per moment, timer and sliders, save a style; phone.~~ | 04 | editor look | Done: every part, the counts, the phone home and the Save style / Add colour states match their boards (runs 5–6); kept differences in DIFFERENCES.md |
| ~~7.6~~ | ~~Editor dialogs: p. menu, game settings tabs, end awards, copy/export, help and keyboard, songs, reactions and sounds, share and invite, side games, teams, versions, wheels and test spin; phone versions.~~ | 05 | editor/shell/* | Done (10 Dec): *Add songs* as a multi-pick list, the phone Help’s four tabs, the phone share’s wide *Copy link*; kept differences in DIFFERENCES.md |
| ~~7.7~~ | ~~★ **Simple editor**: parts in a list, 9 pre-filled templates, essentials up front, More options, Start a room; per person.~~ | 34 | new editor mode, uses 7.1–7.3 parts | Done (10 Dec): the stage as the plain TV, answer marks with their shape, *Add a picture* and one Music select, the phone’s parts screen with a pinned *Add a part* / *Start a room*; kept differences in DIFFERENCES.md |
| ~~7.8~~ | ~~The mixer (6.5) in the scene’s Music tab and for the game playlist.~~ | 03, 16 | music-fields.tsx | Done 14 Dec (not yet compared with Mixer_deskMuted / Mixer_phoneTiming) |

## 8. Arcade, test bench, tryout

| # | Step | Canvas | Notes | Status (11 Dec 2026) |
|---|---|---|---|---|
| 8.1 | Arcade home (lighter: two actions, open lobbies with covers, two links), open a lobby sheet, join with password, leaderboards. ★ Play alone: any minigame solo. | 26 | arcade/arcade-home.tsx | Not started |
| 8.2 | Arcade lobby: next round card, game picker with covers, game settings sheet, teams, invite, players, lobby settings, scores; player watching. | 27 | arcade/arcade-lobby.tsx | Not started |
| 8.3 | Arcade round: leader tools pill, result for leader and players. | 28 | arcade/arcade-round.tsx | Not started |
| ~~8.4~~ | ~~Test bench: host frame + phones, phone model, real phones too; ★ no 4-phone cap.~~ | 29 | room/test-bench.tsx, room/bench-questions.tsx | Done (11 Dec 2026). Bar, host frame (the host room at 1440 × 900, scaled) and phones as on Bench_4 and Bench_2dark, app tokens light and dark; Phone model with sizes; *Real phones too* switch; phones without the cap (scroll past 4, any phone reloads). Added: question navigation (previous, next, a list of every question, and the host screen's running order as buttons) through the server's bench-only `stage.jump` (practice rooms, and live rooms whose players are all bench phones); leaving a question reveals it and gives its points as Next does, playing one again replaces its points. *Try this question* now opens the whole draft at that question. Compared with `m8x.json` (`npm run design:check -- prep-bench`): layout matches, differences in DIFFERENCES.md §29 |
| 8.5 | Minigame tryout bar (8-ball options, free play). | 30 | room/tryout/controls.tsx | Not started |

## 9. Admin and the rest

| # | Step | Canvas | Notes | Status (9 Dec 2026) |
|---|---|---|---|---|
| 9.1 | ★ Admin sidebar (People / Content / System, counts that need you). | 31–33 | admin/admin-page.tsx, owner-nav | Not started |
| 9.2 | People: list, add a person, key shown once, person page with ★ Simple editor switch, groups, roles, leaderboard. | 31 | admin/people-panel.tsx, person-page.tsx… | Not started (only the Simple editor switch on a person’s page) |
| 9.3 | Content: feedback list + detail, chips & packs, join screen, ★ minigame covers upload. | 32 | admin/feedback-list.tsx, packs-panel.tsx, join-look-panel.tsx | Not started |
| 9.4 | System: live rooms, health (one verdict), device logs, storage + clean up, action log. | 33 | admin/system-panels.tsx, logs-panel.tsx | Not started |
| 9.5 | Patch notes (★ area filters, search, new since your last visit) and Feedback (point at something, sheet on phone). | 09, 10 | patch-notes/, feedback/ | Not started |

## Good to know

What is done is in the tables above; what is open is in OPEN_POINTS.md. This is only what later steps need.

- **Checking the stage against the baseline.** `BASELINE_SHOTS=<folder> BASELINE_STYLE_FILE=.local/baseline-styles.json npm run test:e2e -- redesign-baseline --project=desktop-chrome --workers=4` plays every built-in game in the saved custom look and saves the shared screen and a phone at each host step (built-in styles too with `BASELINE_PRESETS`); `node scripts/design/compare-baseline.mjs <before> <after>` lists what differs, and `npm run design:check -- presets` makes before | after sheets of the 15 built-in styles. Noise to expect: the room-code and timer masks change width, ordering rounds shuffle (so scores and awards differ), some minigame results vary.
- **Shared parts to build with.** apps/web/src/ui/: Button, Switch row, Segmented, Stepper row, List row, Toast (with Undo), Dialog / phone sheet, Avatar stack, state page; motion (motion.ts, motion-hooks.tsx, motion.css, state-icons.tsx); growing lists (growing-lists.ts). `Icon` (presentation/icons.tsx, the boards' drawings over Lucide), `GameCover` (presentation/game-cover.tsx). `/?components` shows them light and dark. Room codes read KX7-Q2M (browser tests: `dashedCode` in tests/e2e/helpers.ts).
- **Owner's decisions (9 Dec 2026).** Dark Studio stays the site's default. The join screen's colours stay the site's or the room's. **Changed on 10 Dec 2026:** the host's own screens (host lobby, host controls, Room settings) use the app's colours, light or dark with the app setting; the game's look is only for what the room sees (the shared screen, the phones, and the shared screen in the host's frame). The phone Flow opens on the list. With Save on tap the last tap counts (it costs speed); the 3 s close after the last answer stays a setting; imported games keep the *Save answer* button unless they say `"saveOnTap": true`. The owner bar came with 6.1; the admin pages stay in its p. menu until the admin sidebar (9.1). **Added on 11 Dec 2026:** Simple editor users keep the full *Your games* page (no simpler version). Studio games made on 8–9 Dec are migrated to the boards' answer shapes and flat tiles (an exception to rule one, with a migration and its test). The dock's first item is *Menu* everywhere. A new default (the board's cigarette break icon) applies to new games only. Any minigame alone or as a challenge comes with step 5. Own awards are an optional award kind in the game file. Board 00's foundation details match the board except where a style test or accessibility rule says otherwise. The test bench's lobby has no running order (the bench bar covers it). Comparison scripts live in `scripts/design/`, without secrets or generated state in git. KLIPY GIFs: phones call KLIPY directly; the owner adds KLIPY API keys in Admin, several if wanted, and a phone moves on to the next key when one hits its rate limit. Packs open with a button as well as by tearing the seal (decision 18). When a round starts, a side game closes so the round has the phone; opened during the round it shows paused and locked until the round is done with the player (decision 19). **Added on 13 Dec 2026:** a round is its own scene type (*Round*): it starts the round, the round count follows these scenes, and it is the round's intro on the shared screen; the *Starts a new round* switch on other scenes goes, existing games are migrated. Placement controls (such as *Answer to position*) leave the scene panel for a menu in the bar above the canvas, for every scene type. The host's Music tab lists every playing track inline with its own controls (no dialog), before the mixer (6.5). The end awards get host controls (previous / next, auto-cycle on or off, seconds per award), with auto-cycle and speed also set in the game's settings and overridable by the host. Built 13 Dec: the Music tab (one music track plays at a time: the song now, then the game playlist with *Play now*) and the award controls (`awardsAuto`, `awardSeconds` in the game; the room keeps the host's choice). Built 13 Dec too: the Round scene type (round graphic or own design, its name, number or *The final round*, moves on by itself or waits; drafts migrated by `20261213120000_round_scenes`). Built 13 Dec too: the placement menu (*Position* in the bar above the canvas: pick an item, exact X, Y, width, height and rotation, *Back to its automatic place*); the item panels lost their number fields. **Added on 13 Dec 2026 (step 5.1):** every minigame gets the *Ready* moment (How to play with *I’m ready*; it starts when everyone is ready or after 15 s), existing games included; a scene setting can turn it off. Team scoring for minigames (best, average or total; the team banner, team race and team podium) comes with 5.3. Each signed-in player's best result per minigame is stored, so the phone result can show *Your best ever*. **Added on 13 Dec 2026 (review):** a team scene after teams were picked plays with those teams (no second pick), unless its own split has exact sizes (one against the rest, 2v2…). The Round graphic is edited in place, and *Make it my own* turns it into text boxes. The wheel's note stays until the host clears it, with a per-wheel default. New round graphics: Spotlight & curtain, Number slam, Neon sign, Film countdown. The editor's scene preview must equal the game's screen (shared screen and phone): the editor draws the room's own screen with sample players and its edit handles on top, scene type by scene type, each with a check that compares the editor with the game. A challenge shows the author's text at its own size, with the head chip and slim chips for the points and *The host judges* (no big microphone), in the editor and the game alike. **14 Dec 2026 (step 6.5, the mixer):** the host may change everything in the mixer during a game, for that scene in that room only (kept with the room, the saved game unchanged); Drumroll/Applause-style tracks are free sound tracks an author adds from the library and places anywhere on the scene's timeline (the round sounds stay in the Sounds tab); scene moments are markers placed from the scene's timer, and the scene song's start and end snap to a moment (today's timing setting) so it follows the real moment in the room, other clips stay at fixed seconds; Mute is saved, Solo is only for listening in the mixer. **14 Dec 2026 (step 5.2, the minigame draw):** a draw in one scene opens on its games' cards with nothing drawn; the host taps *Draw a game* (or the scene's timer draws after 20 s) or *Choose it myself*; every screen runs the highlight, lands, shows *Next up* and then the game's Ready moment follows. A party choice that draws a route has the same look, with each route's minigame cover (a route that does not start with one minigame gets a plain card). **14 Dec 2026 (step 5.3):** Tap race on the phone follows board Mg_tap (the count, the place and gap, bars for the players just ahead and behind) instead of MgPhonePlay. A Heads or Tails guess can change until the guesses close. Cut the Line follows the board's scissors bar, not the look's slider style. The slider style setting goes from the editor and the AI instructions (older games that have it still load; it does nothing). Count the dots: the standard random count is 20–120 (was 50–500); the dots come in mixed sizes, the largest smaller in dense patterns so dots never touch; on the shared screen the field fills the width (board MgTv_dots). Drive the bus gets a *Cards* setting: each team its own bus (the default, a row of cards per team on the shared screen) or one bus for all (the same four cards, a card turning once every team has guessed it, as board MgTv_bus).

## Order and checkpoints

Changed on 7 December 2026 (owner): **the editor comes first; the arcade and the admin pages are done last.**

0. ~~Baseline screenshots of every built-in game in every built-in style.~~
1. ~~Step 1 (foundations), checked against 00 and the baseline.~~
2. Steps 2–3 (players getting in, in the room): 2.1–3.4 done; 3.5 chat, 3.6 break and About this round, 3.7 side games and 3.8 challenges partly (see their rows); open points in OPEN_POINTS.md.
3. ~~Step 6.1 (host menu).~~
4. ~~Step 7 (editor).~~ 7.1–7.7 done (10 Dec 2026); 7.8 done 14 Dec with the mixer (6.5).
5. **Now: 5.3–5.5 (the minigames, roulette, head-to-head), then 6.6 *Your words*, 8.5 (tryout).** ~~5.1 game kit~~ (13–14 Dec), ~~5.2 minigame draw~~, ~~6.5 mixer~~ and ~~7.8 mixer in the editor~~ (14 Dec) are done. Done from this point: step 4 (rounds, 10 Dec), 6.2–6.4 (host lobby, controls, room settings, 9–10 Dec), 8.4 (test bench, 11 Dec).
6. **Last: 8.1–8.3 (arcade) and 9 (admin, patch notes, feedback).**

★ items that need server work as well as screens (chat pictures, team captain answers, any-minigame challenges, covers upload, simple editor permission, mixer volume points) get their contract and server change in the same step, with tests.
