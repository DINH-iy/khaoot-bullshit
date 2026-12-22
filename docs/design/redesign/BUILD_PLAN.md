# Build plan: the redesign in the app

How the redesign canvases get into the app, step by step. Every step is one small change you can try on its own.

- **★ New** = something the app doesn’t do yet (the full list is in FEATURES.md).
- Step numbers match the canvas pages; the numbers of finished steps are not reused.

**Built so far (22 December 2026):** steps 1–4, 5.1–5.5, 5.8 (the map foundation), 6, 7.1–7.13, 8 and 9. What each one covered is in git history (the tag `redesign-boards` holds the plan with every row); what is still open about them is in OPEN_POINTS.md, and kept differences from their boards in DIFFERENCES.md.

## Match the board (definition of done)

Claude Code (or anyone building) works from the boards, not from memory or the words in this plan. The boards of the steps still to build are in the repo: `docs/design/redesign/boards/<page>/<Board>.jpg` (the board at its real size), its source in `canvas-src/<Board>.dc.html` (exact sizes, colours, spacing and texts), and the list in `BOARDS.md`. Boards, sources and check manifests (`scripts/design/manifests/`) of finished pages were removed on 22 December 2026; get any of them back from the tag `redesign-boards` (`git checkout redesign-boards -- <path>`) when a finished screen changes.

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

- Read DESIGN.md (the redesign rules) and the app’s docs/design/style.md before a screen.
- Build phone and desktop together from the same parts; phone previews keep the shared Phone model picker (AGENTS.md).
- All texts in en, nl, de and ro (apps/web/src/i18n/texts.json).
- Author-facing changes (scene types, settings, look options…) also update the AI instructions in docs/guides/importing-games.md and the text import.
- Each step: npm run check + tests for permissions, scoring and recovery where they change, and the board comparison above.
- **Motion is part of done.** A screen isn’t finished until its menus open from the right corner, its panels slide, its icons show their state and its reduced-motion version works (DESIGN.md §3). Each step checks this on the canvas board and on a real phone.
- No new runtime packages for visuals: icons are copied paths (like presentation/icons.tsx today), covers are images.

## Steps still to build

In this order: the map rounds first (5.7, then 5.9 to 5.15, owner 22 Dec); the order of 5.6 and 7.14 is not decided yet.

| # | Step | Canvas | Where in the app |
|---|---|---|---|
| 5.7 | ★ **Where in the world?** (page 42, canvas part 2): a new minigame. Players drop a pin on a globe that turns into a street map as they zoom (Globe / Flat map switch), the shared screen hides pins until time is up, then flies past everyone’s pins, lands the flag, draws curved flight paths and zooms to the closest three. Points halve every N km. The answer can be a spot or an area (city, region, country): inside is spot on, outside counts to the edge. Map: MapLibre GL JS (globe projection) + OpenStreetMap vector tiles (OpenFreeMap to start, Protomaps self-hosted later), outlines from Overture Maps divisions in our database, “© OpenStreetMap” on every map. Read the yellow note on page 42. **First version built 22 Dec** on the older page 42; still to rebuild on the 5.8 map to pages 42–48. | 22, 42 | minigames/where-in-the-world/ + contracts (map answer, scoring kind “halve”, km) + server scoring |
| 5.9 | ★ **Places**: by hand, packs, surprise me, players’ photos; the Choose places window; several places in one scene; By distance in Points; the map’s Reveal settings; steps before and after for a map. | 43, 46 | editor/scene, contracts |
| 5.10 | ★ **What players see**: full map, coastlines, blind, fog of war with its radius. | 44, 46 | Configure minigame › Map |
| 5.11 | ★ **When it goes differently**: no pin, joining late, 30+ players, live team pins, loading problems, and the host’s Places list. Parts belong to 5.7 to 5.9; this step checks them all. | 48 | room/host, room/phone |
| 5.12 | ★ **Street view** as the clue (Mapillary; Google only with the owner’s own key). | 45, 46, 48 | admin keys, minigame |
| 5.13 | ★ **The other map games**, one at a time: whose flag, whose shape, which way, neighbours, hot and cold, paint it, where and how many. | 44, 46 | minigames/* |
| 5.14 | ★ **Territory**: the team mode, its step after the reveal, battles with questions about the country, the question file and its script, the other teams’ phones, the host’s battle panel. | 44, 46, 48 | contracts AFTER_STEPS, team mode |
| 5.15 | ★ **Map games in the arcade**: the lobby pick and settings, a round of several places that moves on by itself, the reveal on every phone, places on the result page, Territory as one game, the country duel, the laptop layout. Today’s five only if the owner says yes. | 49 | arcade/*, contracts/arcade.ts |
| 5.6 | ★ **New minigames** (33 ideas): build them one at a time on the game kit, each as its own step with its phone and TV boards. Start with the ones that reuse existing parts (Hangman with the host’s word, Five Letters, Count the Crowd, Memory Grid, Follow the Signal, Share or Snatch, Secret Auction), then the team games (Codebreaker team vs team, Control Room, Split it Evenly, Shadow Match), then the action games (Stack Attack, Flap, Runner, Kart Dash…). | 35 | minigames/<new-game>/ + contracts + server rules |
| 7.14 | ★ Showing off (page 41): player pictures, GIFs, videos and drawings one by one and all at once on the shared screen, voting on pictures, the phones while it shows (yours on screen, reactions), and the gallery page with lightbox and Download all. | 20, 41 | results.tsx result cards, vote.tsx, game-gallery/ |

★ items that need server work as well as screens get their contract and server change in the same step, with tests.
