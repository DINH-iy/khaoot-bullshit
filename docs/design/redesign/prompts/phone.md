# The phone · build spec (pages 50 to 53, canvas part 2)

Canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511. Boards: `BOARDS.md`, section “50 to 53 The phone”. Every screen is also a picture at its real size in `boards/<page>/views/`.

What it is about: the game gets the whole phone, and a phone shows a picture, face or number first with a few words. Not only text, and not only a picture.

## Read this first

**Where pages disagree, the newer one wins:** 53, 52, 51, 50, then the older phone boards (15, 21, 22, 25 and the phones on 41 to 49).

- **Page 50: only option A is built.** B (corners) and C (strip) are on the board to compare; they were not chosen.
- **The bar at the bottom is only in the lobby.** Not in a round and not between rounds. This replaces “the dock is always there” in the older boards, in map-rounds.md and in the rows of DIFFERENCES.md that say *the dock stays*. Take those rows out when the step that changes them is done.
- **The phone boards of the map rounds** (42 to 49) now have the space under the map: the map runs to the bottom, with the buttons 20 px above the safe area.
- **8-ball pool: the table does not change.** Same drawing, cloth, balls, pockets and aiming. Only what is around it is new, and it stands upright.
- **The purple is only the Party style.** Every screen takes its colours, corners, fonts, icons and answer tiles from the game's style, as now. The last rows of pages 51, 52 and 53 show other styles.
- **Texts a maker changed stay in use** (Look › Texts). A board's short line is the new standard text, not a replacement for a maker's own.

**The boards were drawn from the app at 0e04f4a.** Newer things that they don't show stay, in the same line and with the same rules: the phone while results are shown one by one with its own reactions (page 41), Territory's phones, the map games, and the country duel (it uses the frame of *Against someone* on page 52).

**Behind the sheets on page 51 you still see the old result screen and the old bar** (“+0”, *Points this round*, Menu · Scores · React · Break). That is only the background of the picture: page 53 is what belongs there.

The names, faces, scores, the chess position and the drawn creatures on the boards are samples. Match layout, sizes, type, colours, icons, texts, motion and states.

## Order (BUILD_PLAN 10.1 to 10.9)

One step at a time, each playable on its own and approved by the owner before the next. 10.1 first: every other screen stands under that line. A step never leaves something out of reach: while 10.1 is live and 10.2 isn't, Scores, Chat, Players and Break are in today's menu.

## Rules for building

**One of each**

- One top line for questions, minigames, map rounds, results, side games and matches; one sheet for every menu; one “answer is in” row; one result order; one end screen for matches. Replace the parts that do this today, don't add new ones next to them.
- The arcade, the test bench, Minigame Tryout and the editor's phone previews show the same parts, so they change along. Check each.
- Remove what is left over: styles, texts and room for the old bar (the 96 px at the bottom and what sits above it in question, reveal, social, scores, finale, minigame, side-game and map styles).

**Phone sizes**

- Check 390×844, 375×667 and 320×568, in portrait and landscape, with *Bigger text* on, with the keyboard open, and in the longest of the four languages. Labels stay on one line; a name that doesn't fit ends in ….
- Nothing important behind the notch or the home bar. A swipe up from the bottom edge must not press a game's button by accident.
- Buttons at least 44 px. Contrast as now. Unpicked answers fade to about 20% once your answer is in. If they can still be tapped, their words must stay readable: when the board's value fails the contrast check, use the lowest that passes and tell the owner.
- Reduced motion: screens switch, nothing slides, spins or flips.

**What the server does**

- “Who has answered” sends player ids only, never what they chose, never whether it was right. In an anonymous round send the number and no ids.
- A poll shows who picked what only when the round isn't anonymous.
- Unread chat, last message and private message counts follow the same rules as reading them: no team or private text to anyone else, nothing from a muted player.
- Faces, scores and places keep to the room's settings: scores hidden means no place card, no Scores card in the menu, no totals in the line.
- New fields are optional, so an open room and a phone that still has the old page keep working through an update.

**Blackjack (10.6)**

- The rules are in the note of page 52, from the page the owner sent (Holland Casino). The server decides everything: cards, whether a move is allowed, chips.
- A round holds a list of hands, each with its own cards, bet and result. Every extra bet is taken in the same transaction as the move, once, also when the phone sends it twice.
- A hand that was open before the update has a hidden dealer card. Finish it by the old rules; don't change or cancel it.
- Tests: hard 9, 10 and 11 against soft hands and other totals; double after a split; four hands and no fifth; split aces get one card; 10 with king can be split; 21 after a split pays 1 to 1; the dealer's blackjack gives back what was added and takes the first bet; all hands over 21 and the dealer doesn't draw; not enough chips; 3 to 2 on an odd bet rounds as now; leaving and coming back in the middle of the second hand.
- The shoe is six decks shuffled for each hand, so the same card can come at most six times.
- Update what the app says about blackjack in *How it works* and using-the-app.md (English only, owner 24 Dec).

**Slot odds (10.6)**

- Work out the odds from `SLOT_SYMBOLS` in one function next to it, with a test that adds up every possible result. Never type a number in. The sheet also shows the pay for the bet you chose now.
- As the weights are today: some win 1 in 19, and about 94 of every 100 chips come back over time.

**Chips and side games in general:** for the other games the odds, payouts, limits and rules don't change. A side game still closes and is kept when a round needs you.

**Leave alone:** the shared screen, the host's screens (also the host's phone), the editor, scoring, and what a minigame is about.

**Also update** texts in four languages, `docs/guides/using-the-app.md` (section 3 and *Side games and chips*), the in-app guide, DIFFERENCES.md and OPEN_POINTS.md. If a maker can set something new, also the AI instructions in `docs/guides/importing-games.md`, the text import and its example.

## Tests that matter

- Every game type, built-in style and phone size above: nothing cut off and nothing behind a button. Compare the built-in games before and after.
- Go through the whole menu by keyboard and screen reader: focus moves into the sheet and back, Esc or the phone's back button goes one step back.
- React stays open while the round changes; the limit of reactions per 10 seconds is kept.
- Break votes from the line and the menu; the count for everyone; the vote taken back.
- An answer sent without a connection, sent twice, changed, and sent in the last second.
- The captain leaves in the middle of a round; a player without a team; scores off; reactions off; chat off; side games off; everything off.
- The existing browser tests that press the bar during a round now go through the line or the menu. Change how they get there, not what they check.

## Not drawn, not decided or not checked

- Who wrote this, about a player, party choice, duels and bets, music rounds and the country duel have no board of their own. They follow the same status row and result order (10.9). Show the owner a picture of each before finishing it.
- The extra space (about 56 px, 91 px in team questions) was measured in a browser at phone size, not on real phones.
- How well people find Break and Chat in the menu hasn't been tested with players.

## Owner's answers (23 December 2026)

- **Blackjack (10.6):** the rule change is approved; build it with the tests above, without stopping for a separate OK.
- **Unread chat (10.2):** what you have read is kept on the phone (the browser, per room); no database change. Another phone sees older messages as unread once.
- **Commits:** the owner commits; steps 10.2 to 10.8 are built one after another.

## Owner's answers (24 December 2026)

- **10.5 to 10.9 one after another**, without stopping between steps.
- **10.9:** build its eight parts one after another without waiting; at the end show the owner the 390×844 pictures (picking, answer in, result) of each part, and fix what the owner doesn't like.
- **Blackjack's rules text:** English only, like the other new redesign texts (overrides “in all four languages” above).
- **The host's *Open gallery* link** at the end (too pale on white): fix it along the way.

## Step 10.9 in detail

What each round without a board needs is in [phone-10-9.md](phone-10-9.md).

---

The design notes from the canvas follow, word for word.

## Page 50 · the bar

CHOSEN: A
During the game there is no bar: Menu and React sit in the line at the top, in a round and after it. The full bar is only in the lobby.

THE LINE
· 44 px buttons with 24 px icons, name 16 px, time 18 px. Left Menu, right React, between them the round, the break votes and the time.
· The round's name is cut off with … when it doesn't fit.
· React turns the line into your last six reactions. It stays open so you can send more; × or the next answer closes it. + opens all reactions and sounds.
· Break: in the menu. As soon as one player votes, the count appears for everyone, and one tap joins.
· The pink dot sits on Menu, as now.
· Reactions off in this room: no React button.
· Colours, corners, font and the icons from Look › Phone menu come from the game's style.

TEAMS
· Your team's letter (or its celebration emoji) in its colour takes the place of the game's icon. The coloured stripe at the very top stays.
· Under the round's name, the one thing that matters now: “You answer” or “Noor answers” with a crown, your team's place and score while it's live, or just the team's name.
· Gone, because the line says it: the pill “You answer for Jets”, the card “You play for Jets”, and the team's name as a second heading. How the team score counts moves to How to play. “Jets share one runner” stays.
· Teammates of a captain get the same line, plus a chat button on “Noor is choosing…” that opens the team chat. No button when chat is off.

HOW IT MOVES
· The game starts: the bar slides down and out (360 ms) while the two buttons pop in at the top. Back in the lobby: the other way around.
· It doesn't come back after an answer or between rounds, as it does now, so nothing jumps. Scores are on your place card (page 53), Chat and Break in the menu.
· Reduced motion: it just switches.

FUNCTIONAL CHANGES
1. The bar goes away for the whole game, for everyone in the room; the bottom margin goes from 96 to 20 px, plus the phone's own safe area.
2. Menu, React and the break count in the top line of every round: questions and minigames, and the get-ready and how-to-play screens.
3. Last six reactions in the line, one tap to send. The limit per 10 seconds stays.
4. The team in the line, and its three old places removed on phones. The shared screen doesn't change.
5. Team chat from the “is choosing” card.
6. Roulette, Speed run and Pass the pencil can use the new space (now a fixed size).
7. The same in the arcade; there the leader's button shares the line.
8. Side games still pause only for the players a round needs.

HOW THE PHONES WERE MADE
Pictures of your real app with the bar taken out; the line is drawn on top. The map without teams is the canvas map.

SOURCES
Apple, Human Interface Guidelines: Game controls, Going full screen. Nielsen Norman Group: hidden menus get used less. The app sketches are simplified and show the idea, not exact screens.

## Page 51 · the menus

ONE SHEET FOR EVERYTHING
· Every menu is the same sheet: full width, from the bottom, with ‹ back, the title and ×. Going deeper slides to the left, going back to the right, inside the same sheet. Dragging down or tapping outside closes it.
· No more than about 90% of the screen; longer lists scroll.
· Buttons at least 44 px, rows 56 px.

THE MENU
· Scores and Chat are big and tell you how it stands: your place and points, new messages and the last one.
· The rest is a list, so an option that is off (chat, side games, challenges, break) leaves no hole. If Chat is off, Scores takes the full width; if scores are hidden, Chat does.
· The number behind Challenges counts what waits for you.
· While you play, side games and challenges say “After this round”.
· Birthday vote: a row under Break when it's on.
· Arcade: Leave stays in the leader's menu, as now, so This phone takes the full width.

TEAMS
· The team under your name, a Teams tab in Scores, players grouped by team with the captain's crown, and the team's own chat with its name.
· Without teams the tabs and groups aren't there, and the room code is under your name.

FEWER MENUS
· Language, the microphone test and feedback are inside This phone.
· Side games: two tabs instead of a search box with four filters. Search comes back above 12 games.
· Challenge someone: who, which game, first to and stake on one sheet.

STYLES
· All colours, corners and fonts come from the game's style. Look › Phone menu keeps choosing the icons.

FUNCTIONAL CHANGES
1. Unread count and last message on the Chat card, and a dot per channel. The app now doesn't track what you have read.
2. Movement since the last round in Scores.
3. Private message straight from Players.
4. Packs progress and your leaderboard place on the side game tiles.
5. Stake as fixed steps (for fun, 10, 25, 50, 100) instead of − and +. Steps you can't afford are dimmed.
6. Vote for a break from the menu without closing it.
7. The challenge message at the top is one row; × means later.
8. Reply privately from a message in the room chat, next to Report. Tapping a message shows both; the small flag beside every message goes.
9. Feedback in the game's colours on phones. The name box goes when the app already knows who you are.

Each game's own settings stay: creatures each, table and time per shot, map, lives and time. The pool's starting side, line and ball behaviour sit behind “More” at the end of the sheet, only for pool.

The side games themselves are on page 52.

## Page 52 · side games

ONE FRAME
· The same line as in a round (page 50): ‹ back, the game, your chips, i. The game fills the rest, the buttons are at the bottom.
· Against someone the line shows you, the score and the other. The ring is on whose move it is. ⋯ holds How it works, Chat, Offer a draw (chess) and Give up.
· If a round starts, the game closes and is kept, as now.

THE GAMES
· Slot machine: three rows, the middle one counts. Under the reels a row with the odds; it opens what every line pays with your bet, and how often it comes. Those numbers are worked out from the weights in the code (SLOT_SYMBOLS), never typed in, so they stay right when the weights change.
· Blackjack: the table from the start, the result on the table. Hit, Stand, Double and Split always stay in the same place; what you can't do now is dimmed. After a split the hand you play is lit; three and four hands get smaller cards.
· Roulette: betting and the wheel are two screens, so nothing scrolls. Undo takes back the last chip, holding it clears all. Same again repeats your bets. Tap the selected chip to type an amount.
· Heads or Tails: tap a side and the coin flips.
· Packs: tap or tear. A new item says New, an epic or legendary glows. The collection has its own page by rarity.
· Leaderboard: one number per player (won minus put in) instead of two.
· Rock paper scissors: both hands appear at the same moment.
· Tic-tac-toe, chess: the last move and where you can go are shown on the board. Taken pieces sit above and below it.
· Creature duel: the moves sit side by side, on your thumb. With three creatures, a row of the other two sits above the moves to switch.
· 8-ball pool: the table itself doesn't change: same drawing, cloth, balls, pockets and aiming line. It stands upright, as Rotate table does now, but the text and buttons around it stay upright too, and you shoot from the bottom up. Around it: power left, fine aim right, potted balls above, spin next to Shoot. Assist, Swap sides and Rotate table move to ⋯.
· Brick Rally: same controls as now, with both players' progress.
· The end is the same for all six: who won and how, the replay, save as video, another game, rematch.

BLACKJACK RULES (Holland Casino, from the page you sent)
· Six decks, shuffled for every hand.
· The dealer has no hidden card: the second one comes after you're done. Stands on 17 or more, soft 17 too.
· Double: with your first two cards, on a hard 9, 10 or 11. One more card, then the hand stops. Also after a split.
· Split: two cards of the same value (a 10 and a king too), up to four hands. Split aces get one card each and can't be split again or doubled.
· Doubling and splitting put in your bet once more; without enough chips they are dimmed.
· Dealer has blackjack: you lose only your first bet, what you added comes back.
· Blackjack pays 3 to 2; equal is your bet back. No insurance, no surrender, no side bets.
· Not on that page, but usual: 21 with two cards after a split counts as 21, not as blackjack. And if all your hands are over 21, the dealer doesn't draw.

YOUR LOOK
· Character, Photo and Draw as now, on one screen without scrolling. The dice is Surprise me. × closes without saving.

STYLES
· Everything follows the game's colours, corners and fonts. The felt, the wheel, the cards and the chess board keep their own colours.
· Reduced motion: no spinning or flipping, the result appears at once.

FUNCTIONAL CHANGES
1. Last seven numbers at the roulette, and Same again.
2. Progress of the other player in Brick Rally while you race.
3. The same end screen, replay and rematch for Brick Rally.
4. Chat with your opponent from the game.
5. × in the look editor closes without saving (now only Done).
6. Thickness as a slider in Draw.
7. The pool table upright as the standard.
8. Blackjack: split (new), several hands in one round, double only on 9, 10 or 11 (now on any two cards), no hidden dealer card, and the dealer's blackjack takes only the first bet. This is a real rule change: the server keeps a hand per split, and a hand that is open when the update lands is finished by the old rules.
9. Slot machine: the odds sheet.
For the other games odds, payouts, chips and rules don't change.

## Page 53 · answer in and results

THE IDEA
A picture, face or number first, with a few words under it. Never only text, never only a picture. At most one short line; the big screen tells the story.

YOUR ANSWER IS IN: ONE WAY
· Your own answer stays where it was; everything else fades to about 20%. No separate “saved” screen, also not for ordering, drawing, a vote or a minigame.
· The button turns green and says “Your answer is in!” for a second, then becomes the status row: a tick, everyone's face as they answer, and 4/6.
· Up to six faces; with more players the first five and “+N”. The number always counts everyone.
· Changing a tapped answer: tap another one, as now. The rest stays final, as now.
· Icons in the tick's place: a lock when the time is up, a cloud when the answer still has to be sent, a timer when you were too late.
· A teammate of the captain sees the captain's face with a crown and three moving dots.

YOUR RESULT: ONE ORDER
· Right or wrong (tick or cross, never colour alone) with one short line, your points, the answer, your place.
· No points is no number. Never “+0”. Minus points show as −5 in red.
· The place card: your place, how it moved, your total, and the gap to the player ahead of you (or behind you when you lead). Tapping it opens Scores with everyone's points this round; the “Points this round” fold goes.
· The +10 that now flies over the text goes: the number itself pops in.
· Teams: the team's letter, the points, who's in it, and all teams under it.
· Scores hidden in this room: no place card.

WORDS
· Screen readers still get the full sentence for every screen (role=status and labels are in the boards).
· Texts the game's maker changed (Look › Texts: “Your answer is in!”, “Correct!”, “Points for you!”, …) are used for these short lines, so no existing game loses its own words. Only the long second sentences go (“You earned 10 points this round.”, “Canberra it was. You were the fastest.”).
· Questions, answers and what players wrote always stay in full.
· How to play: at most three steps with an icon and a few words. A minigame without steps keeps its short text. A maker's own explanation is shown as written.

IN BETWEEN
Get ready (the icon tells the kind of round), look at the big screen, listen, paused, and the break in the game's own break picture.

LOBBY AND CONNECTION
· One line: the game's name, the room code, your connection. The “party.” logo and “waiting to start” go.
· Bars: green three, orange one or two, red crossed out. Tapping opens the sheet; one button.
· Details in three tiles instead of a table: speed, times dropped, last saved. The p95 number goes from phones and stays for the host.
· In a round the connection only shows when something's wrong: a small pill under the line. It's also in About this round.
· Side games as four icons: your last three, and all.

STYLES
Everything follows the game's colours, corners and fonts. The answer tiles keep the shapes, marks and colours the maker chose. Reduced motion: no moving, everything appears at once.

FUNCTIONAL CHANGES
1. Phones hear who has answered (only who, never what), as minigames already do.
2. Your own order, drawing and vote are kept on the phone after sending.
3. The poll result shows who picked what on phones only when the round isn't anonymous; otherwise bars without faces.
4. Number: the guesses closest to the ends with their faces, and yours.
5. The right place per item for ordering.
6. Hearts for votes (above ten: one heart and the number).
7. How-to-play steps per minigame, in all four languages.
8. No bar between rounds (page 50 is updated).

NOT DRAWN, FOLLOWS THE SAME RULES
Who wrote this, about a player, party choice, duels and bets, music rounds and the map: same status row, same result order.
