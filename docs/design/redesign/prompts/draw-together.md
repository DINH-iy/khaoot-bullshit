# Draw together · build spec (page 54, canvas part 2)

Canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511. Boards: `BOARDS.md`, section 54. Every screen is also a picture at its real size in `boards/54-draw-together/views/`.

A new minigame for teams. A team draws on one paper, everyone in their own part. The other team guesses what it is, and the host decides if they were right.

## Read this first

- It is **a new minigame** with its own key (`draw-together`), next to *Pass the pencil*. *Pass the pencil* and its animation mode stay exactly as they are; no existing game changes.
- **Reuse** from *Pass the pencil*: the drawing pad with its 16 colours and 4 sizes, the live lines, how drawings are stored, and the frame player (`drawing/*`, `minigames/relay-drawing/*`). Reuse *Your words for this room* for the ideas.
- **The phone follows pages 50 and 53**: the line at the top, the “answer is in” row, the result order. So build it after steps 10.1 to 10.4 and use their parts.
- The boards show three scenes that move. That is the standard setting. One still drawing is the same game with *Moving pictures* off and *Scenes* 1.
- The drawings, names, scores and the 82% on the boards are samples. Match layout, sizes, type, colours, icons, texts, motion and states.

## Order: one part at a time

1. **Data and rules**: the settings, picking an idea, the parts, the scenes, the guesses, the host's decision, the points. With tests, before any screen.
2. **Drawing on the phone**: your part, the others live, the magnifier, moving pictures, done, the next scene.
3. **The shared screen and guessing**: everyone draws, the drawing plays, guesses, the answer, all drawings at the end.
4. **The host and the editor**: the panel, *Is it right?* on laptop and phone, *Drawing ideas* in the room, Configure minigame.
5. **The harder ways**: only the edge, nothing, *lines up*; a scene each; without a host.

## Rules for building

**The paper**

- One square of 1000 × 1000, as every drawing now. A part is a rectangle on it (`x, y, w, h`); all lines are stored in paper coordinates. How the paper is cut for 2 to 8 players is board 6: always equal parts.
- The server checks that a line stays inside its part and cuts off what falls outside. The phone does the same while drawing, so a line stops at the edge.
- Every player gets another part in the next scene, as far as that is possible.
- Undo, eraser and clear only touch your own lines.
- Live lines go to your own team only, at most every 100 ms, as in *Pass the pencil*. Someone who reconnects gets the whole paper again.

**Secret until the drawing is shown**

- The shared screen and the other teams never receive a drawing, an idea or a guess before its moment. Not in the room state, not in a file name, not in a picture's description. Send only who is busy and who is done.
- The guessing team never receives the idea before the host's decision is shown. The host sees both.
- The team that drew sees the other team's guess only at the answer.

**Ideas**

- An idea is 2 to 60 characters. The room's own list goes first, then the game's list, then the ready-made ones. Teams never get the same ones, and an idea played in this room doesn't come back.
- Write 120 ready-made ideas per language (en, nl, de, ro). Short, funny, easy to draw, fine for children and colleagues: something doing something (“A penguin misses the bus”). Not one word, no names of real people or brands. **Show the owner the English and Dutch lists before using them.**

**Guess, bet and points**

- Everyone in the guessing team can write one guess and vote for one. Most votes is sent; a tie goes to the captain, else to the first one written. Time up: what was written counts.
- The host picks Not it, Close or Got it, then *Show the answer*. Until then the choice can be changed. After it, *Correct scores* works as always.
- Standard points: Got it 10 and Close 5 for every player in the guessing team; 5 and 2 for the team that drew it; 2 for a right bet, where Close counts as “they got it”. All of them can be set. No points shows no number, never “+0”.
- With more than two teams all others guess at the same time and the host judges each guess.

**When it goes differently** (board 8)

- Time up sends what is drawn. An empty part stays white. A scene where nobody drew anything is skipped.
- Someone leaves: the others are asked, the first yes gets that part too. Coming back gives it back. Joining halfway: a part from the next scene.
- One team only, or a team of one: a team of one draws the whole paper; with one team the round doesn't start and the host sees why.

**Other things**

- A game with only this scene opens in Minigame Tryout and the test bench, and in the arcade under *Drawing*, where the team that drew decides.
- Reduced motion: moving drawings stand still with a play button and *next picture*.
- The gallery keeps them as one drawing per scene that moves, with everyone who drew it, not as loose parts.
- Also the AI instructions in `docs/guides/importing-games.md`, the text import with its example, `docs/guides/using-the-app.md`, the in-app guide, and a cover like the other minigames.
- Drawing with a finger on a small part is the risk of this design. Test 6 and 8 players on a 375 px wide phone with the magnifier early, and tell the owner how it feels.

## Tests that matter

- Every team size from 1 to 9, uneven teams, three teams.
- A line that starts in your part and leaves it; a line sent for someone else's part (refused).
- What each role receives in every phase: own team, other team, shared screen, host.
- Leaving and coming back in the middle of a scene; the captain leaving during the vote; the host pausing.
- 1 scene and 5 scenes, moving on and off, all three ways to see the others.
- Too few ideas; the same ideas twice in the list; an idea with an emoji.
- Points for every outcome, the bet, and the best fit; a decision changed before the answer.

## Not decided or not checked

- Whether three moving scenes or one still drawing should be the standard. The owner hasn't chosen; the boards show three. Ask before finishing part 1.
- *Lines up* needs trying out with real drawings: how close lines must meet to count is a guess until then.
- With 5 or more scenes and 8 players the frame player hasn't been tried on an old phone or the Pi.

---

The design notes from the canvas follow, word for word.

DRAW TOGETHER (new minigame, for teams)
A team draws together on one paper: one drawing, or a few scenes that move. The other team guesses what it is. The host decides if they were right.

HOW IT GOES
1. Pick (20 s): each team gets three ideas to choose from, and no other team has the same ones. Everyone votes, the most votes wins.
2. Draw (3 scenes of 45 s): one square paper for the whole team. Everyone draws at the same time, sees everything the others draw, live, and can only draw in their own part.
3. After every scene the whole paper plays for a moment. In the next scene everyone gets another part.
4. The drawings come on the big screen one by one. Every player of the guessing team writes a guess, then the team votes for the one to send. The team that drew it bets: will they get it?
5. The host taps Not it, Close or Got it. Then the big screen shows the answer.
With two teams about 6 minutes; one still drawing about 3.

ONE DRAWING, OR SCENES THAT MOVE (settings)
• Moving pictures on or off. On: with + you add a second or third picture to your part; the one before it shows through lightly. One picture is enough, so quick players can make the wheels turn while the rest stands still. Off: no +, no play button.
• Scenes: 1 to 5. With 1 scene everyone draws once, and nothing says “scene 1 of 1”.
• Every mix works: one still drawing, one scene that moves, or five still scenes one after the other.
• The words are the same either way: Jets' drawing, What is this? One still drawing has no film strip around it on the big screen.

YOUR PART
• Always equal: 2 players half each, 3 a third, 4 a quarter, and so on up to 8 (board 6). More than 8: the team draws two papers at once; with one scene the paper is cut into more parts.
• Your part is white with a bright edge, the others' are a little grey with their face. A tap outside your part lights yours up. A line stops at the edge.
• The magnifier makes your part big, for fingers on a small paper.

HARDER (a setting)
What you see of the others: everything (standard), only the edge, or nothing. With the last two the pieces click together after every scene and you see how many lines meet: “82% lines up” (a sample number). It compares the lines on both sides of every cut: the same place and the same colour. Empty on both sides doesn't count. The best team can get +3 at the end.

POINTS (all of these can be changed)
Got it +10 and Close +5 for every player in the guessing team. The team that drew it: +5 or +2. A right bet: +2 for you. For the bet, Close counts as “they got it”.

STAYS SECRET
The big screen shows only who is busy, never a drawing or the idea, until everyone has drawn. Phones only get their own team's idea and drawing. The host sees everything.

MORE THAN TWO TEAMS
Every drawing is guessed by all other teams at the same time; the host gives each guess its own answer.

YOUR OWN DRAWING IDEAS
• In the editor: Configure minigame › Drawing ideas. In the room: the window Your words gets a third part, Drawing ideas. The room's list goes first.
• Three per team are needed. The window says if there are enough; ready-made ones fill up the rest (can be turned off).
• An idea that was played in this room doesn't come back.
• Before scene 1 the host can give a team three new ones (More).

WHEN IT GOES DIFFERENTLY
• Time is up: what you have drawn goes in by itself.
• Someone leaves: the others are asked, the first yes draws two parts. Coming back gives you your part again.
• Someone joins halfway: a part from the next scene on, and guessing right away.
• Nobody guesses: Not it.
• Without a host (arcade) the team that drew it decides, by votes.
• Reduced motion: moving drawings stand still, with a play button and next picture.
• Writing words in the drawing is against the rules. The app can't check that; the host can choose Not it.

WHAT IS ALREADY THERE
Pass the pencil has an animation switch: one word out of 12 fixed ones, one drawing per turn, and the others pick the word from a list. It stays, so games that use it don't change. Reuse its drawing pad, live lines, drawing storage and player for moving frames.

FUNCTIONAL CHANGES
1. A new minigame, teams only, two teams or more.
2. Several players draw on one paper at the same time, each in a part, and see each other's lines live.
3. Moving pictures on or off, and 1 to 5 scenes.
4. Ideas from the host and the editor, dealt so that teams never get the same.
5. A written guess that the host judges: Not it, Close, Got it (keys 1, 2, 3), also on the host's phone.
6. Team votes for the idea and for the guess; bets by the team that drew it.
7. The harder way: only the edge or nothing, with the “lines up” score.
8. 120 ready-made ideas in four languages: still to be written.
9. The drawings in the gallery, moving when they move, not as loose pictures.

A SCENE EACH
Your first idea is a setting: everybody draws a whole scene alone, all at once. The number of scenes is then the number of players.

LOOK
Phones and big screen take the game's own style. The paper is always white, as in the app now. The host and the editor keep the app's colours.
