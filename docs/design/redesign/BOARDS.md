# Redesign boards

The boards of the steps still to build, as a screenshot (1×, the board’s real size) and its source. The boards of finished pages were removed once they were built: 00–34 and 36–40 are in git under the tag `redesign-boards`, 41–56 and 58 under `redesign-boards-2`. New boards, sources and prompts are ignored by git and exist only on the owner’s computer. To get a finished one back: `git show redesign-boards:docs/design/redesign/boards/04-look-feel/LookDesktop.jpg > LookDesktop.jpg`, or `git checkout redesign-boards -- docs/design/redesign/boards/04-look-feel`.
Folders follow the screen map numbers. Sources are in `canvas-src/` (`<Board>.dc.html`; most boards import a shared component file from the same folder).

Match these when building a screen: see “Match the board” in BUILD_PLAN.md and `npm run design:compare`.

## Screen map

| Board | Size | Image | Source |
|---|---|---|---|
| Screen map — everything in the app today | 1680×1560 | [Main.jpg](boards/screen-map/Main.jpg) | [Main.dc.html](canvas-src/Main.dc.html) |

## 35 New minigames

| Board | Size | Image | Source |
|---|---|---|---|
| All 33 new minigame ideas: rules, modes, editor settings, notes | 1880×3960 | [NM_catalog.jpg](boards/35-new-minigames/NM_catalog.jpg) | [NM_catalog.dc.html](canvas-src/NM_catalog.dc.html) |
| New minigames 01–03 · phone + shared screen | 5930×880 | [NM_row01.jpg](boards/35-new-minigames/NM_row01.jpg) | [NM_row01.dc.html](canvas-src/NM_row01.dc.html) |
| New minigames 04–06 · phone + shared screen | 6360×880 | [NM_row02.jpg](boards/35-new-minigames/NM_row02.jpg) | [NM_row02.dc.html](canvas-src/NM_row02.dc.html) |
| New minigames 07–09 · phone + shared screen | 5930×880 | [NM_row03.jpg](boards/35-new-minigames/NM_row03.jpg) | [NM_row03.dc.html](canvas-src/NM_row03.dc.html) |
| New minigames 10–12 · phone + shared screen | 5930×880 | [NM_row04.jpg](boards/35-new-minigames/NM_row04.jpg) | [NM_row04.dc.html](canvas-src/NM_row04.dc.html) |
| New minigames 13–15 · phone + shared screen | 5930×880 | [NM_row05.jpg](boards/35-new-minigames/NM_row05.jpg) | [NM_row05.dc.html](canvas-src/NM_row05.dc.html) |
| New minigames 16–18 · phone + shared screen | 5930×880 | [NM_row06.jpg](boards/35-new-minigames/NM_row06.jpg) | [NM_row06.dc.html](canvas-src/NM_row06.dc.html) |
| New minigames 19–21 · phone + shared screen | 5930×880 | [NM_row07.jpg](boards/35-new-minigames/NM_row07.jpg) | [NM_row07.dc.html](canvas-src/NM_row07.dc.html) |
| New minigames 22–24 · phone + shared screen | 5930×880 | [NM_row08.jpg](boards/35-new-minigames/NM_row08.jpg) | [NM_row08.dc.html](canvas-src/NM_row08.dc.html) |
| New minigames 25–27 · phone + shared screen | 5930×880 | [NM_row09.jpg](boards/35-new-minigames/NM_row09.jpg) | [NM_row09.dc.html](canvas-src/NM_row09.dc.html) |
| New minigames 28–30 · phone + shared screen | 4450×880 | [NM_row10.jpg](boards/35-new-minigames/NM_row10.jpg) | [NM_row10.dc.html](canvas-src/NM_row10.dc.html) |
| New minigames 31–33 · phone + shared screen | 6384×880 | [NM_row11.jpg](boards/35-new-minigames/NM_row11.jpg) | [NM_row11.dc.html](canvas-src/NM_row11.dc.html) |

## Canvas part 2: “Party game redesign 2”

A canvas holds at most 40 pages, so page 41 and later live in a second canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511 (its index is `canvas-src/canvas-part2.json`). Same rules, tokens and components.

## 64 Real maps while people play

Build spec: [prompts/choose-and-set-up.md](prompts/choose-and-set-up.md).

| Board | Size | Picture | Source |
|---|---|---|---|
| Only the maps changed; the minigames are built | 2970×3782 | [PY_board.jpg](boards/64-real-maps/PY_board.jpg) | [PY_board.dc.html](canvas-src/PY_board.dc.html) (screens in [PlayMap.dc.html](canvas-src/PlayMap.dc.html), [PlayGame.dc.html](canvas-src/PlayGame.dc.html), [PlayMore.dc.html](canvas-src/PlayMore.dc.html)) |

Every screen, for `npm run design:compare -- 64-real-maps/<view> "<url>"`:

- [map-where-in-the-world](boards/64-real-maps/views/map-where-in-the-world.jpg) · Where in the world? · 1440×810
- [map-street-view](boards/64-real-maps/views/map-street-view.jpg) · Street view · 1440×810
- [map-flags](boards/64-real-maps/views/map-flags.jpg) · Flags · 1440×810
- [map-country-shapes](boards/64-real-maps/views/map-country-shapes.jpg) · Country shapes · 1440×810
- [map-compass](boards/64-real-maps/views/map-compass.jpg) · Compass · 1440×810
- [map-neighbours](boards/64-real-maps/views/map-neighbours.jpg) · Neighbours · 1440×810
- [map-hot-and-cold](boards/64-real-maps/views/map-hot-and-cold.jpg) · Hot and cold · 1440×810
- [map-paint-the-map](boards/64-real-maps/views/map-paint-the-map.jpg) · Paint the map · 1440×810
- [map-draw-the-border](boards/64-real-maps/views/map-draw-the-border.jpg) · Draw the border · 1440×810
- [map-country-count](boards/64-real-maps/views/map-country-count.jpg) · Country count · 1440×810
- [map-territory](boards/64-real-maps/views/map-territory.jpg) · Territory · 1440×810

## 67 Choose and set up a minigame

Build spec: [prompts/choose-and-set-up.md](prompts/choose-and-set-up.md).

| Board | Size | Picture | Source |
|---|---|---|---|
| How it goes, points, time and text, the editor on a phone | 2970×2528 | [SU_board.jpg](boards/67-choose-minigame/SU_board.jpg) | [SU_board.dc.html](canvas-src/SU_board.dc.html) (screens in [SetupMap.dc.html](canvas-src/SetupMap.dc.html), [PlayGame.dc.html](canvas-src/PlayGame.dc.html), [PhonePlay.dc.html](canvas-src/PhonePlay.dc.html)) |
| Every minigame and map game with its own settings | 2970×4134 | [SV2_board.jpg](boards/67-choose-minigame/SV2_board.jpg) | [SV2_board.dc.html](canvas-src/SV2_board.dc.html) (screens in [SetupGame.dc.html](canvas-src/SetupGame.dc.html), [SetupMap.dc.html](canvas-src/SetupMap.dc.html), [PlayMap.dc.html](canvas-src/PlayMap.dc.html)) |

Every screen, for `npm run design:compare -- 67-choose-minigame/<view> "<url>"`:

- [choose](boards/67-choose-minigame/views/choose.jpg) · Choose · 1440×900
- [all-closed](boards/67-choose-minigame/views/all-closed.jpg) · Nothing open · 1440×900
- [points](boards/67-choose-minigame/views/points.jpg) · Points · 1440×900
- [time](boards/67-choose-minigame/views/time.jpg) · Time · 1440×900
- [text](boards/67-choose-minigame/views/text.jpg) · Text · 1440×900
- [set-up-reaction-duel](boards/67-choose-minigame/views/set-up-reaction-duel.jpg) · Reaction duel · 1440×900
- [set-up-tap-race](boards/67-choose-minigame/views/set-up-tap-race.jpg) · Tap race · 1440×900
- [set-up-clap-the-beat](boards/67-choose-minigame/views/set-up-clap-the-beat.jpg) · Clap the beat · 1440×900
- [set-up-speed-run](boards/67-choose-minigame/views/set-up-speed-run.jpg) · Speed run · 1440×900
- [set-up-brick-rally](boards/67-choose-minigame/views/set-up-brick-rally.jpg) · Brick Rally · 1440×900
- [set-up-stop-the-clock](boards/67-choose-minigame/views/set-up-stop-the-clock.jpg) · Stop the clock · 1440×900
- [set-up-cut-the-line](boards/67-choose-minigame/views/set-up-cut-the-line.jpg) · Cut the Line · 1440×900
- [set-up-match-the-angle](boards/67-choose-minigame/views/set-up-match-the-angle.jpg) · Match the Angle · 1440×900
- [set-up-count-the-dots](boards/67-choose-minigame/views/set-up-count-the-dots.jpg) · Count the Dots · 1440×900
- [set-up-perfect-circle](boards/67-choose-minigame/views/set-up-perfect-circle.jpg) · Perfect circle · 1440×900
- [set-up-draw-the-graph](boards/67-choose-minigame/views/set-up-draw-the-graph.jpg) · Draw the Graph · 1440×900
- [set-up-pass-the-pencil](boards/67-choose-minigame/views/set-up-pass-the-pencil.jpg) · Pass the pencil · 1440×900
- [set-up-draw-together](boards/67-choose-minigame/views/set-up-draw-together.jpg) · Draw together · 1440×900
- [set-up-lucky-doors](boards/67-choose-minigame/views/set-up-lucky-doors.jpg) · Lucky doors · 1440×900
- [set-up-left-or-right](boards/67-choose-minigame/views/set-up-left-or-right.jpg) · Left or right · 1440×900
- [set-up-heads-or-tails](boards/67-choose-minigame/views/set-up-heads-or-tails.jpg) · Heads or Tails · 1440×900
- [set-up-roulette](boards/67-choose-minigame/views/set-up-roulette.jpg) · Roulette · 1440×900
- [set-up-hangman](boards/67-choose-minigame/views/set-up-hangman.jpg) · Hangman · 1440×900
- [set-up-undercover](boards/67-choose-minigame/views/set-up-undercover.jpg) · Undercover · 1440×900
- [set-up-drive-the-bus](boards/67-choose-minigame/views/set-up-drive-the-bus.jpg) · Drive the bus · 1440×900
- [set-up-where-in-the-world](boards/67-choose-minigame/views/set-up-where-in-the-world.jpg) · Where in the world? · 1440×900
- [set-up-street-view](boards/67-choose-minigame/views/set-up-street-view.jpg) · Street view · 1440×900
- [set-up-flags](boards/67-choose-minigame/views/set-up-flags.jpg) · Flags · 1440×900
- [set-up-country-shapes](boards/67-choose-minigame/views/set-up-country-shapes.jpg) · Country shapes · 1440×900
- [set-up-compass](boards/67-choose-minigame/views/set-up-compass.jpg) · Compass · 1440×900
- [set-up-neighbours](boards/67-choose-minigame/views/set-up-neighbours.jpg) · Neighbours · 1440×900
- [set-up-hot-and-cold](boards/67-choose-minigame/views/set-up-hot-and-cold.jpg) · Hot and cold · 1440×900
- [set-up-paint-the-map](boards/67-choose-minigame/views/set-up-paint-the-map.jpg) · Paint the map · 1440×900
- [set-up-draw-the-border](boards/67-choose-minigame/views/set-up-draw-the-border.jpg) · Draw the border · 1440×900
- [set-up-country-count](boards/67-choose-minigame/views/set-up-country-count.jpg) · Country count · 1440×900

## 68 The phone while playing

Build spec: [prompts/choose-and-set-up.md](prompts/choose-and-set-up.md).

| Board | Size | Picture | Source |
|---|---|---|---|
| Every minigame and map game, and other styles | 2970×2643 | [PP_board.jpg](boards/68-phone-playing/PP_board.jpg) | [PP_board.dc.html](canvas-src/PP_board.dc.html) (screens in [PhonePlay.dc.html](canvas-src/PhonePlay.dc.html)) |

Every screen, for `npm run design:compare -- 68-phone-playing/<view> "<url>"`:

- [phone-reaction-duel](boards/68-phone-playing/views/phone-reaction-duel.jpg) · Reaction duel · 390×844
- [phone-tap-race](boards/68-phone-playing/views/phone-tap-race.jpg) · Tap race · 390×844
- [phone-clap-the-beat](boards/68-phone-playing/views/phone-clap-the-beat.jpg) · Clap the beat · 390×844
- [phone-speed-run](boards/68-phone-playing/views/phone-speed-run.jpg) · Speed run · 390×844
- [phone-brick-rally](boards/68-phone-playing/views/phone-brick-rally.jpg) · Brick Rally · 390×844
- [phone-stop-the-clock](boards/68-phone-playing/views/phone-stop-the-clock.jpg) · Stop the clock · 390×844
- [phone-cut-the-line](boards/68-phone-playing/views/phone-cut-the-line.jpg) · Cut the Line · 390×844
- [phone-match-the-angle](boards/68-phone-playing/views/phone-match-the-angle.jpg) · Match the Angle · 390×844
- [phone-count-the-dots](boards/68-phone-playing/views/phone-count-the-dots.jpg) · Count the Dots · 390×844
- [phone-perfect-circle](boards/68-phone-playing/views/phone-perfect-circle.jpg) · Perfect circle · 390×844
- [phone-draw-the-graph](boards/68-phone-playing/views/phone-draw-the-graph.jpg) · Draw the Graph · 390×844
- [phone-pass-the-pencil](boards/68-phone-playing/views/phone-pass-the-pencil.jpg) · Pass the pencil · 390×844
- [phone-draw-together](boards/68-phone-playing/views/phone-draw-together.jpg) · Draw together · 390×844
- [phone-lucky-doors](boards/68-phone-playing/views/phone-lucky-doors.jpg) · Lucky doors · 390×844
- [phone-left-or-right](boards/68-phone-playing/views/phone-left-or-right.jpg) · Left or right · 390×844
- [phone-heads-or-tails](boards/68-phone-playing/views/phone-heads-or-tails.jpg) · Heads or Tails · 390×844
- [phone-roulette](boards/68-phone-playing/views/phone-roulette.jpg) · Roulette · 390×844
- [phone-hangman](boards/68-phone-playing/views/phone-hangman.jpg) · Hangman · 390×844
- [phone-undercover](boards/68-phone-playing/views/phone-undercover.jpg) · Undercover · 390×844
- [phone-drive-the-bus](boards/68-phone-playing/views/phone-drive-the-bus.jpg) · Drive the bus · 390×844
- [phone-where-in-the-world](boards/68-phone-playing/views/phone-where-in-the-world.jpg) · Where in the world? · 390×844
- [phone-street-view](boards/68-phone-playing/views/phone-street-view.jpg) · Street view · 390×844
- [phone-flags](boards/68-phone-playing/views/phone-flags.jpg) · Flags · 390×844
- [phone-country-shapes](boards/68-phone-playing/views/phone-country-shapes.jpg) · Country shapes · 390×844
- [phone-compass](boards/68-phone-playing/views/phone-compass.jpg) · Compass · 390×844
- [phone-neighbours](boards/68-phone-playing/views/phone-neighbours.jpg) · Neighbours · 390×844
- [phone-hot-and-cold](boards/68-phone-playing/views/phone-hot-and-cold.jpg) · Hot and cold · 390×844
- [phone-paint-the-map](boards/68-phone-playing/views/phone-paint-the-map.jpg) · Paint the map · 390×844
- [phone-draw-the-border](boards/68-phone-playing/views/phone-draw-the-border.jpg) · Draw the border · 390×844
- [phone-country-count](boards/68-phone-playing/views/phone-country-count.jpg) · Country count · 390×844

## 69 Lines to help in the fog of war

Build spec: [prompts/fog-lines.md](prompts/fog-lines.md). Picture: [FW_board.jpg](boards/69-fog-lines/FW_board.jpg) (screens in [FogPhone.dc.html](canvas-src/FogPhone.dc.html) and [FogTv.dc.html](canvas-src/FogTv.dc.html)).

Every screen, for `npm run design:compare -- 69-fog-lines/<view> "<url>"`:

- [phone-the-start](boards/69-fog-lines/views/phone-the-start.jpg) · The start · 390×844
- [phone-after-a-few-taps](boards/69-fog-lines/views/phone-after-a-few-taps.jpg) · After a few taps · 390×844
- [phone-zoomed-in](boards/69-fog-lines/views/phone-zoomed-in.jpg) · Zoomed in, with your pin · 390×844
- [phone-flat-map](boards/69-fog-lines/views/phone-flat-map.jpg) · On the flat map · 390×844
- [phone-paper-light](boards/69-fog-lines/views/phone-paper-light.jpg) · Paper, light · 390×844
- [phone-blind](boards/69-fog-lines/views/phone-blind.jpg) · Blind gets the names too · 390×844
- [phone-lines-off](boards/69-fog-lines/views/phone-lines-off.jpg) · Lines off, as it was · 390×844
- [screen](boards/69-fog-lines/views/screen.jpg) · The shared screen · 1440×810
- [screen-paper-light](boards/69-fog-lines/views/screen-paper-light.jpg) · The shared screen, Paper light · 1440×810

## 70 Quiz board

Build spec: [prompts/quiz-board.md](prompts/quiz-board.md). Pictures: [QB_board.jpg](boards/70-quiz-board/QB_board.jpg) (shared screen, power-ups, phones) and [QB_board2.jpg](boards/70-quiz-board/QB_board2.jpg) (host, editor, other styles). Sources: `canvas-src/Quiz*.dc.html`.

Every screen, for `npm run design:compare -- 70-quiz-board/<view> "<url>"`:

- [screen-the-start](boards/70-quiz-board/views/screen-the-start.jpg) · 1 · The start · 1440×810
- [screen-sam-picks-a-square](boards/70-quiz-board/views/screen-sam-picks-a-square.jpg) · 2 · Sam picks a square · 1440×810
- [screen-it-grows](boards/70-quiz-board/views/screen-it-grows.jpg) · 3 · It grows · 1440×810
- [screen-you-read-it-out-loud](boards/70-quiz-board/views/screen-you-read-it-out-loud.jpg) · 4 · You read it out loud · 1440×810
- [screen-you-open-the-buzzers](boards/70-quiz-board/views/screen-you-open-the-buzzers.jpg) · 5 · You open the buzzers · 1440×810
- [screen-the-first-one-answers](boards/70-quiz-board/views/screen-the-first-one-answers.jpg) · 6 · The first one answers · 1440×810
- [screen-wrong-the-others-may-try](boards/70-quiz-board/views/screen-wrong-the-others-may-try.jpg) · 7 · Wrong: the others may try · 1440×810
- [screen-right](boards/70-quiz-board/views/screen-right.jpg) · 8 · Right · 1440×810
- [screen-a-picture](boards/70-quiz-board/views/screen-a-picture.jpg) · A picture · 1440×810
- [screen-a-song](boards/70-quiz-board/views/screen-a-song.jpg) · A song · 1440×810
- [screen-a-video](boards/70-quiz-board/views/screen-a-video.jpg) · A video · 1440×810
- [screen-or-everybody-answers](boards/70-quiz-board/views/screen-or-everybody-answers.jpg) · Or everybody answers · 1440×810
- [screen-the-last-question-first-bet](boards/70-quiz-board/views/screen-the-last-question-first-bet.jpg) · The last question: first bet · 1440×810
- [screen-then-the-answers-one-by-one](boards/70-quiz-board/views/screen-then-the-answers-one-by-one.jpg) · Then the answers, one by one · 1440×810
- [screen-teams](boards/70-quiz-board/views/screen-teams.jpg) · Teams · 1440×810
- [screen-30-players](boards/70-quiz-board/views/screen-30-players.jpg) · 30 players · 1440×810
- [screen-30-players-somebody-buzzed](boards/70-quiz-board/views/screen-30-players-somebody-buzzed.jpg) · 30 players, somebody buzzed · 1440×810
- [screen-steal-sam-picks-who](boards/70-quiz-board/views/screen-steal-sam-picks-who.jpg) · Steal: Sam picks who · 1440×810
- [screen-and-takes-the-points](boards/70-quiz-board/views/screen-and-takes-the-points.jpg) · And takes the points · 1440×810
- [screen-all-in-sam-bets](boards/70-quiz-board/views/screen-all-in-sam-bets.jpg) · All in: Sam bets · 1440×810
- [phone-your-pick](boards/70-quiz-board/views/phone-your-pick.jpg) · Your pick · 390×844
- [phone-somebody-else-picks](boards/70-quiz-board/views/phone-somebody-else-picks.jpg) · Somebody else picks · 390×844
- [phone-still-locked](boards/70-quiz-board/views/phone-still-locked.jpg) · Still locked · 390×844
- [phone-open](boards/70-quiz-board/views/phone-open.jpg) · Open · 390×844
- [phone-you-were-first](boards/70-quiz-board/views/phone-you-were-first.jpg) · You were first · 390×844
- [phone-too-late](boards/70-quiz-board/views/phone-too-late.jpg) · Too late · 390×844
- [phone-right](boards/70-quiz-board/views/phone-right.jpg) · Right · 390×844
- [phone-wrong](boards/70-quiz-board/views/phone-wrong.jpg) · Wrong · 390×844
- [phone-all-in-bet](boards/70-quiz-board/views/phone-all-in-bet.jpg) · All in: bet · 390×844
- [phone-steal-freeze-swap-who](boards/70-quiz-board/views/phone-steal-freeze-swap-who.jpg) · Steal, freeze, swap: who? · 390×844
- [phone-you-are-frozen](boards/70-quiz-board/views/phone-you-are-frozen.jpg) · You are frozen · 390×844
- [phone-you-won-a-shield](boards/70-quiz-board/views/phone-you-won-a-shield.jpg) · You won a shield · 390×844
- [phone-everybody-answers](boards/70-quiz-board/views/phone-everybody-answers.jpg) · Everybody answers · 390×844
- [phone-last-question-bet](boards/70-quiz-board/views/phone-last-question-bet.jpg) · Last question: bet · 390×844
- [phone-last-question-write](boards/70-quiz-board/views/phone-last-question-write.jpg) · Last question: write · 390×844
- [phone-teams-anybody-can-buzz](boards/70-quiz-board/views/phone-teams-anybody-can-buzz.jpg) · Teams: anybody can buzz · 390×844
- [phone-a-teammate-was-first](boards/70-quiz-board/views/phone-a-teammate-was-first.jpg) · A teammate was first · 390×844
- [phone-the-other-team-was-first](boards/70-quiz-board/views/phone-the-other-team-was-first.jpg) · The other team was first · 390×844
- [phone-read-it-then-open-the-buzzers](boards/70-quiz-board/views/phone-read-it-then-open-the-buzzers.jpg) · Read it, then open the buzzers · 390×844
- [phone-somebody-answers](boards/70-quiz-board/views/phone-somebody-answers.jpg) · Somebody answers · 390×844
- [phone-nobody-knows](boards/70-quiz-board/views/phone-nobody-knows.jpg) · Nobody knows · 390×844
- [phone-pick-for-somebody](boards/70-quiz-board/views/phone-pick-for-somebody.jpg) · Pick for somebody · 390×844
- [phone-everybody-answered](boards/70-quiz-board/views/phone-everybody-answered.jpg) · Everybody answered · 390×844
- [editor-add-the-scene](boards/70-quiz-board/views/editor-add-the-scene.jpg) · 1 · Add the scene · 1440×900
- [editor-the-scene](boards/70-quiz-board/views/editor-the-scene.jpg) · 2 · The scene · 1440×900
- [editor-click-a-square-that-question](boards/70-quiz-board/views/editor-click-a-square-that-question.jpg) · 3 · Click a square: that question · 1440×900
- [editor-board-the-board](boards/70-quiz-board/views/editor-board-the-board.jpg) · The board · 1440×900
- [editor-board-tap-a-square](boards/70-quiz-board/views/editor-board-tap-a-square.jpg) · Tap a square · 1440×900
- [editor-board-your-own-points-on-every-row](boards/70-quiz-board/views/editor-board-your-own-points-on-every-row.jpg) · Your own points on every row · 1440×900
- [editor-board-power-ups-or-let-the-app-hide-them](boards/70-quiz-board/views/editor-board-power-ups-or-let-the-app-hide-them.jpg) · Power-ups, or let the app hide them · 1440×900
- [editor-board-how-they-answer](boards/70-quiz-board/views/editor-board-how-they-answer.jpg) · How they answer · 1440×900
- [editor-board-paste-them-all-at-once](boards/70-quiz-board/views/editor-board-paste-them-all-at-once.jpg) · Paste them all at once · 1440×900
- [screen-power-up-double](boards/70-quiz-board/views/screen-power-up-double.jpg) · Power-up Double · 1440×810
- [screen-power-up-all-in](boards/70-quiz-board/views/screen-power-up-all-in.jpg) · Power-up All in · 1440×810
- [screen-power-up-steal](boards/70-quiz-board/views/screen-power-up-steal.jpg) · Power-up Steal · 1440×810
- [screen-power-up-swap](boards/70-quiz-board/views/screen-power-up-swap.jpg) · Power-up Swap · 1440×810
- [screen-power-up-bomb](boards/70-quiz-board/views/screen-power-up-bomb.jpg) · Power-up Bomb · 1440×810
- [screen-power-up-freeze](boards/70-quiz-board/views/screen-power-up-freeze.jpg) · Power-up Freeze · 1440×810
- [screen-power-up-shield](boards/70-quiz-board/views/screen-power-up-shield.jpg) · Power-up Shield · 1440×810
- [screen-power-up-robin-hood](boards/70-quiz-board/views/screen-power-up-robin-hood.jpg) · Power-up Robin Hood · 1440×810
- [screen-power-up-lucky](boards/70-quiz-board/views/screen-power-up-lucky.jpg) · Power-up Lucky · 1440×810
- [screen-power-up-your-own](boards/70-quiz-board/views/screen-power-up-your-own.jpg) · Power-up your own · 1440×810

## 71 Set up a scene step by step

Build spec: [prompts/scene-setup.md](prompts/scene-setup.md). Pictures: [GR1_board.jpg](boards/71-set-up-a-scene/GR1_board.jpg), [GR2_board.jpg](boards/71-set-up-a-scene/GR2_board.jpg), [GR3_board.jpg](boards/71-set-up-a-scene/GR3_board.jpg). Sources: `canvas-src/Setup*.dc.html`.

Every screen, for `npm run design:compare -- 71-set-up-a-scene/<view> "<url>"`:

- [quiz-question-1-question](boards/71-set-up-a-scene/views/quiz-question-1-question.jpg) · Quiz question, step 1: Question · 1440×900
- [quiz-question-2-answers](boards/71-set-up-a-scene/views/quiz-question-2-answers.jpg) · Quiz question, step 2: Answers · 1440×900
- [quiz-question-3-picture](boards/71-set-up-a-scene/views/quiz-question-3-picture.jpg) · Quiz question, step 3: Picture · 1440×900
- [quiz-question-4-time-points](boards/71-set-up-a-scene/views/quiz-question-4-time-points.jpg) · Quiz question, step 4: Time, points · 1440×900
- [writing-round-1-question](boards/71-set-up-a-scene/views/writing-round-1-question.jpg) · Writing round, step 1: Question · 1440×900
- [writing-round-2-who-wins](boards/71-set-up-a-scene/views/writing-round-2-who-wins.jpg) · Writing round, step 2: Who wins · 1440×900
- [writing-round-3-time](boards/71-set-up-a-scene/views/writing-round-3-time.jpg) · Writing round, step 3: Time · 1440×900
- [picture-or-video-round-1-what](boards/71-set-up-a-scene/views/picture-or-video-round-1-what.jpg) · Picture or video round, step 1: What · 1440×900
- [picture-or-video-round-2-who-wins](boards/71-set-up-a-scene/views/picture-or-video-round-2-who-wins.jpg) · Picture or video round, step 2: Who wins · 1440×900
- [picture-or-video-round-3-time](boards/71-set-up-a-scene/views/picture-or-video-round-3-time.jpg) · Picture or video round, step 3: Time · 1440×900
- [drawing-round-1-what](boards/71-set-up-a-scene/views/drawing-round-1-what.jpg) · Drawing round, step 1: What · 1440×900
- [drawing-round-2-how](boards/71-set-up-a-scene/views/drawing-round-2-how.jpg) · Drawing round, step 2: How · 1440×900
- [drawing-round-3-who-wins](boards/71-set-up-a-scene/views/drawing-round-3-who-wins.jpg) · Drawing round, step 3: Who wins · 1440×900
- [drawing-round-4-time](boards/71-set-up-a-scene/views/drawing-round-4-time.jpg) · Drawing round, step 4: Time · 1440×900
- [put-in-order-1-question](boards/71-set-up-a-scene/views/put-in-order-1-question.jpg) · Put in order, step 1: Question · 1440×900
- [put-in-order-2-order](boards/71-set-up-a-scene/views/put-in-order-2-order.jpg) · Put in order, step 2: Order · 1440×900
- [put-in-order-3-time-points](boards/71-set-up-a-scene/views/put-in-order-3-time-points.jpg) · Put in order, step 3: Time, points · 1440×900
- [guess-the-number-1-question](boards/71-set-up-a-scene/views/guess-the-number-1-question.jpg) · Guess the number, step 1: Question · 1440×900
- [guess-the-number-2-number](boards/71-set-up-a-scene/views/guess-the-number-2-number.jpg) · Guess the number, step 2: Number · 1440×900
- [guess-the-number-3-time-points](boards/71-set-up-a-scene/views/guess-the-number-3-time-points.jpg) · Guess the number, step 3: Time, points · 1440×900
- [host-judged-challenge-1-what](boards/71-set-up-a-scene/views/host-judged-challenge-1-what.jpg) · Host-judged challenge, step 1: What · 1440×900
- [host-judged-challenge-2-who](boards/71-set-up-a-scene/views/host-judged-challenge-2-who.jpg) · Host-judged challenge, step 2: Who · 1440×900
- [host-judged-challenge-3-judging](boards/71-set-up-a-scene/views/host-judged-challenge-3-judging.jpg) · Host-judged challenge, step 3: Judging · 1440×900
- [host-judged-challenge-4-points](boards/71-set-up-a-scene/views/host-judged-challenge-4-points.jpg) · Host-judged challenge, step 4: Points · 1440×900
- [host-judged-challenge-5-time](boards/71-set-up-a-scene/views/host-judged-challenge-5-time.jpg) · Host-judged challenge, step 5: Time · 1440×900
- [host-judged-challenge-places-4-points](boards/71-set-up-a-scene/views/host-judged-challenge-places-4-points.jpg) · Host-judged challenge, places, step 4: Points · 1440×900
- [host-judged-challenge-per-player-4-points](boards/71-set-up-a-scene/views/host-judged-challenge-per-player-4-points.jpg) · Host-judged challenge, per player, step 4: Points · 1440×900
- [vote-on-answers-1-what](boards/71-set-up-a-scene/views/vote-on-answers-1-what.jpg) · Vote on answers, step 1: What · 1440×900
- [vote-on-answers-2-votes](boards/71-set-up-a-scene/views/vote-on-answers-2-votes.jpg) · Vote on answers, step 2: Votes · 1440×900
- [vote-on-answers-3-time-points](boards/71-set-up-a-scene/views/vote-on-answers-3-time-points.jpg) · Vote on answers, step 3: Time, points · 1440×900
- [who-wrote-this-1-answers](boards/71-set-up-a-scene/views/who-wrote-this-1-answers.jpg) · Who wrote this?, step 1: Answers · 1440×900
- [who-wrote-this-2-time-points](boards/71-set-up-a-scene/views/who-wrote-this-2-time-points.jpg) · Who wrote this?, step 2: Time, points · 1440×900
- [quiz-about-a-player-1-answers](boards/71-set-up-a-scene/views/quiz-about-a-player-1-answers.jpg) · Quiz about a player, step 1: Answers · 1440×900
- [quiz-about-a-player-2-time-points](boards/71-set-up-a-scene/views/quiz-about-a-player-2-time-points.jpg) · Quiz about a player, step 2: Time, points · 1440×900
- [most-likely-to-1-who](boards/71-set-up-a-scene/views/most-likely-to-1-who.jpg) · Most likely to…, step 1: Who · 1440×900
- [most-likely-to-2-time-points](boards/71-set-up-a-scene/views/most-likely-to-2-time-points.jpg) · Most likely to…, step 2: Time, points · 1440×900
- [done](boards/71-set-up-a-scene/views/done.jpg) · When a scene is done · 1440×900
- [minigame-1-game](boards/71-set-up-a-scene/views/minigame-1-game.jpg) · Minigame, step 1: Game · 1440×900
- [minigame-2-doors](boards/71-set-up-a-scene/views/minigame-2-doors.jpg) · Minigame, step 2: Doors · 1440×900
- [minigame-3-time](boards/71-set-up-a-scene/views/minigame-3-time.jpg) · Minigame, step 3: Time · 1440×900
- [minigame-points-3-points](boards/71-set-up-a-scene/views/minigame-points-3-points.jpg) · Minigame, points, step 3: Points · 1440×900
- [map-game-1-game](boards/71-set-up-a-scene/views/map-game-1-game.jpg) · Map game, step 1: Game · 1440×900
- [map-game-2-places](boards/71-set-up-a-scene/views/map-game-2-places.jpg) · Map game, step 2: Places · 1440×900
- [map-game-3-how-hard](boards/71-set-up-a-scene/views/map-game-3-how-hard.jpg) · Map game, step 3: How hard · 1440×900
- [minigame-draw-1-games](boards/71-set-up-a-scene/views/minigame-draw-1-games.jpg) · Minigame draw, step 1: Games · 1440×900
- [minigame-draw-2-start](boards/71-set-up-a-scene/views/minigame-draw-2-start.jpg) · Minigame draw, step 2: Start · 1440×900
- [minigame-draw-with-routes-1-games](boards/71-set-up-a-scene/views/minigame-draw-with-routes-1-games.jpg) · Minigame draw with routes, step 1: Games · 1440×900
- [minigame-draw-with-routes-2-start](boards/71-set-up-a-scene/views/minigame-draw-with-routes-2-start.jpg) · Minigame draw with routes, step 2: Start · 1440×900
- [head-to-head-duel-1-duel](boards/71-set-up-a-scene/views/head-to-head-duel-1-duel.jpg) · Head-to-head duel, step 1: Duel · 1440×900
- [head-to-head-duel-2-who](boards/71-set-up-a-scene/views/head-to-head-duel-2-who.jpg) · Head-to-head duel, step 2: Who · 1440×900
- [head-to-head-duel-3-points](boards/71-set-up-a-scene/views/head-to-head-duel-3-points.jpg) · Head-to-head duel, step 3: Points · 1440×900
- [wheel-of-fortune-1-slices](boards/71-set-up-a-scene/views/wheel-of-fortune-1-slices.jpg) · Wheel of fortune, step 1: Slices · 1440×900
- [wheel-of-fortune-2-spinning](boards/71-set-up-a-scene/views/wheel-of-fortune-2-spinning.jpg) · Wheel of fortune, step 2: Spinning · 1440×900
- [quiz-board-1-categories](boards/71-set-up-a-scene/views/quiz-board-1-categories.jpg) · Quiz board, step 1: Categories · 1440×900
- [quiz-board-2-points](boards/71-set-up-a-scene/views/quiz-board-2-points.jpg) · Quiz board, step 2: Points · 1440×900
- [quiz-board-3-answering](boards/71-set-up-a-scene/views/quiz-board-3-answering.jpg) · Quiz board, step 3: Answering · 1440×900
- [intro-1-text](boards/71-set-up-a-scene/views/intro-1-text.jpg) · Intro, step 1: Text · 1440×900
- [round-1-name](boards/71-set-up-a-scene/views/round-1-name.jpg) · Round, step 1: Name · 1440×900
- [round-2-entrance](boards/71-set-up-a-scene/views/round-2-entrance.jpg) · Round, step 2: Entrance · 1440×900
- [cutscene-or-info-1-text](boards/71-set-up-a-scene/views/cutscene-or-info-1-text.jpg) · Cutscene or info, step 1: Text · 1440×900
- [cutscene-or-info-2-picture](boards/71-set-up-a-scene/views/cutscene-or-info-2-picture.jpg) · Cutscene or info, step 2: Picture · 1440×900
- [cutscene-or-info-3-next](boards/71-set-up-a-scene/views/cutscene-or-info-3-next.jpg) · Cutscene or info, step 3: Next · 1440×900
- [scoreboard-1-who](boards/71-set-up-a-scene/views/scoreboard-1-who.jpg) · Scoreboard, step 1: Who · 1440×900
- [show-answers-1-answers](boards/71-set-up-a-scene/views/show-answers-1-answers.jpg) · Show answers, step 1: Answers · 1440×900
- [show-answers-2-how](boards/71-set-up-a-scene/views/show-answers-2-how.jpg) · Show answers, step 2: How · 1440×900
- [party-choice-1-question](boards/71-set-up-a-scene/views/party-choice-1-question.jpg) · Party choice, step 1: Question · 1440×900
- [party-choice-2-routes](boards/71-set-up-a-scene/views/party-choice-2-routes.jpg) · Party choice, step 2: Routes · 1440×900
- [party-choice-3-who-decides](boards/71-set-up-a-scene/views/party-choice-3-who-decides.jpg) · Party choice, step 3: Who decides · 1440×900
- [pick-teams-1-teams](boards/71-set-up-a-scene/views/pick-teams-1-teams.jpg) · Pick teams, step 1: Teams · 1440×900
- [pick-teams-2-how](boards/71-set-up-a-scene/views/pick-teams-2-how.jpg) · Pick teams, step 2: How · 1440×900
- [pick-teams-3-captains](boards/71-set-up-a-scene/views/pick-teams-3-captains.jpg) · Pick teams, step 3: Captains · 1440×900
- [pick-teams-4-after](boards/71-set-up-a-scene/views/pick-teams-4-after.jpg) · Pick teams, step 4: After · 1440×900
- [phone-quiz-question-2-answers](boards/71-set-up-a-scene/views/phone-quiz-question-2-answers.jpg) · On a phone: Quiz question, step 2: Answers · 390×844
- [phone-writing-round-2-who-wins](boards/71-set-up-a-scene/views/phone-writing-round-2-who-wins.jpg) · On a phone: Writing round, step 2: Who wins · 390×844
- [phone-head-to-head-duel-1-duel](boards/71-set-up-a-scene/views/phone-head-to-head-duel-1-duel.jpg) · On a phone: Head-to-head duel, step 1: Duel · 390×844
- [phone-pick-teams-1-teams](boards/71-set-up-a-scene/views/phone-pick-teams-1-teams.jpg) · On a phone: Pick teams, step 1: Teams · 390×844

## 72 The line under a scene

Build spec: [prompts/scene-setup.md](prompts/scene-setup.md). Pictures: [SB_board.jpg](boards/72-scene-bar/SB_board.jpg). Sources: `canvas-src/SceneBar.dc.html`.

Every screen, for `npm run design:compare -- 72-scene-bar/<view> "<url>"`:

- [in-the-editor](boards/72-scene-bar/views/in-the-editor.jpg) · In the editor · 1440×900
- [the-after-it-open](boards/72-scene-bar/views/the-after-it-open.jpg) · The + after it, open · 1440×900
- [the-before-it-open](boards/72-scene-bar/views/the-before-it-open.jpg) · The + before it, open · 1440×900
- [adding-1-the-row-grows-out-of-the](boards/72-scene-bar/views/adding-1-the-row-grows-out-of-the.jpg) · Adding 1, the row grows out of the + · 1440×900
- [adding-2-the-pictures-pop-up](boards/72-scene-bar/views/adding-2-the-pictures-pop-up.jpg) · Adding 2, the pictures pop up · 1440×900
- [adding-3-you-pick-one](boards/72-scene-bar/views/adding-3-you-pick-one.jpg) · Adding 3, you pick one · 1440×900
- [adding-4-it-drops](boards/72-scene-bar/views/adding-4-it-drops.jpg) · Adding 4, it drops · 1440×900
- [adding-5-it-is-a-stop](boards/72-scene-bar/views/adding-5-it-is-a-stop.jpg) · Adding 5, it is a stop · 1440×900
- [pointing-at-title-card](boards/72-scene-bar/views/pointing-at-title-card.jpg) · Pointing at Title card · 1440×900
- [pointing-at-question](boards/72-scene-bar/views/pointing-at-question.jpg) · Pointing at Question · 1440×900
- [pointing-at-answer](boards/72-scene-bar/views/pointing-at-answer.jpg) · Pointing at Answer · 1440×900
- [pointing-at-who-got-it-right](boards/72-scene-bar/views/pointing-at-who-got-it-right.jpg) · Pointing at Who got it right · 1440×900
- [a-new-scene](boards/72-scene-bar/views/a-new-scene.jpg) · A new scene · 1440×900

## 73 A calm scene screen

Build spec: [prompts/scene-setup.md](prompts/scene-setup.md). Pictures: [GS_board.jpg](boards/73-scene-screen/GS_board.jpg), [GC1_board.jpg](boards/73-scene-screen/GC1_board.jpg), [GC2_board.jpg](boards/73-scene-screen/GC2_board.jpg), [GC3_board.jpg](boards/73-scene-screen/GC3_board.jpg). Sources: `canvas-src/Calm*.dc.html`.

Every screen, for `npm run design:compare -- 73-scene-screen/<view> "<url>"`:

- [quiz-question](boards/73-scene-screen/views/quiz-question.jpg) · Quiz question · 1440×900
- [writing-round](boards/73-scene-screen/views/writing-round.jpg) · Writing round · 1440×900
- [picture-or-video-round](boards/73-scene-screen/views/picture-or-video-round.jpg) · Picture or video round · 1440×900
- [drawing-round](boards/73-scene-screen/views/drawing-round.jpg) · Drawing round · 1440×900
- [put-in-order](boards/73-scene-screen/views/put-in-order.jpg) · Put in order · 1440×900
- [guess-the-number](boards/73-scene-screen/views/guess-the-number.jpg) · Guess the number · 1440×900
- [host-judged-challenge](boards/73-scene-screen/views/host-judged-challenge.jpg) · Host-judged challenge · 1440×900
- [vote-on-answers](boards/73-scene-screen/views/vote-on-answers.jpg) · Vote on answers · 1440×900
- [who-wrote-this](boards/73-scene-screen/views/who-wrote-this.jpg) · Who wrote this? · 1440×900
- [quiz-about-a-player](boards/73-scene-screen/views/quiz-about-a-player.jpg) · Quiz about a player · 1440×900
- [most-likely-to](boards/73-scene-screen/views/most-likely-to.jpg) · Most likely to… · 1440×900
- [quiz-time](boards/73-scene-screen/views/quiz-time.jpg) · Quiz, time · 1440×900
- [quiz-points](boards/73-scene-screen/views/quiz-points.jpg) · Quiz, points · 1440×900
- [quiz-picture](boards/73-scene-screen/views/quiz-picture.jpg) · Quiz, picture · 1440×900
- [challenge-judging](boards/73-scene-screen/views/challenge-judging.jpg) · Challenge, judging · 1440×900
- [challenge-who-plays](boards/73-scene-screen/views/challenge-who-plays.jpg) · Challenge, who plays · 1440×900
- [challenge-time](boards/73-scene-screen/views/challenge-time.jpg) · Challenge, time · 1440×900
- [minigame](boards/73-scene-screen/views/minigame.jpg) · Minigame · 1440×900
- [map-game](boards/73-scene-screen/views/map-game.jpg) · Map game · 1440×900
- [minigame-draw](boards/73-scene-screen/views/minigame-draw.jpg) · Minigame draw · 1440×900
- [minigame-draw-with-routes](boards/73-scene-screen/views/minigame-draw-with-routes.jpg) · Minigame draw with routes · 1440×900
- [head-to-head-duel](boards/73-scene-screen/views/head-to-head-duel.jpg) · Head-to-head duel · 1440×900
- [wheel-of-fortune](boards/73-scene-screen/views/wheel-of-fortune.jpg) · Wheel of fortune · 1440×900
- [quiz-board](boards/73-scene-screen/views/quiz-board.jpg) · Quiz board · 1440×900
- [intro](boards/73-scene-screen/views/intro.jpg) · Intro · 1440×900
- [round](boards/73-scene-screen/views/round.jpg) · Round · 1440×900
- [cutscene-or-info](boards/73-scene-screen/views/cutscene-or-info.jpg) · Cutscene or info · 1440×900
- [scoreboard](boards/73-scene-screen/views/scoreboard.jpg) · Scoreboard · 1440×900
- [points-this-round](boards/73-scene-screen/views/points-this-round.jpg) · Points this round · 1440×900
- [show-answers](boards/73-scene-screen/views/show-answers.jpg) · Show answers · 1440×900
- [party-choice](boards/73-scene-screen/views/party-choice.jpg) · Party choice · 1440×900
- [pick-teams](boards/73-scene-screen/views/pick-teams.jpg) · Pick teams · 1440×900
- [end-teams](boards/73-scene-screen/views/end-teams.jpg) · End teams · 1440×900
- [quiz-more-with-a-name-showing](boards/73-scene-screen/views/quiz-more-with-a-name-showing.jpg) · Quiz, More with a name showing · 1440×900
- [quiz-more](boards/73-scene-screen/views/quiz-more.jpg) · Quiz, More · 1440×900
- [minigame-more](boards/73-scene-screen/views/minigame-more.jpg) · Minigame, More · 1440×900
- [map-game-more](boards/73-scene-screen/views/map-game-more.jpg) · Map game, More · 1440×900
- [phone-quiz-question](boards/73-scene-screen/views/phone-quiz-question.jpg) · On a phone: Quiz question · 390×844
- [phone-host-judged-challenge](boards/73-scene-screen/views/phone-host-judged-challenge.jpg) · On a phone: Host-judged challenge · 390×844
- [phone-minigame](boards/73-scene-screen/views/phone-minigame.jpg) · On a phone: Minigame · 390×844
- [phone-pick-teams](boards/73-scene-screen/views/phone-pick-teams.jpg) · On a phone: Pick teams · 390×844
- [phone-more](boards/73-scene-screen/views/phone-more.jpg) · On a phone: More · 390×844
