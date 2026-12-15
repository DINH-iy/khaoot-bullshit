# Claude Design prompt: the steps before and after a scene

The owner asked (15 December 2026) for these screens to be designed in Claude Design. Paste everything under the line into Claude Design, on the "Party game redesign" canvas. Attach the screenshots listed at the end.

---

Design the screens a party quiz game shows **before a question** and **after its answer is revealed**, on the shared screen (a TV, 16:9) and on the players' phones. The app is like Kahoot: a host runs a game on a shared screen and players answer on their phones.

**How the steps work**
- Every scene people play can have steps before and after it:
  - Scenes people play: quiz, poll, order, guess the number, writing, upload, drawing, challenge, vote, who wrote this, about a player, most likely to, minigame and duel.
  - The author switches each step on in the editor. All are off by default.
- Each step is a screen of its own, shown on every screen at once. The host moves on with Next.
- **Before the question**, in this order:
  1. *Title card*: the kind of scene, big ("Quiz", "Writing", "Challenge", "Minigame · Tap race"). The question itself is not shown yet.
  2. *Scoreboard first*: the standings before the question starts.
  3. *How it works*: the scene's explanation, with the points and time at stake; players tap *Got it!* This one exists already (board STv_explain / SPhone_explain). Keep it, and make the two new steps feel like the same family.
- **After the reveal**, in this order. The reveal itself (the answers with the right one ticked) stays as it is.
  1. *Who got it right*: the players this scene gave points, with their faces, names and "+10". The fastest or highest come first. There can be none ("Nobody got it this time"), one, or forty.
  2. *Points this round*: every player with what this scene gave them, most first (a list like the scoreboard, with "+10").
  3. *Scoreboard*: the totals, moving from the last time they were shown (the existing scoreboard, boards RTv_scores / RPhone_scores).
  4. *Leader*: only the player in first place, big, with their total. Show a tie for first place too.

**The look**
- These are game screens: they use the **game's own look** (its colours, fonts and background), not the app's tool colours.
- A scene's *Results* screen can have its own look: a background, two colours and a graphic behind it. The graphics are the round graphics: Beams, Spotlight & curtain, Number slam, Neon sign, Film countdown, Christmas, New Year's Eve and Birthday.
  - The steps after the reveal show in that look and graphic; the steps before the question show in the intro's.
  - Design each step so it reads well over the busy graphics (Birthday, with its bunting and balloons) as well as over a plain background.
- The shared screen keeps the round chip top left ("Round 2 · Music", or the game's name). Phones have their usual quiet head.
- Follow the canvas rules (page 00 and DESIGN.md). Phones get compact screens.

**Show these states**
- Title card for: a quiz, a writing round, a challenge and a minigame (with the game's name and cover).
- Who got it right with 0, 1, 6 and 40 players (how the faces wrap or shrink, and "and 28 more").
- Points this round with 3 and 40 players. A team game, where points go to teams.
- Leader: one leader, and a tie for first place.
- Each step on a phone: the player's own result where it matters ("You got it! +10", "You're 3rd").
- Each step over the Birthday graphic and over a plain background.
- The host's screen: the host button says *Next* on every step, and *Start the round* on How it works.

**What I want back**
- One board per step, shared screen and phone, with the states above.
- How a step enters and leaves (a short motion note), so steps one after another feel like one sequence.
- The shared parts (face with name and points, the big heading, the points chip), so each is designed once.
- Notes on anything you'd change about what the steps do, kept separate from the visual design.

Screenshots to attach (take them from the app as it is: a quiz with every step on, played in the editor's Game preview):
- the title card;
- Scoreboard first;
- How it works;
- the reveal;
- Who got it right;
- Points this round;
- Scoreboard;
- Leader;
- the Leader step on the phone;
- the editor's *Before & after* tab.
