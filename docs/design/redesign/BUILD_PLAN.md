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

- Read DESIGN.md (the redesign rules) and the app’s docs/design/style.md before a screen; step 1.1 merges the two so there is one source.
- Build phone and desktop together from the same parts; phone previews keep the shared Phone model picker (AGENTS.md).
- All texts in en, nl, de and ro (the app’s defineTexts).
- Author-facing changes (scene types, settings, look options…) also update the AI instructions in docs/guides/importing-games.md and the text import.
- Each step: npm run check + tests for permissions, scoring and recovery where they change, and the board comparison above.
- **Motion is part of done.** A screen isn’t finished until its menus open from the right corner, its panels slide, its icons show their state and its reduced-motion version works (DESIGN.md §3). Each step checks this on the canvas board and on a real phone.
- No new runtime packages for visuals: icons are copied paths (like presentation/icons.tsx today), covers are images.

## 1. Foundations (everything else stands on these)

| # | Step | Canvas | Where in the app |
|---|---|---|---|
| ~~1.1~~ | ~~**Tokens**: colours (light/dark), type sizes, spacing, radius, motion, reduced motion. Merge DESIGN.md into docs/design/style.md.~~ | DESIGN.md §2–3 | style.css, theme.ts, docs/design/style.md |
| ~~1.2~~ | ~~★ **Lucide icons**: replace the Font Awesome solid set with Lucide outline paths, one Icon component; emoji only for content (reactions, chat, cards). Tinted rounded squares for list icons.~~ | DESIGN.md §10 | presentation/icons.tsx and every FaIcon use |
| ~~1.3~~ | ~~**Shared components**: Button, Switch row, Segmented, Stepper, List row, Toast (with ★ Undo), Dialog/phone sheet shell, Avatar stack (“+N”). One file each in ui/.~~ | 00 | ui/, room-extras/bottom-sheet.tsx |
| ~~1.4~~ | ~~**Growing lists**: seats → smaller seats → name wall “and N more”; host list search/filters after 12; scoreboards 2 columns then “and N more”. ★ no hard limits in the UI.~~ | DESIGN.md §6 | shared helpers used by 15, 17, 20 |
| ~~1.5~~ | ~~★ **Minigame covers**: 24 default covers (colour + icon) and the cover slot (16:10) used by pickers, lobby, headers, TV intro.~~ | 32, DESIGN.md §10 | presentation/game-symbol.tsx → GameCover |
| ~~1.6~~ | ~~**Formats**: room code shown KX7-Q2M, personal key K7QM-4XPT-9RWD everywhere.~~ | DESIGN.md §8 | formatRoomCode and key display |
| ~~1.7~~ | ~~★ **Motion and micro-interactions**: motion tokens and the three curves; menus, popovers and dropdowns grow from their trigger’s corner; sidebars and sheets slide from their edge; icons that show state (chevrons rotate, menu ↔ ✕, + ↔ ✕, sidebar open/closed icons, play/pause, copy → check, refresh spins); list enter/leave/reorder; numbers count up; reduced-motion versions. Built once into the shared components (1.3) and an Icon state helper (1.2), so every screen gets them for free.~~ | DESIGN.md §3 | ui/, presentation/icons.tsx, style.css |

## 2. Players: getting in

| # | Step | Canvas | Notes |
|---|---|---|---|
| ~~2.1~~ | ~~Join screen: code in 3+3 boxes, wrong code, asking the host, name taken, from a QR (just a name); desktop join. ★ Room name, host and player count shown before joining.~~ | 06 | room/join-option.tsx, join-qr.tsx |
| ~~2.2~~ | ~~Key and seat reclaim: sign in with a key, new key shown once, take over your seat, no free seat, waiting for the host.~~ | 07 | people/key-sign-in.tsx, room/seat-reclaim.tsx |
| ~~2.3~~ | ~~Look builder: character parts, colour, hat, draw your picture (16 colours, 4 brushes), photo.~~ | 08 | players/look-builder.tsx |

## 3. Players: in the room

| # | Step | Canvas | Notes |
|---|---|---|---|
| ~~3.1~~ | ~~Lobby phone: “You’re in”, your games (3 quick picks + All games), Clean look.~~ | 15 | room/room-screen.tsx |
| ~~3.2~~ | ~~★ Dock always at the bottom: full bar between rounds, slim bar (Menu, React, Break) during a round.~~ | 21 | room-extras/phone-dock.tsx |
| ~~3.3~~ | ~~Dock sheets: Menu, Players, Scores (you pinned), This phone (★ Vibrate, Bigger text), Language, Leave, Microphone test, Soundboard.~~ | 21 | phone-dock.tsx, microphone-test.tsx |
| ~~3.4~~ | ~~React: ★ Recent first, the game’s own, all 20; 6 per 10 s.~~ | 21 | reactions.tsx |
| ~~3.5~~ | ~~★ Chat with photos and KLIPY GIFs (no video), picture viewer with Download, Report link; nothing kept after the room.~~ | 21 | chat.tsx + server upload/expiry + KLIPY key |
| ~~3.6~~ | ~~Break (vote, then the break screen on every device, host Continue) and About this round sheet.~~ | 21 | room-extras/show-extras.tsx, room-chrome.tsx |
| ~~3.7~~ | ~~Side games: list with ★ mode filters (Solo, Against someone, Chips; neutral chips, coloured dot), slots, blackjack, heads or tails, packs and reveal, chips, leaderboard, paused-by-the-game bar. ★ “Minigames · 19” instead of Brick Rally only.~~ | 15, 25 | side-games/ |
| ~~3.8~~ | ~~Challenges: incoming + yours, challenge someone. ★ Any minigame as a challenge.~~ | 25 | side-games/challenges.tsx |

## 4. Rounds: phones and the shared screen

| # | Step | Canvas | Notes |
|---|---|---|---|
| ~~4.1~~ | ~~Question stages: tiles (2–4, 3, 5–6), list (7–12), number, order, writing, drawing, upload; time’s up. Shared screen for each, 40 players.~~ | 17 | room/answer-input.tsx, stage views |
| ~~4.2~~ | ~~★ Team rounds: only the captain answers; teammates see the captain’s choice.~~ | 17 | answer-input + server rule |
| ~~4.3~~ | ~~Social stages: challenge, duel bets, how it works, party choice, pick teams, vote (one, up to 3, rank).~~ | 18 | vote.tsx, duel.tsx, teams.tsx, route-choice.tsx |
| ~~4.4~~ | ~~Media stages: clip controls on the host phone, clip loading/failed (★ Try again or Skip), music round, sound clip, picture, zoom-out, get-ready.~~ | 19 | stage-media.tsx |
| ~~4.5~~ | ~~Reveal and results: ★ your result first (verdict, points, place, ↑1), answer reveal, points this round, scoreboards (9, 40), team scores and celebration, wheel, finale podium and award slides.~~ | 20 | results.tsx, celebration.tsx |
| ~~4.6~~ | ~~Loading and errors: page loader, slow, did not load, not found, no connection in a round, room closed, seat taken, toasts, ★ shared screen keeps code + QR while reconnecting.~~ | 11 | lazy-page.tsx, room-chrome.tsx |

## 5. Minigames and head-to-head

| # | Step | Canvas | Notes |
|---|---|---|---|
| ~~5.1~~ | ~~**Game kit frame**: How to play → Ready → 3-2-1 → Play → Done → Result; paused; header with cover; team banner; TV intro, live race (9, 40), podium.~~ | 22 | minigames/shared |
| ~~5.2~~ | ~~Minigame draw: highlight runs over the covers, lands, host can choose it instead.~~ | 22 | room/minigame-draw.tsx |
| ~~5.3~~ | ~~The 19 minigames on phone + TV, one control pattern each, choices sized to content. ★ Scrambled arrows, ★ all 4 bus cards + Rainbow, ★ pencil tools, ★ team versions (shared runner, door vote).~~ **Done 21 Dec** (with the page-22 team boards). | 23 | minigames/* |
| ~~5.4~~ | ~~Roulette: the app’s real wheel and table everywhere, ★ your own chip amount.~~ **Done 21 Dec** (the round, side games and the editor's practice share one wheel and table; Mg_roulette, Mg_rouletteCustom and MgTv_roulette compared). | 23 | minigames/red-or-black-roulette |
| ~~5.5~~ | ~~Head-to-head: RPS, tic-tac-toe, chess, creature duel, 8-ball (pool pockets as on the canvas), give up, watch and pick, replay.~~ **Built 21 Dec**: phone boards in the challenges (H2H_rps, _ttt, _chess, _creature, _giveup, _result; ★ *Offer a draw* in chess and ★ *Rematch*), watch and pick (H2H_pick) and the shared screen (H2HTv_*) in room duels; pool's upright controls moved to OPEN_POINTS. | 24 | head-to-head/ |
| 5.6 | ★ **New minigames** (33 ideas): build them one at a time on the game kit, each as its own step with its phone and TV boards. Start with the ones that reuse existing parts (Hangman with the host’s word, Five Letters, Count the Crowd, Memory Grid, Follow the Signal, Share or Snatch, Secret Auction), then the team games (Codebreaker team vs team, Control Room, Split it Evenly, Shadow Match), then the action games (Stack Attack, Flap, Runner, Kart Dash…). | 35 | minigames/<new-game>/ + contracts + server rules |
| 5.7 | ★ **Where in the world?** (page 42, canvas part 2): a new minigame. Players drop a pin on a globe that turns into a street map as they zoom (Globe / Flat map switch), the shared screen hides pins until time is up, then flies past everyone’s pins, lands the flag, draws curved flight paths and zooms to the closest three. Points halve every N km. The answer can be a spot or an area (city, region, country): inside is spot on, outside counts to the edge. Map: MapLibre GL JS (globe projection) + OpenStreetMap vector tiles (OpenFreeMap to start, Protomaps self-hosted later), outlines from Overture Maps divisions in our database, “© OpenStreetMap” on every map. Read the yellow note on page 42. **First version built 22 Dec** (on the older page 42); rebuilt on 5.8 to pages 42–48. | 22, 42 | minigames/where-in-the-world/ + contracts (map answer, scoring kind “halve”, km) + server scoring |
| 5.8 | ★ **Map foundation** (build before 5.7): the shared map part on MapLibre (globe and flat, pins, curved paths, circles for big groups), our own country shapes as the Dutch government sees them, the simple map that ships with the app, map colours from the game style and Look › Map. | 42, 47, 48 | assets/geo, presentation/look.tsx, editor/look |
| 5.9 | ★ **Places**: by hand, packs, surprise me, players’ photos; the Choose places window; several places in one scene; By distance in Points; the map’s Reveal settings; steps before and after for a map. | 43, 46 | editor/scene, contracts |
| 5.10 | ★ **What players see**: full map, coastlines, blind, fog of war with its radius. | 44, 46 | Configure minigame › Map |
| 5.11 | ★ **When it goes differently**: no pin, joining late, 30+ players, live team pins, loading problems, and the host’s Places list. Parts belong to 5.7 to 5.9; this step checks them all. | 48 | room/host, room/phone |
| 5.12 | ★ **Street view** as the clue (Mapillary; Google only with the owner’s own key). | 45, 46, 48 | admin keys, minigame |
| 5.13 | ★ **The other map games**, one at a time: whose flag, whose shape, which way, neighbours, hot and cold, paint it, where and how many. | 44, 46 | minigames/* |
| 5.14 | ★ **Territory**: the team mode, its step after the reveal, battles with questions about the country, the question file and its script, the other teams’ phones, the host’s battle panel. | 44, 46, 48 | contracts AFTER_STEPS, team mode |
| 5.15 | ★ **Map games in the arcade**: the lobby pick and settings, a round of several places that moves on by itself, the reveal on every phone, places on the result page, Territory as one game, the country duel, the laptop layout. Today’s five only if the owner says yes. | 49 | arcade/*, contracts/arcade.ts |

## 6. Host

| # | Step | Canvas | Notes |
|---|---|---|---|
| ~~6.1~~ | ~~Host menu, your games, built-in games, new game, import from text, full guide; owner nav.~~ | 12–14 | hosting/, owner/ |
| ~~6.2~~ | ~~Host lobby: players, checks, Start; 120 players with search; “Is this Noor?” requests; host on a phone.~~ | 15 | room-people.tsx, host-player-list.tsx |
| ~~6.3~~ | ~~Host controls: one big next step, time tools, Pause, Back to the lobby (asks first), ★ Undo toasts, slow connection “not confirmed yet”; host on a phone.~~ | 16 | room-screen.tsx |
| ~~6.4~~ | ~~★ Room settings in 6 short tabs (During the game, Sounds & music, Host tools, While waiting, Joining & invite, This room), desktop + phone.~~ | 16 | room-extras/room-settings.tsx |
| ~~6.5~~ | ~~★ **One mixer**: tracks under each other with volume, Mute, Solo; clips with volume points (+ / −); split, join, move, zoom; scene moments on the timeline; round sounds tab. Opens from the Music tab. Boards: page 36 (MU_mixer); shared music parts on MU_parts.~~ | 16, 36 | presentation/track-sequence.tsx grows into the mixer; audio-controls.tsx |
| ~~6.6~~ | ~~Your words for this room (Hangman words, Undercover pairs).~~ **Done 21 Dec.** | 16 | room-extras/room-words.tsx |

## 7. Editor

| # | Step | Canvas | Notes |
|---|---|---|---|
| ~~7.1~~ | ~~Shell: top bar (Flow / Scene / Look), command menu with Ctrl/⌘ detected, save state, Rehearse, Publish with problems; phone shell and sheets.~~ | 01 | editor/shell/editor-shell.tsx |
| ~~7.2~~ | ~~Flow: scenes and routes, add scene picker, right-click menu, multi-select, empty game, minigame picker; History, Save as prefab, route group colour, Replace scene type; phone list and map.~~ | 02 | editor/flow/ |
| ~~7.3~~ | ~~Scene editor: canvas (text, answers, pictures with handles and snapping), tabs per type, all scene types, try this scene, media library + trim, translations, graph library.~~ | 03 | editor/scene/ |
| ~~7.4~~ | ~~Minigame scene: one standard settings panel for all 19; course editor (Speed run), map editor (Brick Rally), 8-ball setup.~~ | 03 | minigame-configuration.tsx, speed-run-course.tsx, map-fields.tsx, pool-configuration.tsx |
| ~~7.5~~ | ~~Look & feel: style presets, colours with contrast check, answer marks, animations, shapes and background, texts per moment, timer and sliders, save a style; phone.~~ | 04 | editor look |
| ~~7.6~~ | ~~Editor dialogs: p. menu, game settings tabs, end awards, copy/export, help and keyboard, songs, reactions and sounds, share and invite, side games, teams, versions, wheels and test spin; phone versions.~~ | 05 | editor/shell/* |
| ~~7.7~~ | ~~★ **Simple editor**: parts in a list, 9 pre-filled templates, essentials up front, More options, Start a room; per person.~~ | 34 | new editor mode, uses 7.1–7.3 parts |
| ~~7.8~~ | ~~The mixer (6.5) in the scene’s Music tab and for the game playlist; the whole music family on page 36: Music & sounds page, scene Music tab (4 modes), library picker, media library, “Plays: one at random from a folder”, moment sounds track. Read the functional-change note on page 36.~~ | 03, 16, 36 | music-fields.tsx |
| ~~7.9~~ | ~~★ Steps before and after a scene (page 37): title card, scoreboard first, who got it right, points this round, leader in the game’s look; editor strip with + Before / + After, step settings, Remove step; host Next / Start the round.~~ | 03, 18, 20, 37 | scene editor strip, stage results |
| ~~7.10~~ | ~~★ Guides (page 38): fifth part of Help & shortcuts; chapters, search, topics with steps; “Show me” highlight with scrim cut-out, pulsing ring and bubble (targets named with data-guide); GuidePic drawings from tokens; phone sheet.~~ | 05, 38 | help dialog, a guide registry, highlight overlay |
| ~~7.11~~ | ~~Look & feel › Fonts (LookDesktopFonts, page 04): the look’s two fonts as pickers with samples; Headings / Body text / Small text cards with live sample, font, size stepper, weight, colour (follows the look or fixed), In capitals, Back to the look; the stage outlines the kind being edited.~~ | 04 | look fonts section |
| ~~7.12~~ | ~~★ Pick teams in the room (page 39): Make teams (players pick / drawn / host drags; captains assigned or elected with votes), Set up (name, colour with taken ones locked, celebration), Final teams; shared screen, phones and host, with the three-step stepper on each.~~ | 18, 39 | room/teams.tsx, host/primary-step.ts |
| ~~7.13~~ | ~~★ Host round tools (page 40): a Round tab in the host room’s right column for judging (points, places, categories), photos/drawings one by one with a tile grid, writing answers, answer checks and the duel; same tools in a sheet on the host phone.~~ **Done 21 Dec.** | 16, 40 | room-screen.tsx hostPanels, results.tsx JudgePanel, show-answers.tsx, answer-checks.tsx, duel.tsx, host/host-room.tsx |
| 7.14 | ★ Showing off (page 41): player pictures, GIFs, videos and drawings one by one and all at once on the shared screen, voting on pictures, the phones while it shows (yours on screen, reactions), and the gallery page with lightbox and Download all. | 20, 41 | results.tsx result cards, vote.tsx, game-gallery/ |

## 8. Arcade, test bench, tryout

| # | Step | Canvas | Notes |
|---|---|---|---|
| ~~8.1~~ | ~~Arcade home (lighter: two actions, open lobbies with covers, two links), open a lobby sheet, join with password, leaderboards. ★ Play alone: any minigame solo.~~ **Done 21 Dec.** | 26 | arcade/arcade-home.tsx |
| ~~8.2~~ | ~~Arcade lobby: next round card, game picker with covers, game settings sheet, teams, invite, players, lobby settings, scores; player watching.~~ **Built 21 Dec**, compared with `scripts/design/manifests/m27.json`; kept differences in DIFFERENCES §27. | 27 | arcade/arcade-lobby.tsx |
| ~~8.3~~ | ~~Arcade round: leader tools pill, result for leader and players.~~ **Done 21 Dec.** | 28 | arcade/arcade-round.tsx, arcade/arcade-result.tsx |
| ~~8.4~~ | ~~Test bench: host frame + phones, phone model, real phones too; ★ no 4-phone cap.~~ | 29 | room/test-bench.tsx |
| ~~8.5~~ | ~~Minigame tryout bar (8-ball options, free play).~~ **Done 22 Dec.** | 30 | room/tryout/controls.tsx, room/test-bench.tsx |

## 9. Admin and the rest

| # | Step | Canvas | Notes |
|---|---|---|---|
| ~~9.1~~ | ~~★ Admin sidebar (People / Content / System, counts that need you).~~ | 31–33 | admin/admin-page.tsx, owner-nav |
| ~~9.2~~ | ~~People: list, add a person, key shown once, person page with ★ Simple editor switch, groups, roles, leaderboard.~~ | 31 | admin/people-panel.tsx, person-page.tsx… |
| ~~9.3~~ | ~~Content: feedback list + detail, chips & packs, join screen, ★ minigame covers upload.~~ | 32 | admin/feedback-list.tsx, packs-panel.tsx, join-look-panel.tsx |
| ~~9.4~~ | ~~System: live rooms, health (one verdict), device logs, storage + clean up, action log.~~ | 33 | admin/system-panels.tsx, logs-panel.tsx |
| ~~9.5~~ | ~~Patch notes (★ area filters, search, new since your last visit) and Feedback (point at something, sheet on phone).~~ | 09, 10 | patch-notes/, feedback/ |

## Order and checkpoints

0. Before anything: take baseline screenshots of every built-in game in every built-in style (shared screen + phone) and save a set of real games, so every later step can be compared against them.
1. Step 1 completely (foundations), then a visual check of 00 against the app, and the baseline comparison: no existing game or style may look or behave differently on the stage.
2. Steps 2–4: a full player night on real phones (join → rounds → results), including 40 players on the test bench.
3. Step 5, then step 6: host a full game with minigames and the mixer.
4. Step 7, then 8 and 9.

★ items that need server work as well as screens (chat pictures, team captain answers, any-minigame challenges, covers upload, simple editor permission, mixer volume points) get their contract and server change in the same step, with tests.
