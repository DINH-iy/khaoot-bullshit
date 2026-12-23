# Build plan: the redesign in the app

How the redesign canvases get into the app, step by step. Every step is one small change you can try on its own.

- **★ New** = something the app doesn’t do yet (the full list is in FEATURES.md).
- Step numbers match the canvas pages; the numbers of finished steps are not reused.

**Built so far (23 December 2026):** steps 1–4, 5.1–5.5, 5.7 (Where in the world?, on the new map), 5.8 (the map foundation), 5.9 (places: packs, by hand, photos, several places in one scene, live draws), 5.10 (what players see: coastlines, fog, blind), 5.11 (when it goes differently, players' photos from the lobby), 5.12 (street view and Surprise me), 5.13 (the other map games), 5.14 (Territory), 5.15 (map games in the arcade, Territory as one game and the country duel), 6, 7.1–7.14 (7.14: showing off what players made, page 41), 8 and 9. What each one covered is in git history (the tag `redesign-boards` holds the plan with every row); what is still open about them is in OPEN_POINTS.md, and kept differences from their boards in DIFFERENCES.md.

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

The map rounds (5.9 to 5.15) and Showing off (7.14) are built. **The phone comes next: 10.1 to 10.9, in this order** (pages 50 to 53, owner 23 Dec). **11.1 (dropdowns) stands on its own** and can go before or between them. **11.2 (Draw together) comes after 10.4**, because it uses the new phone parts. Then 5.6. Read [prompts/phone.md](prompts/phone.md) first.

| # | Step | Canvas | Where in the app |
|---|---|---|---|
| 10.1 | ★ **The line at the top**: Menu left, React right, 44 px, during the whole game; the bar only in the lobby; the last six reactions in the line; the break count once someone votes (and a Break row in the menu); the pink dot on Menu; your team in the line instead of the pill, the card and the second heading; chat from “is choosing”; Roulette, Speed run, Pass the pencil and the map use the new space. | 50 | room-extras/phone-dock, room/question-stage, reveal-stage, minigames/shared/frame |
| 10.2 | ★ **One sheet for every menu**: the menu, Scores with Teams, Players, Chat with its tabs, GIFs and private replies, React and Sounds, This phone (language, microphone, feedback), Leave, About this round; unread counts and movement since the last round. | 51 | room-extras/bottom-sheet, chat, reactions, room/round-about |
| 10.3 | ★ **Your answer is in**: one way for every kind of round, who has answered (faces and count), locked, too late, no connection, the captain chooses. | 53 | room/question-stage, team-frame, contracts/rooms |
| 10.4 | ★ **Your result**: one order for every kind of round, the place card with the gap, teams, the scoreboard and the end. | 53 | room/reveal-stage, results, room/scores |
| 10.5 | **While you answer and in between**: the cleaned answer screens, how to play in three steps, get ready, look up, listen, paused, break; the lobby's one line and the connection sheet. | 53 | room/answer-input, lobby-phone, room-chrome, get-ready |
| 10.6 | ★ **Side games on your own**: the frame, the list and its tabs, slot machine with its odds, Heads or Tails, roulette in two screens with the last numbers and Same again, packs and collection, leaderboard. **Blackjack with split and double** is its own part with its own owner OK: a real rule change on the server. | 51, 52 | side-games/*, server/side-games, contracts/side-games |
| 10.7 | ★ **Against someone**: Challenges, Challenge someone with each game's settings, the challenge message in one row, one frame for the matches, chat, ⋯, one end screen with replay and rematch, Brick Rally with both players' progress. The 8-ball table itself stays as it is. | 51, 52 | side-games/challenges, head-to-head/* |
| 10.8 | **Your look** on one screen: Character, Photo, Draw. | 52 | the look editor |
| 10.9 | **The rest by the same rules**: who wrote this, about a player, party choice, duels and bets, music rounds, the map, the country duel, showing off. No boards: show the owner a picture of each first. What each one needs: [prompts/phone-10-9.md](prompts/phone-10-9.md). | 53 | room/*, territory |
| 11.1 | **Dropdowns**: the app's own dropdown everywhere, with icons, lines, samples, numbers and search; Places with maps, flags and how many places there are; the 30 browser lists replaced. Spec: [prompts/dropdowns.md](prompts/dropdowns.md). | 55 | ui/dropdown, where-in-the-world/editor-places, 19 files |
| 11.2 | ★ **Draw together**: a new team minigame. One paper, everyone in their own part, one still drawing or scenes that move; the other team guesses, the host decides. Spec: [prompts/draw-together.md](prompts/draw-together.md). | 54 | minigames/draw-together, server rules, contracts, room-extras/room-words |
| 5.6 | ★ **New minigames** (33 ideas): build them one at a time on the game kit, each as its own step with its phone and TV boards. Start with the ones that reuse existing parts (Hangman with the host’s word, Five Letters, Count the Crowd, Memory Grid, Follow the Signal, Share or Snatch, Secret Auction), then the team games (Codebreaker team vs team, Control Room, Split it Evenly, Shadow Match), then the action games (Stack Attack, Flap, Runner, Kart Dash…). | 35 | minigames/<new-game>/ + contracts + server rules |

★ items that need server work as well as screens get their contract and server change in the same step, with tests.
