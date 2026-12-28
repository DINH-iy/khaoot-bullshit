# Build plan: the redesign in the app

How the redesign canvases get into the app, step by step. Every step is one small change you can try on its own.

- **★ New** = something the app doesn’t do yet (the full list is in FEATURES.md).
- Step numbers match the canvas pages; the numbers of finished steps are not reused.

This plan only lists what still has to be built. Finished steps are in git history (the tag `redesign-boards` holds the plan with every row until then), what is still open about them is in [OPEN_POINTS.md](OPEN_POINTS.md), and kept differences from their boards are in [DIFFERENCES.md](DIFFERENCES.md).

## Match the board (definition of done)

Claude Code (or anyone building) works from the boards, not from memory or the words in this plan. The boards of the steps still to build are in the repo: `docs/design/redesign/boards/<page>/<Board>.jpg` (the board at its real size), its source in `canvas-src/<Board>.dc.html` (exact sizes, colours, spacing and texts), and the list in `BOARDS.md`. Boards, sources and check manifests (`scripts/design/manifests/`) of finished pages are removed once built; get any of them back from the tag `redesign-boards` (pages 00–40) or `redesign-boards-2` (pages 41–58), with `git checkout <tag> -- <path>`, when a finished screen changes.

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

Read [prompts/phone.md](prompts/phone.md) first.

| # | Step | Canvas | Where in the app |
|---|---|---|---|
| 5.6 | ★ **New minigames** (33 ideas): build them one at a time on the game kit, each as its own step with its phone and TV boards. Start with the ones that reuse existing parts (Hangman with the host’s word, Five Letters, Count the Crowd, Memory Grid, Follow the Signal, Share or Snatch, Secret Auction), then the team games (Codebreaker team vs team, Control Room, Split it Evenly, Shadow Match), then the action games (Stack Attack, Flap, Runner, Kart Dash…). | 35 | minigames/<new-game>/ + contracts + server rules |
| 11.11 | **A calm scene screen, the line under a scene, and setting up a new scene step by step**, following [prompts/scene-setup.md](prompts/scene-setup.md). Five parts, each its own commit: the list of settings per kind of scene with its test; the calm scene screen; the line; the steps for quiz, writing, drawing, pictures and the judged challenge; the steps for all other scenes and on a phone. No setting disappears and no saved game changes. | 71, 72, 73 | web editor/scene/settings, scene/steps, editor/set-up |
| 11.12 | ★ **Jeopardy in the arcade**: play a board of your own from a lobby, without making a game first. Five parts, each its own commit: (1) the leader is the quizmaster: no player seat, the existing host controls for the board on their own screen, and only they get the answers; (2) *Jeopardy* in *Choose a game*, with the board filled in or pasted in the lobby (the editor's windows reused) and boards saved to a personal key; (3) one TV link for the whole lobby that stays open between rounds: the QR code, the board, the scores; (4) joining while a board is being played; (5) results for the lobby and the leaderboards, solo or in teams, and the guide. Text questions only at first: pictures, sound and video need upload permissions and limits for the arcade. Tests: no answer reaches a player or the TV before it is shown, late seats, a leader who leaves, recovery. | none yet: draw the boards first | server arcade/ (rounds, definition, routes, results), game/quiz-board/; web arcade/, quiz-board/, editor/quiz-board/; contracts; a migration for saved boards |

★ items that need server work as well as screens get their contract and server change in the same step, with tests.
