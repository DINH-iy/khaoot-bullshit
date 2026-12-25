# How it works · build spec (page 58, canvas part 2)

Canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511, page *58 Poster, then steps*. (Page 57 has the four versions the owner chose from; don't build those.) Boards: `BOARDS.md`, section 58. Every poster and every steps screen is also a picture at 1440 × 810 in `boards/58-how-it-works/views/`.

The shared screen's “How it works” was a wall of text next to an almost empty box. The owner: “it's just too much text”. Now: a poster with the name, one line and one moving picture; after 3 seconds it fades to three steps with a few words each, which stay until play starts.

## Read this first

- **The pictures are ready to use**: `assets/how-to/<game>-1.svg`, `-2`, `-3` (400 × 300), with their movement in `assets/how-to/how-to.css` and the names, lines, step texts, which answer colour and which picture is on the poster in `assets/how-to/how-to.json`. Use these drawings; don't redraw or simplify them. Turn them into the app's own parts as it suits the code, and load them only when a “How it works” is shown.
- The pictures may stick out of their box on purpose (maps run on to the edge of the card): `overflow: visible` on the svg, clipped by the card.
- Keys with a dot are the ways to play the map (`where-in-the-world.flag`), the same as `mapPresetFor`.
- The three steps per minigame exist already (`minigame-kit.step.<game>.1` to `.3`, `howSteps`). Extend that one list; don't make a second one. Draw the border already has its own steps there.
- Names, faces and numbers are samples. Match layout, sizes, colours, texts, motion and states.
- Every built-in style keeps working and looks as the owner made it. Nothing outside this moment changes.

## Order

1. **One description per game**: line, three texts, answer colour, poster picture; chosen by game and, for the map, by how it is played. With tests: every game and every way to play has one, in every language.
2. **The shared screen**: poster, fade, steps, faces, time. Replaces `MinigameScreenIntro`.
3. **The phone**: the three steps with the pictures.
4. **Your own explanation** (`ExplainPanel` on the board layout).
5. **The host**: the long text to read out, and who is ready.
6. **Territory and duels** (new moments, with their server change and tests).
7. The editor's previews and the arcade use the same parts, so they follow by themselves; check them.

## Rules for building

**Times**

| From the start | What |
|---|---|
| 0 – 0.4 s | The poster comes in; its picture grows slowly to 106% while it stays |
| 0.4 – 3.1 s | The poster stays |
| 3.1 – 3.6 s | The poster fades out, its words move up 50 px |
| 3.5 – 4.0 s | The name comes in at the top, 60 px |
| 3.6 / 3.8 / 4.0 s | Step 1, 2 and 3 come up 60 px, 0.7 s each |

- On the canvas it repeats to show it; in the app it plays **once**. The pictures in the steps keep moving, each in its own 3.5 s loop. Pictures that aren't visible don't run.
- The background, the faces, the time and the line at the bottom are one layer that never moves or restarts.
- The poster counts within the Ready moment (15 s now); it doesn't make it longer. Work out where it is from the server's time, so a reloaded or late screen doesn't start the poster again but shows the steps.
- Everyone ready during the poster: play starts straight away. A Ready moment shorter than 8 s: no poster. Paused: poster and steps stop where they are.
- Reduced motion: no fade and no movement; the poster changes to the steps at once.

**The shared screen**

- **The style decides the look, not the game's cover** (owner, 25 Dec 2026). The boards show Studio, and every built-in style on `IN_board5`. No `GAME_COVERS` or `MAP_COLOURS` here.
- Background: the style's own `.room` background with its own motion. Text, fonts, capitals, corners and text size from the style, like the other game screens.
- The pictures take the style's colours: `--t` text, `--m` muted, `--ac` accent, `--ai` text on accent, `--bg1` background, `--s` surface. The pointing hand is always white with a dark outline (#17131f). Paper, cards, flags, the pool table and other real things keep their own colours.
- Games differ by one of the style's own answer colours (`answerColour` in `how-to.json`: 1 = `--a1`): a soft glow behind the poster picture (52% in dark styles, 34% in light ones, gone at 60% of the way), and a light tint behind the step pictures (26% and 16% into the surface).
- Step cards follow the style's tiles. Filled and flat: tinted picture, the words on the surface colour. Outline: a 3 px line in the answer colour, no surface. Glass: see-through with a thin line.
- The number circles, *Ready*, the time icon and the line at the bottom use the accent.
- Wide letters (mono, capitals) get a smaller size so everything fits; use the app's fit-text. Check the contrast in every built-in style, the light ones too, and in a style someone made.
- The poster picture is at the right; the maps, Street view and the border fill the right side and fade to the left and the bottom (see the views).
- The name on the poster is at most two lines (Rock paper scissors: three) and never touches the picture; check nl, de and ro. A step text is always one line: make it smaller if a language needs it, never cut it off.
- A cover the owner uploaded in Admin › Minigames replaces the poster picture, not the steps.
- Faces: grey is not ready, colour with a tick is ready. Up to 8 players everyone; with more, the six newest and *24 / 40*.
- Time: the seconds of play at the right (minutes from 60 s); nothing when a game has no time. The line at the bottom is the Ready time running out, without a number.
- Gone from the shared screen: the long text, *On your phone*, the chips, *0 of 4*, *Starts when everyone taps Ready…*. Screen readers still get the long text and who is ready.
- Texts that follow a setting: *Stop at {target}*, *First to {n} wins*, the time. *Next door counts* is left out when a neighbour scores 0, *Wrong costs time* when a wrong tap is free. With two steps left, the two cards share the width.
- Neighbours never marks the country on the map: only its name and flag (owner, 24 Dec 2026).

**The phone**

- The three steps at once, no poster, in the game's style: picture 168 px at the left, text 20 px. *Ready* stays where it is and works from the first moment. After it: *You're ready*, and the faces.
- It fits without scrolling on 390 × 844, 375 × 667 and 320 px wide, also with *Bigger text*: the cards get lower, the button stays.
- With no shared screen the phone is all there is; nothing on it may say “look at the screen”.

**Your own explanation**

- Written by the maker (`explain.text`, or their own *how to play* in Look › Texts): their words, in the game's own style. No poster and no fade.
- Text 54 px for a line or two, then smaller as it gets longer, 30 px at the smallest. What still doesn't fit ends with *Read on on your phone*; the phone always has all of it.
- Their picture at the right half, faded at the left. The points at stake as one chip with a star.
- Text boxes, slide pictures, *screen only*, their own heading and waiting for the host keep working as now.

**The host**

- The Round tab gets *Read it out loud*: the long text (`howToPlay`, with how the round pays), and under it who is ready. The preview is the real shared screen. *Start now* as it is.
- The host's phone gets the same text behind *More*.

**Duels and Territory (new)**

- A duel played as a head-to-head game gets the Ready moment **before the betting**, with the same rules and the same switch as a minigame. Scenes that exist already keep it off; new ones start with it on. A duel the host decides in the room has none.
- Territory gets it once per game, before the first round.
- Challenges on phones and side games don't get it.
- Draw together (11.2): the pictures are here; its screen comes with that game.

**Texts**: all in `texts.json` in en, nl, de and ro. Change the existing step texts where `how-to.json` has a shorter one. The guide and the instructions for an AI follow where something for makers changes.

## Tests that matter

- Every game and way to play, both screens, in all four languages: no text cut off, no text on a picture.
- Joining, reloading the shared screen and pausing at 1 s, 3.3 s and 8 s.
- Everyone ready at 1 s; nobody ready until the time is up; a Ready moment of 5 s.
- 1, 8, 9 and 40 players. A TV at 1920 × 1080, 4:3 and a small laptop.
- A saved game from before this step: its duels play as they did.
- How smooth it is on a slow device: the shared screen on a Raspberry Pi browser, and an old phone.

---

The design notes from the canvas follow, word for word.

WHAT HAPPENS
1. The poster: the name, one line, one moving picture. 3 seconds.
2. It fades out, and the name comes back small at the top.
3. The three steps come up one after another, and stay until the game starts.
The background, the faces and the time never move, so it feels like one screen.

WHAT CHANGES IN THE APP
- The long text, the box "On your phone" and "0 of 4" leave the shared screen.
- The style of the game decides the look: background, letters, corners, tiles and colours. Each game picks one of the style's own answer colours, so games still look different.
- Faces: grey is not ready, colour with a tick is ready. The line at the bottom is the time until it starts by itself.
- If everyone is ready during the poster, the game starts straight away.
- If the Ready time is shorter than 8 seconds, there is no poster, only the steps.
- Someone who joins late, or a screen that reloads, goes straight to the steps.
- With "less movement" switched on, the pictures stand still and the poster changes without a fade.
- If you set your own cover picture in Admin, that picture is used on the poster.

NEW, SHORTER WORDS
The app already has three steps for every minigame. Some were too long for a big font, so they are shorter here, for example:
- Closer scores more: Closer is more
- See your secret word: See your word
- Vote out the odd one: Vote one out
- Too early: you're out: Too early is out
- Nobody knows which: It's all luck
- Get to the end (Drive the bus): Wrong? Drink
Each poster also needs one new line. All of it needs translating to Dutch, German and Romanian.
"Stop at 10.00" uses the time you set.

CHECKED AGAINST THE REPO: 37 GAMES
- 20 minigames (sections 1, 3 and 4).
- 9 other ways to play "Where in the world?" (section 5). Today they would all show the steps for dropping a pin, which is wrong for flags, shapes, the arrow, neighbours, hot and cold, paint and borders. (Draw the border already has its own.)
- Territory, 6 duel games and Draw together (section 6).

WHAT CHANGES IN THE APP
- The app picks the poster by how the map game is played, not only by its name.
- Duels: "how it works" is new here. It comes before the betting, so everyone knows the game they bet on.
- Territory: once, before the first round.
- Draw together: comes with that game when it is built.
- "First to 2" and "First to 3" follow your setting. So does the time.
- "Next door counts" is left out when you set a neighbour to 0 points, and "Wrong costs time" when a wrong tap is free.

NOT INCLUDED, ON PURPOSE
Slots, blackjack, packs, and the coin and roulette on your own phone: nobody waits for those together. Votes, quizzes and other rounds only show an explanation if you write one (section 7).
Neighbours shows only the name and the flag, never the country on the map, as you changed it on 24 December.

YOUR OWN EXPLANATION
If you typed your own text, that is what people see: in your style, big, with your picture. No poster and no fade.
The letters get smaller when there is more text, but never smaller than 30. If it still doesn't fit, the rest is on the phones.

THE PHONE
The same three steps as now, with the moving pictures instead of icons. No poster, because you want to tap Ready.

THE HOST
"Read it out loud" is new: the long explanation, for when someone asks how it works. It replaces the long text on the shared screen.
