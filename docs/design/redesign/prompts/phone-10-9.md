# Step 10.9 in detail · rounds without a board

These rounds have no board of their own. They get the look of page 53. Only the phone changes; rules, points, the shared screen and the host's screen stay as they are.

**For all of them:** the top line from 10.1, the answer row from 10.3, the result order from 10.4 (icon with one short line, points, never “+0”, the answer, your place card). Your own choice stays, the rest fades. Reuse the parts from 10.1 to 10.5. A maker's changed texts stay in use.

1. **Who wrote this** (`who-wrote.tsx`)
   - Pick: “3 of 12” small, the question if there is one, the card big (text, drawing, picture or video). Under it the players as faces with names, like view 53/33. More than six: smaller faces, and the list scrolls. Button: “Guess Joris”.
   - Guess is in: the card stays, with the face you picked under it, and the answer row.
   - **Here the answer row shows only the number, no faces.** The writer doesn't guess, so a missing face would give away who wrote it.
   - Your own card: your card, with “This one is yours”.
   - Result: right or wrong, points, the card small, the writer's face and name. If you guessed someone else: that face with a cross. If it was yours: “You fooled 3 players” and your points.
2. **Quiz about a player** (`about-player.tsx`)
   - Pick: that player's face big with “About Joris”, the question, the answers as tiles with their letters. Long answers become a list.
   - Answer is in: as 53/02; faces are fine here. It's about you: your face, your own answer, “This one is about you”.
   - Result: as 53/15 and 53/16. For the person it's about: “4 players knew you” and your points.
3. **Party choice** (`route-choice.tsx`, `vote.tsx`)
   - Pick: the routes as big tiles with the maker's colours and marks. One short line if only captains vote.
   - Vote is in: your tile stays, the rest fades, answer row “Your vote is in”. Host decides, chance or a draw: an icon with one line, no empty buttons.
   - Result: the chosen route big with “By vote”, “By the host” or “By chance”, the votes as bars like 53/18. No points and no place card.
4. **Duels and bets** (`duel.tsx`, `watch-pick.tsx`)
   - Bet: two big cards side by side with face and name, VS between them, the number of bets under each, one line with what a right bet gives. One look for every game, 8-ball too.
   - Bet is in: your card stays, the other fades, then the answer row. You are in the duel: both faces with VS, “You against Joris”, the game's name, “Starts when betting closes”.
   - While they play: the players use the *Against someone* frame (10.7); watchers see the board under the same line, without buttons. Where a phone doesn't show the board now, “Look at the big screen” like 53/36.
   - Result: the winner's face with a crown, “Joris wins”, then your bet: tick or cross and your points. A tie: both faces, “It's a tie”, no points.
5. **Song and video rounds** (`stage-media.tsx`): not a round type of their own but a question with a song or video.
   - You can answer while it plays: the normal answer screen with a small speaker or screen icon in the top line, no text block above the answers.
   - Answers open after the clip: 53/37 *Listen* for a song, 53/36 *Look at the big screen* for a video, with “Answers open after the clip”.
   - No shared screen: the player stays on the phone as now. Zoom-out picture: keep the progress and the line about answering early.
6. **Map rounds and Territory** (`where-in-the-world`, `territory-card.tsx`): keep boards 42 to 49. Only the new top line, the map to the bottom, the answer row after Lock in, the place card at the result. Map buttons sit above the answer row. Territory keeps its own cards.
7. **Country duel** (`country-duel-board.tsx`): keep boards 49/23 and 49/24 with the *Against someone* line on top (you, the score, the other); the question sits on the map under it, with its time. After Lock in your answer stays, with “Waiting for Joris” and his face. Give up and How it works behind ⋯. The end is the end screen from 10.7.
8. **Showing off and Show answers** (`showcase/phone.tsx`, `show-answers.tsx`): page 41 stays as built. Only the new top line and no bar at the bottom. The six reactions under the picture stay.

Build them one at a time in this order. Before each: show the owner a picture at 390×844 of picking, answer in, and result.
