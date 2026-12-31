# Making a game from text (for example with an AI)

You can create a whole game by pasting text into **Your games → Import from text** on the host menu. The text is JSON in a simple format described below. It is easy to write by hand and it is the format AI assistants such as Claude or ChatGPT produce reliably.

## How it works

1. **Copy the instructions.** In **Your games → Import from text**, press **Copy instructions for an AI** (the same button is in the full guide). This copies the section "Instructions for the AI" below.
2. **Describe your game.** Paste them into an AI chat, and below them describe the game you want. The AI first asks a few short questions (who plays, how long, teams or not, which kinds of rounds, a style) and waits for your answers; say "just make it" to skip them. For example: *"A 20-minute pub quiz about the 90s for 12 friends: a welcome screen, five timed questions, a caption contest with voting, and the party chooses between a music round and a movie round before the final scoreboard."*
3. **Paste the answer.** Copy the AI's answer and paste it into the import box. Code fences (```` ```json ````) and a sentence before or after the JSON are fine.
4. **Import.** Press **Import**. The game is created as a draft and the editor opens.
5. **Check it.** Check the scenes. Any problem is shown in plain language on the scene it concerns. Fix it in the editor, or ask the AI to fix it and import again.
6. **Rehearse, then publish.** Use **Rehearse** to try it, then **Publish** to play it with everyone.

Nothing is lost: if the text is a game with mistakes, it is still imported as a draft with its problems listed. Only text that is not JSON at all is refused.

To change an existing game with an AI, use **Export as text** in the editor, give the result to the AI with your request, and import its answer as a new game.

## What is needed

- **JSON**, with a `title` and a list of `scenes`.
- Each scene needs a `type` and its text. Everything else has a sensible default.
- Limits: up to 100 scenes and 256 KB of text, 2–12 answers per question, 2–8 items to order, 2–8 routes per party choice, timers from 1 second to 1 hour.

Defaults when something is left out:

- scenes play in the order listed, starting with the first;
- names (`id`s) are made from the text;
- quiz questions get 20 seconds and 10 points;
- writing rounds get 60 seconds and 240 characters;
- uploads get 90 seconds and accept pictures;
- party choices get 20 seconds, with everyone voting, a random pick on a tie or when nobody votes, and counts shown when the route is announced.

## Format reference

Top level:

| Field | Meaning |
| --- | --- |
| `title` | Name of the game (required). |
| `scenes` | The scenes, in play order (required). |
| `start` | `id` of the first scene. Default: the first scene. |
| `look` | Optional texts, style and animations, see "Look & feel". |
| `wheels` | Optional wheels of fortune: `[{ "title": "Forfeits", "entries": ["Sing a song", "Tell a joke"], "removePicked": true, "spinSeconds": 5 }]`, optionally with its own slice colours, `"colors": ["#f39200", "#7ac6b6"]` (2–8; otherwise the game's answer colours). A scene with `"spin": "Forfeits"` lets the host spin it there. The result then stays in a corner of every screen until the host clears it; `"wheelNote": "once"` shows it only on that scene, `"wheelNote": "round"` until the next round starts, `"wheelNote": "never"` keeps no note at all (the spin shows its result, then nothing stays on the phones or the screen). `"wheelClear": true` on a later scene stops showing the last result. |
| `awards` | The end-of-game awards in order, from `winner`, `teamWinner` (the team with the most team points, left out without teams), `mostCorrect`, `mostWrong`, `fastest`, `slowest`, `mostVotes`, `minigameChamp`, `luckiest`, `mostReactions`, `fewest` (the wooden spoon: fewest points) and `scene` (most points in one scene). Leave out for all of them; `[]` for none (the game then ends with the podium alone). An entry can also be an object with its own title, and `scene` needs one: `{ "award": "scene", "scene": "karaoke", "title": "Karaoke champion" }` (`"scene"` is a scene's `id`). |
| `awardsAuto`, `awardSeconds` | On the shared screen the awards move on by themselves, each for `awardSeconds` (3 to 60, standard 6). `"awardsAuto": false`: the host steps through them. The host can change both in the room. |
| `sideGames` | `false` to leave out the side games on the phones (slot machine, blackjack, packs, challenges). Default: on, just for fun. |
| `autoRevealSeconds` | Reveal ready results automatically after 0–120 seconds. 0 means as soon as ready. Omit for manual reveal. |
| `birthdayVote` | Set to `true` to enable the private birthday vote for players. |
| `territory` | Territory, a team mode around the rounds: `{ "map": "europe" }` (or `"asia"`, `"africa"`, `"north-america"`, `"south-america"`, `"oceania"`, `"world"`) with optional `start`, `who`, `picks`, `battles`, `battleSeconds`, `regionBonus`, `perCountry`, `ready`, `off` and `own` (see the AI instructions below). Team rounds with `"after": { "territory": true }` then let the best team take a country after their reveal. Default: off. |
| `questionCounter` | Set to `true` to show “Question 4 of 12” on the shared screen during questions, with a short bar of how far the game is. Only rounds players answer count (a quiz scene with 8 questions counts 8); intros, scoreboards and minigames do not. Default: off. |
| `idleCloseMinutes` | Close an empty party room after this many minutes (0 to 1440). Default: 0. A host or player connection resets the countdown. |
| `quickTime` | Seconds the host's quick time button adds to a running round. Default: 30. The host can change it in the room. |
| `getReady` | “Get ready” countdown in seconds (0–10) before every round with answers: phones show “Up next”, the kind of round and the count, and the shared screen the number in a ring that runs out. Default: 0 (none). The host can change it in the room. |
| `chips` | `true` to play the side games with chips (play money): bets, stakes in challenges and a leaderboard. Default: off. The host can still switch both in the room. |
| `openInvites` | How many challenges a player can have waiting for an answer at once (1 to 10). Default: 3. The host can change it in the room. |
| `room` | The room's starting settings: `"showScores"` (players see the scores during the game), `"reactions"` and `"reactionLimit"` (1–30 per player every 10 seconds, or 0 for no limit), `"breakVotes"` and `"breakPercent"` (10–100% must agree), `"autoClose"` and `"autoCloseSeconds"` (end a round 1–30 seconds after the last answer), `"codeOnScreen"` (the room code in a corner of the shared screen), `"screenButtons"` (the shared screen's Show the QR and Full screen buttons) and `"captainsHint"` (the shared screen's captains line). Example: `{ "showScores": false, "autoCloseSeconds": 5 }`. Leave a setting out for the standard (scores shown, reactions on at 10, break votes at 50%, close 3 seconds after the last answer). The host can change them in the room, except `autoClose` and `autoCloseSeconds`: once the game starts, those stay as the game set them. `"saveOnTap"`: a tap on an answer saves it at once and the player can still change it until the round closes; an imported game has it only when it says `"saveOnTap": true`; without it players choose and then press **Save answer** (as in games made before this setting). |

Every scene can have:

| Field | Meaning |
| --- | --- |
| `id` | Short name used to connect scenes, for example `"music-round"`. |
| `type` | One of the types below. |
| `seconds` | Timer. Leave it out for no timer (the host continues). |
| `next` | `id` of the scene that follows, or `"end"` to end the game there. Default: the next scene in the list. |
| `look` | Optional look for this scene only, see "Look & feel". |
| `newRound` | Games from before the Round scene: this scene starts a new round (`true`, or the round's name). On import a Round scene with that name is put in front of the scene (a cutscene with it becomes the Round scene itself). New games use a `round` scene instead. |
| `phones` | What phones show of the scene's texts, text boxes and pictures: `"everything"` (the default), `"title"` (only the title or question) or `"nothing"` (phones show *Eyes on the screen*, or *Look at the screen* on a scene with answers). Answers, votes and games stay on the phones. For rounds (the graphic stays off the phones), cutscenes, quiz, poll, order, number, writing, upload, drawing, vote and challenge scenes. |
| `explain` | Show an intro before the round starts, until the host continues (players tap *Got it!*): the text, `true` on a minigame for its standard "how to play" (which the game's look can change, see "Look & feel"), or an object `{ "text": "…", "points": false, "screenOnly": true, "picture": { "id": "…", "kind": "image" } }`. A round that earns points shows its points at stake in the intro (worked out from its scoring: "Up to 15 points", "2 points per vote"); `"points": false` leaves them out. `"screenOnly": true`: only the shared screen shows the intro and phones wait without tapping. `"wait": true`: the round starts by itself once everyone has tapped *Got it!* (the host can still start it sooner). `picture`: a picture from the media library. For quiz, poll, order, writing, upload, drawing, challenge, vote and minigame scenes. |
| `showPoints` | `true`: an intro that shows only the points at stake (no text needed); `false`: an `explain` without the points. |
| `countdownSeconds` | Pre-start countdown for a round with answers or a minigame (0–15 seconds), after any explanation. On a round with answers it overrides the game's `getReady`. |
| `resultCards` | On a vote, upload or drawing round, use `"manual"` for host-stepped results or a number (1–60) for seconds per card. Omit to show results together. |
| `parts` | Instead of one scene, several parts that play one after another, each written like a scene (for example a question followed by a scoreboard). |

Scene types:

| `type` | Fields | Notes |
| --- | --- | --- |
| `cutscene` | `title`, `text` | Shown on every screen. The host continues. |
| `round` | `name`, `title`, `text`, `style`, `number`, `final`, `seconds`, `auto` | Starts a new round and is its intro on every screen. The round lasts until the next Round scene or the end of the game. |
| `quiz` | `question`, `answers` (list of words), `correct` (one of the answers), `points`, `layout` (`"tiles"` or `"list"`) | Without `correct` it is an opinion question with no points. |
| `poll` | `question`, `answers` | Like a quiz without a correct answer. |
| `order` | `question`, `items` (in the correct order), `points` | Players see the items shuffled; points only for the exact order. |
| `number` | `question`, `answer` (the right number), `min`, `max`, optional `step`, `unit`, `points` | Guess the number: players slide to a guess; the closest guess gets all the points, the others fewer the further off they are (nothing from a quarter of the range away). |
| `writing` | `question`, `maxLength`, optional `maxPoints` and `places` | Jokes, captions, excuses. Can be voted on, or the host gives points (`maxPoints`). |
| `upload` | `question`, `accept` (any of `"pictures"`, `"gifs"`, `"videos"`), optional `maxPoints` and `places` | Can be voted on, or the host gives points (`maxPoints`). |
| `who-wrote-this` | `from` (`id` of earlier writing, upload or drawing scenes without points), optional `beforeGame`, `seconds`, `points`, `foolPoints` | Who wrote this?: a card at a time, everyone guesses whose answer it is; with `beforeGame` also answers the host uploads in the room. |
| `quiz-board` | `title`, `board` (text: a category on its own line, then `100 question = answer`, and `\| wrong \| wrong` behind it to choose from) or `categories`, optional `wrongPoints`, `answerSeconds`, `answering` (`"everybody"`), `lastQuestion`, `surprise` (power-ups the app hides) | Jeopardy (a board with categories and points): pick a square, the first to buzz answers out loud (or everybody answers on their phone) and the host decides. Up to 8 categories and 8 rows. |
| `most-likely-to` | `statements` (a list) and/or `from` (`id` of earlier writing scenes without points), optional `shuffle`, `seconds`, `points` | Most likely to…: a statement at a time, everyone votes for a player; voting with the room scores. |
| `quiz-about-players` | `from` (`id` of earlier writing scenes without points), optional `beforeGame`, `choices`, `seconds`, `points`, `knownPoints` | Quiz about a player: a card at a time asks a question about one player; the others pick that player's own answer among other people's answers. |
| `answers` | `title`, `from` (`id` of one or more earlier writing, upload, drawing or quiz scenes), optional `layout` and `names` | Show answers: the answers again, one at a time or all at once, with or without names. |
| `vote` | `question`, `votesOn` (`id` of a writing or upload scene), `pointsPerVote` | Players vote anonymously, never for their own answer. |
| `challenge` | `question`, `maxPoints` | Something the group does in the room; the host gives points. |
| `party-choice` | `question`, `options` (each `{ "label": "Music", "to": "music-round" }`), `decidedBy` (`"players"`, `"captains"`, `"host"`, `"random"`: nobody votes and a route is picked at random when the host continues), `onTie` (`"random"` or `"host"`), `showCounts` (`"reveal"`, `"live"`, `"never"`) | The party picks a route. Routes may come back together at a later scene. |
| `minigame-draw` with `draw` | `question`, `draw` (2–8 games, each a name or `{ "game": "cut-the-line", "seconds": 20, "settings": { … } }`), optional `next` | The **Minigame draw** option in the editor. The scene opens on the games' cards; the host draws one (or picks it, or the timer draws after 20 s) and it is played in this scene, then it follows one shared route. Each game has its own settings and time. `"type": "minigame"` with `draw` also works. |
| `minigame-draw` with `games` | `question`, `games` (each `{ "label": "Tap race", "to": "tap-scene" }`), optional `seconds` | The **Minigame draw with routes** option. The host or timer draws on screen. Each result leads to its own scene, which can set its own next step. |
| `scoreboard` | `title`, `show` (`"players"`, `"teams"`, `"both"`) | Shows the standings. |
| `points-this-round` | `title` | After a round: every player with the points that round gave them, most first (the totals stay on the scoreboard). Same as a `scoreboard` with `"thisRound": true`. |
| `drawing` | `question`, optional `blind` (`true`: players cannot see what they draw), optional `maxPoints` and `places` | Players draw on their phone. Can be voted on, or the host gives points (`maxPoints`). |
| `minigame` | `question` (title on the screens), `game` (`reaction`, `tap-race`, `clap-beat`, `speed-run`, `stop-clock`, `cut-the-line`, `match-the-angle`, `count-the-dots`, `heads-or-tails`, `red-or-black-roulette`, `lucky-doors`, `perfect-circle`, `where-in-the-world`, or `relay-drawing` and `draw-together`, which need team play), optional `settings`, `points` (list: 1st, 2nd, 3rd place…), `teamResult` (`average`, `best`, `total`), `tiebreak` (`faster`, `shared`; precision minigames only), `scoring` (points by closeness: `within`, `scale` or `halve`, with `distance` and `points`) | Played on the phones. Default points 10, 6, 3. Settings: reaction `{ "minWaitMs": 2000, "maxWaitMs": 6000 }`, tap race `{ "seconds": 10 }`, stop the clock `{ "targetMs": 10000, "visibleMs": 3000 }`, lucky doors `{ "doorsMilli": ["0", "5000", "10000"] }` (points × 1000), roulette `{ "betFloor": 100 }` (no `points`: players bet their own). Works solo or with `play` for teams, including one against the rest. An unknown `game` stays a scene to choose in the editor. |
| `duel` | `question` (what the two do), optional `pick` (`random`, default, or `host`), `game` (leave out for any contest the host judges, or `rps`, `tictactoe`, `chess`, `creature-duel`, `eight-ball` or `country-duel` played on the two phones), `settings` (rock paper scissors: `{ "firstTo": 2 }`; country duel: `{ "map": "europe", "firstTo": 3, "seconds": 20 }`), `points` (for the winner, default 10) or `places`, `betPoints` (for each right bet, default 1), `seconds` (betting time, default 30), `ready` (`true`: how the game works, shown before the betting; only with `game`) | Two players face off while everyone else bets on the winner. The host names the winner, or the game does. |

**Points by place** (`places`), on a `quiz`, `order`, `vote`, `challenge`, `minigame` or `duel`: either a list, `"places": [10, 6, 3]` (points for 1st, 2nd, 3rd), or a total the server splits, `"places": { "total": 30, "places": 3, "curve": "even" }` (`curve`: `even` 3-2-1, `steep` halves each place, `equal`). Quiz and order: the fastest correct answers, on top of `points`. Vote: the most-voted answers, on top of `pointsPerVote`. Challenge: the host gives each player a place. Minigame: instead of `points`. Duel: 1st is the winner, 2nd the runner-up. Equal results share a place.

Rules the game must follow (the editor explains any break):

- a scene that is voted on must come before its vote on every route, and every route through it must reach that vote;
- the game may never go round in a circle;
- every scene must be reachable (except an `end-teams` scene that leads nowhere: left unconnected, the teams last to the end);
- only a party choice or a minigame draw leads to more than one scene, and each of its options leads to a different scene.

### Teams

Leave teams out for everyone-for-themselves; most games are. For a team game, add a **Pick teams** scene where the teams are made. With `"follow": true` every round after it plays in those teams (only the captains answering when `captains` is on) until an **End teams** scene; a round with `"alone": true` is still played alone. In captain teams, a round with `"teamAnswers": "everyone"` lets every player answer: each right answer gives that player its points and the team the sum (the scene's **Teams** tab):

```json
{ "id": "teams", "type": "pick-teams", "title": "Pick your teams", "teams": 2, "how": "skill", "captains": true, "follow": true, "next": "q1" },
{ "id": "q1", "type": "quiz", "question": "…", "next": "q2" },
{ "id": "q2", "type": "quiz", "question": "…", "alone": true, "next": "solo" },
{ "id": "solo", "type": "end-teams", "title": "Back to playing alone", "next": "q3" },
{ "id": "q3", "type": "quiz", "question": "…" }
```

Without `follow`, mark each round that is played in the teams with `"inTeams": true` (and `"captain": true` if only the captain answers).

- `teams`: how many equal teams (2–12, default 2). For exact sizes use `"form": { "split": { "kind": "sizes", "sizes": [1, "rest"] }, "formation": "random" }`.
- `how`: `"random"`, `"skill"`, `"host"` or `"players"` (default). In the room the host always sees the teams first, can move players, add or remove teams, and starts when they are right.
- `captains`: `true` gives each team a captain, assigned by the host (or one at random); `"elected"` lets each team vote for its captain on their phones (a tie is drawn; the host can still pick one, or switch between assigned and elected while teams are made).
- `scores` (on a Pick teams scene: what the teams start with): `"fresh"` (default: start from zero), `"keep"` (teams made again: each team keeps its score under its name), `"members"` (the members' own scores are added up in the team's score, so points earned alone before the teams were made count for the team; players keep their own scores), `"redistribute"` (each old team's score is divided equally over its members, and each new team starts with its members' shares) or `"manual"` (the host types what each team starts with). The host sees the start of each team before confirming.
- `follow`: `true` makes the rounds after this scene play in its teams without marking each one (only the captains answer when `captains` is on), until an `end-teams` scene (`title` and `text` optional; standard “Back to playing alone”). An `end-teams` scene that leads nowhere may stay unconnected: the teams then last to the end.
- On a round, `"inTeams": true` plays it in the teams of the last Pick teams scene; `"captain": true` lets only the captain answer; `"alone": true` plays it alone, also after a Pick teams scene with `follow`. Without any of these a round is everyone for themselves, unless a Pick teams scene with `follow` came before it. Duels, party choices, cutscenes and scoreboards are never played in teams.
- One round with its own teams (like one against the rest): `"play": { "kind": "teams", "lineup": { "kind": "round", "form": { "split": { "kind": "sizes", "sizes": [1, "rest"] }, "formation": "random" } }, "answers": "everyone", "points": "members" }`. A split by sizes is always made; a split into a number of teams (`"split": { "kind": "count", "teams": 2 }`) only when no teams were picked yet: after a Pick teams scene (and no `end-teams` since) it plays in the picked teams.
- Older games with game-wide `teams` and `play` still import; the editor turns them into a Pick teams scene at the start.

### Pictures, videos and songs

A quiz, writing, upload, drawing or challenge round and a cutscene can show one picture, video or song with its text. Open **Game menu → Media library** to browse and manage files, then attach a file through the scene’s *Picture, video or song* control. The library can import an MP3 from a YouTube video when you have permission to download and use the audio, or save a trimmed MP3 copy of a library song. The game text stores library references. An exported game keeps them as `"media": { "id": "…", "kind": "image" | "video" | "audio" }` and imports them again on the same server. Pictures show on the shared screen and the phones (a *zoom-out* picture, `"zoomOut": true` in its media reference, starts zoomed in on the shared screen and zooms out over the scene's time; phones get it at the reveal); videos and songs play on the shared screen (on the host's screen when none is connected), and the phones say to watch or listen.

### Music

A game can have a background playlist of songs from the media library (Game menu → Music & sounds): it plays on the shared screen from the lobby on, song after song and round again. Each scene's *Music* says what happens there: the music plays on (the default), the scene plays a song of its own on repeat, the music plays quieter, or there is silence. While a scene shows its own video or song, the music plays quieter by itself. The host can switch music off and set the volume in the room's settings. In text: `"music": "quiet"` or `"music": "stop"` on a scene; an exported game keeps the playlist (`"music": { "tracks": [{ "id": "…", "kind": "audio" }] }`) and a scene's own song (`"music": { "mode": "play", "track": { "id": "…", "kind": "audio" } }`).

### Look & feel

In the editor, **Look & feel → The whole game → Game style JSON** exports the game and scene presentation layers. Use **Copy JSON** to transfer the same style through the clipboard. In the destination game choose **Paste JSON**, or open the exported file, then choose **Apply style**. Scene overrides match by scene key and part index. Shared fonts and media must already be available in the destination library.

A game text without a `look` keeps the look *Party*, so an older game never changes; put `"look": { "theme": { "preset": "paper-night" } }` in it for the look new games start with. Everything in it is optional, and a scene's `look` changes only that scene:

```json
"look": {
  "theme": { "preset": "neon", "colors": { "accent": "#ff2bd6" }, "font": "condensed", "radius": 8, "background": "grid", "tiles": "outline" },
  "texts": { "answer.saved": "Locked in!", "timer.left": "{time} to go", "lobby.playerTitle": "Welcome, quizzer!" },
  "animations": { "sceneEnter": { "preset": "drop" }, "minigameEnter": { "preset": "fade" }, "answerSaved": { "preset": "pop" } }
}
```

- `theme.preset`: `paper-night` (Paper, dark: the standard look of a new game: warm black, cream letters, an orange button, answer shapes), `paper` (the same in light: cream paper, dark letters), `studio` (near-black, violet buttons, answer shapes), `party`, `neon`, `pub`, `clean`, `retro`, `kids`, `elegant`, `space`, `mars`, `saturn`, `neptune`, `ocean`, `christmas`, `birthday` or `mbou` (MBO Utrecht's colours); then any of `colors` (`background`, `background2`, `surface`, `text`, `muted`, `accent`, `accentText`, `success`, `danger`, `answerText` as `#rrggbb`, or `#rrggbbaa` for a see-through colour, and `answers` as a list of 2–8 colours), `font` and `headingFont` (`system`, `rounded`, `serif`, `slab`, `mono`, `condensed`, `playful`, `elegant`), `radius` (0–40), `textScale` (0.8–1.6), `background` (`gradient`, `solid`, `dots`, `stripes`, `glow`, `grid`), `tiles` (`filled`, `outline`, `glass`, `flat`), `gradients` (true: a gradient effect on answer tiles and main buttons; off unless set), `markers` (`letters`, `numbers`, `shapes`, `custom` with `customMarks`: up to 8 short marks such as emoji, or `none`), `markerShape` (`circle`, `square`, `rounded`, `plain`), `markerPlace` (`start`, `end`, `top`), `routeMarkers` (`arrows` or `answers`), `sliderStyle` (`blade`, `notch`, `ring`, or `dial` for the Cut the Line slider), `timerStyle` (`digits`, `clock`, `bar`, `ring` or `segments`; every built-in style uses `ring` unless set), `timerTurn` (`clockwise` or `counterclockwise`), `timerShowNumbers` (true or false for graphical timers), `timerColors` (the clock's own colours as `#rrggbb`: `face` for its rim and hub, `time` for the time left, `ending` for the last seconds and time up; left out: the style's accent colour for the time left, a neutral gray face and muted amber for the last seconds), `mapColors` (the maps of Where in the world? and the other map rounds: `sea`, `land`, `line` for the borders and `glow` as `#rrggbb`, each optional; left out, the map works its colours out from the style: the sea from the background, the land from the surface and accent, the borders from the text and the glow from the accent), `mapGlow` (true or false: the glow around the globe in the accent colour; on unless set to false), `mapStars` (true or false: stars behind the globe, only on dark styles; on for styles with a glowing background) and `uppercaseHeadings`. The players' pins and the gold answer keep their colour in every style. `textTypes` gives each kind of text its own look: `heading` (titles, headings, big numbers), `body` (questions, answers, explanations) and `small` (also the room's chips, labels and timers), each with optional `font` (as above), `scale` (50–300, percent of the standard size), `color` (`#rrggbb`) and `bold` (true or false); a text that sets its own font, size or colour keeps it. Example: `"textTypes": { "heading": { "font": "slab", "color": "#ffcc55" }, "small": { "scale": 90 } }`.
- Upload a font or import a single family from Google Fonts in **Look & feel → Colours & style → Text**. If the editor reports that a font is already in the shared library, choose the existing entry. For an existing font, `font` and `headingFont` also accept an object such as `{ "id": "<existing font UUID>", "name": "Space Grotesk" }`. To set fonts across the game, put them in the whole-game look. A scene can override either choice.
- `texts`: the names of the texts are listed in the editor's Look & feel tab and in `packages/contracts/src/presentation.ts`; words in curly brackets such as `{time}` are filled in during the game.
- A minigame's "how to play" is a text too, for example `"minigame.how.bus": "Guess together; wrong costs sips."`; the screen before a round uses `explain.title`, `explain.ok`, `explain.waiting`, `explain.ready`, `explain.start`, `explain.atStake`, `explain.points`, `explain.upTo`, `explain.perVote`, `explain.mostVotes` and `explain.lookUp`.
- `animations`: for the moments `sceneEnter`, `answersEnter`, `answerSaved`, `timerEnding`, `reveal`, `scoreboard`, `cutscene`, `lobbyJoin`, `mediaEnter`, `teamsEnter`, `explanationEnter`, `voteEnter`, `routeEnter`, `duelEnter`, `minigameEnter` and `finaleEnter`, a ready-made `preset` (`none`, `fade`, `rise`, `drop`, `zoom`, `pop`, `slideLeft`, `slideRight`, `flip`, `spin`, `blur`, `bounce`, `wobble`, `shake`, `pulse`, `cascade`), or your own `custom` animation built in the editor.
- `nextScene`: the animation between two scenes on the shared screen, for example `{ "use": "surprise", "speed": "normal" }`. `use` is `surprise` or one of `walk`, `page`, `film`, `soft`, `closeup`, `lift`, `dive`, `slam`, `stripes`, `shapes`, `paint`, `bus`; `from` (a list) leaves the others out of the surprise; `fits: false` takes any of them, also when it does not fit what comes next; `speed` is `slow`, `normal` or `fast`; `newRound` (whole game) is the one before a new round without its own graphic. A scene's own `look` can hold one for the way to that scene. Left out: scenes come on with `sceneEnter`, as before.

Unknown names, wrong colours and anything that looks like code are listed as problems, never used.

## Full example

A complete game you can copy, change or import as it is: a welcome, a quiz question, a writing round with a vote, then the party picks a music or a drawing round before the scores.

```json
{
  "title": "Friday quiz night",
  "look": { "theme": { "preset": "party" } },
  "awards": ["winner", "mostCorrect", "fewest"],
  "awardSeconds": 8,
  "scenes": [
    { "id": "hello", "type": "cutscene",
      "title": "Welcome to quiz night!",
      "text": "Grab your phone and join." },
    { "id": "q1", "type": "quiz", "seconds": 20,
      "question": "Which planet is the hottest?",
      "answers": ["Mercury", "Venus", "Mars"],
      "correct": "Venus", "points": 10 },
    { "id": "joke", "type": "writing", "seconds": 60,
      "question": "Finish it: My boss walks in and…" },
    { "id": "best", "type": "vote", "votesOn": "joke",
      "question": "Funniest ending?", "pointsPerVote": 5 },
    { "id": "path", "type": "party-choice",
      "question": "What next?", "seconds": 20,
      "options": [
        { "label": "Music", "to": "tune" },
        { "label": "Drawing", "to": "doodle" }
      ] },
    { "id": "tune", "type": "quiz", "next": "scores",
      "question": "Who sang Dancing Queen?",
      "answers": ["ABBA", "Queen"], "correct": "ABBA" },
    { "id": "doodle", "type": "drawing", "next": "scores",
      "question": "Draw your boss as an animal" },
    { "id": "scores", "type": "scoreboard", "show": "players" }
  ]
}
```

<!-- ai-instructions:start -->
## Instructions for the AI

You are writing a party game for a web app where people play on their phones while a shared screen shows the game and a host runs it.

**First, ask before you write.** Unless the user already told you, ask these questions in ONE short, numbered message, then wait for their answers before writing anything:

1. Who is playing: how many people, roughly what age, and what is the occasion (a birthday, Christmas, a work outing, a pub quiz…)?
2. How long should it last (for example 15, 30 or 60 minutes)?
3. Everyone for themselves, or in teams?
4. Which kinds of rounds do they like: quiz questions, writing jokes or captions, drawing, photos, challenges in the room, minigames on the phones, duels, the party choosing a route, a wheel of fortune, awards at the end?
5. Language, topics, names or inside jokes to use, and anything to avoid?
6. A style: a ready-made one (for example party, Christmas or birthday) or their own colours (hex codes welcome)?

If the user says "just make it" or has already answered, do not ask; choose sensible defaults. Ask at most one follow-up question, only if something important is unclear.

**Then reply with ONLY one JSON object (no explanation).** Most games need only *Basics*, *Scene types*, *Points* and a few minigames. Everything else is optional: leave a field out to get the standard, and use the parts marked *only when asked* only when the user asks for them.

### Basics

- Top level: `"title"` and `"scenes"` (in play order, up to 100). Optional `"start"`: the id of the first scene.
- Every scene: `"id"` (short, lowercase, dashes, unique), `"type"`, its texts, optional `"seconds"` (timer) and `"next"` (a scene id, or `"end"`; default: the next scene in the list).
- No loops. Every scene must be reachable. Only a party choice or a minigame draw leads to more than one scene.
- A `"vote"` comes after the scene it votes on, on every route, and every route through that scene must reach the vote.
- Good timers: quiz 15–30 seconds, writing 45–90, votes 30–45. Keep texts short: a question under 120 characters, an answer under 75.
- Open with a welcome cutscene. Group a longer game into rounds with `"round"` scenes.
- `\n` is a line break and `\n\n` an empty line. No HTML or markdown in texts.
- Never invent an id for a picture, song, video, font or library folder: use only those the user gave you. When a question needs one ("Which city is this?", "Name this song"), leave it out, say in the `"question"` what it shows, and when the user is back tell them which scenes need one added in the editor.

### Scene types

- `"cutscene"`: `"title"`, `"text"`. Introductions, rules, jokes. Optional `"graphic"` (see `"round"`) draws it in a round graphic without starting a round.
- `"round"`: starts a round and shows its intro; the round lasts until the next one. Optional `"name"` (such as `"Music"`), `"title"` (default `"Round"`), `"text"` (default `"Get ready!"`), `"final": true` (*The final round* instead of a number), `"number": false`, `"chip": false` (no round chip on the shared screen), `"seconds"` (default 5) and `"auto": false` (wait for the host).
  - `"graphic"`: `"beams"` (default), `"spotlight"`, `"slam"`, `"neon"`, `"film"`, `"warp"` (star trails), `"vinyl"`, `"arcade"`, `"jungle"` (Tarzan), `"swamp"` (Shrek), `"orbit"`, `"premiere"`, `"panels"` (comic), `"horizon"`, `"romania"` (a wallet chase), `"elf"`, `"snowglobe"`, `"christmas"`, `"newyear"` or `"birthday"`.
  - *Only when asked:* `"style": "own"` shows it as an ordinary cutscene (use `{round}` and `{roundName}` in its texts; `"backdrop": true` keeps the graphic behind it). `"parts"` places `"title"`, `"number"`, `"name"` or `"text"` by hand: `{ "x": 30, "y": 35, "width": 20, "rotation": 0, "scale": 1 }` (`"scale"` 0.2–5).
  - Older games put `"newRound": "Music"` on a scene instead. It still imports; write `"round"` scenes.
- `"quiz"`: `"question"`, `"answers"` (2–12), `"correct"` (exactly one of the answers), `"points"` (default 10), optional `"layout"`: `"tiles"` or `"list"` (default: tiles up to six answers).
- `"poll"`: `"question"`, `"answers"`. No points.
- `"order"`: `"question"`, `"items"` (2–8, in the CORRECT order), `"points"`.
- `"number"` (guess the number): `"question"`, `"answer"`, `"min"` and `"max"` (default 0 and twice the answer), optional `"step"` (default 1), `"unit"` (such as `"m"`), `"points"` (closest guess, default 10; others get fewer, nothing from a quarter of the range away). Without `"answer"` it is an estimate with no points.
- `"writing"`: `"question"`, optional `"maxLength"` (default 240). Jokes, captions, excuses.
- `"upload"`: `"question"`, `"accept"`: any of `"pictures"`, `"gifs"`, `"videos"`.
- `"drawing"`: `"question"`, optional `"blind": true` (players cannot see what they draw).
- `"vote"`: `"question"`, `"votesOn"` (id of an earlier writing, upload or drawing scene), `"pointsPerVote"`. Optional `"voteMode"`: `"single"` (default), `"multi"` or `"ranked"` (first choice gets the limit in points, then one less each), with `"voteLimit"` (2–8).
- `"answers"` (show answers again): `"title"`, `"from"` (id of an earlier writing, upload, drawing or quiz scene, or a list of up to 8), optional `"layout"`: `"one"` (card by card, default) or `"all"`, and `"names"`: `"host"` (hidden until the host shows each, default), `"shown"` or `"hidden"` (use this before a vote on the same answers).
- `"who-wrote-this"`: `"from"` (id or list of up to 8 earlier writing, upload or drawing scenes without points that no vote uses), optional `"title"`, `"seconds"` per card (20), `"points"` for a right guess (5), `"foolPoints"` for the writer per wrong guess (2). `"beforeGame": true` adds answers people gave before the game, which the host uploads; `"from"` may then be left out.
- `"quiz-about-players"`: turns what players wrote about themselves ("Your favourite food?") into questions about them. `"from"` (earlier writing scenes without points, not used by a vote or `"who-wrote-this"`), optional `"title"`, `"beforeGame"` (as above), `"choices"` (2–6, default 4), `"seconds"` (20), `"points"` (5), `"knownPoints"` for the player per right pick (2).
- `"quiz-board"`: a board of categories and points; players pick a square, the first to buzz says the answer out loud and the host decides. `"title"`, and `"board"` as one text with line breaks: a category on its own line, then `100 question = answer` for each square, such as `"Food\n100 Which fruit is in guacamole? = Avocado\n200 What is sushi rolled in? = Nori\nAnimals\n100 What is a baby kangaroo called? = Joey"`. Up to 8 categories (names of at most 40 letters, short is best) and 8 rows; use the same amounts in every category, harder questions for more points, short answers. Or `"categories"`: a list of `{ "name": "Food", "questions": [{ "points": 100, "question": "…", "answer": "…" }] }`. Optional: `"wrongPoints"` (what a wrong answer costs: a number, or a list from the top row; left out the same as right, 0 costs nothing); `"answerSeconds"` (5, or 20 when everybody answers; 0 for no clock); `"answering": "everybody"`: everybody answers on their phone instead of the first to buzz. Then give three wrong answers behind the right one, as `100 Which fruit is in guacamole? = Avocado | Mango | Kiwi | Lime` (or `"wrong": ["Mango", "Kiwi", "Lime"]` in `"questions"`), and players choose; without them they type. `"lastQuestion": { "category": "Space", "question": "…", "answer": "…" }`: after the board everybody bets points on it and writes the answer; make it a good, not too hard question. In `"questions"` and `"lastQuestion"` a question can show a library file (`"media"`, without `"zoomOut"`) or a YouTube clip (`"youtube"`), with or without words. **Power-ups** lie hidden under squares until they open. Easiest is `"surprise": 4`: the app hides that many, in new places every game (or `"surprise": { "count": 4, "kinds": ["double", "steal", "bomb"] }`); 3 to 5 on a board of 25 is right. Or choose the squares yourself with `"power"` in `"questions"`: `"double"` (right and wrong count twice), `"allin"` (only the picker answers and bets), `"steal"` (right: take the points from somebody), `"swap"` (right: swap scores with somebody), `"bomb"` (wrong costs three times as much), `"freeze"` (right: somebody skips the next question), `"shield"` (right: your next mistake is free), `"robin"` (the points come from number one), `"lucky"` (no question, just the points; `"question"` may be left out) or your own, `{ "kind": "own", "name": "Sing it!", "text": "Sing the answer" }` (what to do; changes no points). When everybody answers only `"double"`, `"bomb"`, `"lucky"` and `"own"` work. It can be played in teams.
- `"most-likely-to"`: everyone votes for a player. `"statements"` (up to 50, such as "forget their keys") and/or `"from"` (writing scenes without points where players write statements), optional `"title"`, `"shuffle": true`, `"seconds"` (20), `"points"` for voting with the majority (3).
- `"challenge"`: `"question"` (something people do in the room), `"maxPoints"`. The host judges. With `"seconds"`, `"clockStart": "host"` lets the host start the clock.
- `"duel"`: two players face off, the others bet on the winner. `"question"`, optional `"pick"`: `"random"` (default) or `"host"`, `"points"` (winner, default 10), `"betPoints"` (each right bet, default 1), `"seconds"` (betting time, default 30), and `"game"` to play it on the phones (see *Duel games*; without it the host names the winner).
- `"party-choice"`: `"question"`, `"options"`: 2–8 of `{ "label": "Music", "to": "scene-id" }`, each to a DIFFERENT scene. Give the last scene of each route a `"next"` where the routes come back together. Optional `"decidedBy"`: `"players"`, `"captains"`, `"host"` or `"random"`.
- `"minigame"`: `"question"` (a short title), `"game"`, `"points"` (list for 1st, 2nd, 3rd; default 10, 6, 3), `"seconds"` (20–30 suits most), optional `"settings"`. See *Minigames*.
- `"minigame-draw"`: the host draws which minigame is played. Either `"draw"`: 2–8 games, each a name or `{ "game": "cut-the-line", "seconds": 20, "settings": { … } }`, played in this scene, with one `"next"`; or `"games"`: 2–8 of `{ "label": "Tap race", "to": "scene-id" }`, each to its own minigame scene (`"seconds"` draws by itself). Put team games in `"draw"` only when the scene plays in teams.
- `"scoreboard"`: `"title"`, `"show"`: `"players"`, `"teams"` or `"both"`.
- `"points-this-round"`: `"title"`. Right after a round: what it gave each player.
- `"pick-teams"` and `"end-teams"`: see *Teams*.

Optional on scenes people play:

- `"explain"`: an intro before the round, until the host continues. A text, `true` on a minigame (its standard "how to play"), or `{ "text": "…", "screenOnly": true, "wait": true }` (`"screenOnly"`: not on the phones; `"wait"`: starts once everyone tapped *Got it*). Good for minigames and unusual rounds. It also shows the points at stake: `"showPoints": false` leaves them out, and `"showPoints": true` without `"explain"` shows only the points. Its `"picture"` is added in the editor.
- `"countdownSeconds"` (0–15): a countdown before play.
- `"phones"`: how much of the scene's text phones show: `"everything"` (default), `"title"` or `"nothing"`. Answers and games stay on the phones.
- `"resultCards"` on vote, upload and drawing: `"manual"` (one result at a time, the host moves on) or seconds per card (1–60).
- `"hostNotes"` on any scene: a script or reminder only the host sees (up to 4,000 characters).

### Points

- `"places"` on quiz, order, number, vote, challenge, minigame and duel: `[10, 6, 3]` for 1st, 2nd, 3rd (fastest correct, closest, most votes, the host's places, winner and runner-up), or a total to split: `{ "total": 30, "places": 3, "curve": "even" }` (`"even"`, `"steep"` or `"equal"`).
- Points on `"writing"`, `"upload"` and `"drawing"`: add `"maxPoints": 10` (optionally `"places"`) and the host gives them. Such a round cannot also be voted on; to let players decide, leave it out and add a `"vote"` scene.
- Judging categories on challenge, writing, upload and drawing: `"criteria": { "Presentation": 5, "Taste": 10 }`. The host gives each to its winner. They replace `"places"` and `"maxPoints"`, and rule out a vote.

### Teams

Leave teams out for everyone-for-themselves. For a team game, put `{ "type": "pick-teams", "title": "Pick your teams", "teams": 2, "how": "random", "follow": true }` where the teams are made.

- `"how"`: `"random"`, `"skill"` (balanced on scores so far), `"host"` or `"players"`.
- `"follow": true`: every round after it is played in those teams, except rounds with `"alone": true`, until `{ "type": "end-teams", "title": "Back to playing alone" }`. Without it, mark each team round `"inTeams": true`.
- `"captains"`: `true`, or `"elected"` (teams vote for theirs). Then only captains answer (without `"follow"`: on rounds with `"captain": true`); `"teamAnswers": "everyone"` on a round lets everyone answer.
- `"names": ["Sharks", "Jets"]`; or `"naming": "teams"` and `"colors": "teams"` let each team choose its own name and colour.
- `"scores"` on a Pick teams scene: `"fresh"` (from zero, default), `"members"` (members' own scores added up, also those earned alone before the teams were made) or `"manual"` (the host types them); on a later one also `"keep"` or `"redistribute"` (old team scores divided over their members).
- Duels, party choices, cutscenes and scoreboards are never played in teams. Always individual: `"who-wrote-this"`, `"most-likely-to"`, `"quiz-about-players"`, `"draw-the-graph"`, `"heads-or-tails"`, `"red-or-black-roulette"` and `"undercover"`.
- *Only when asked,* own words on the shared screen: `"teamScreen": { "make": { "kick": "Round 1", "title": "Find your team" }, "setup": { "title": "Choose a name" }, "final": { "kick": "Ready?" }, "steps": ["Teams", "Names", "Go"], "hideSteps": true }`.

### Minigames

On every minigame, next to `"game"` (not inside `"settings"`):

- `"ready": false` skips the Ready moment with its how-to-play.
- `"difficulty"`: `"easy"`, `"normal"` or `"hard"` for `"hangman"`, `"count-the-dots"`, `"stop-clock"`, `"clap-beat"` and `"where-in-the-world"`; `"speed-run"` and `"brick-rally"` have no easy. It overrules the same settings written by hand.
- `"teamResult"` in teams: `"average"` (default), `"best"` or `"total"` (only where higher is better, such as tap race).
- `"tiebreak"` for `"cut-the-line"`, `"match-the-angle"`, `"count-the-dots"` and `"draw-the-graph"`: `"faster"` (default) or `"shared"`.
- `"scoring"`: points by closeness instead of by place, for those four, `"stop-clock"` and `"where-in-the-world"`. `{ "kind": "within", "distance": 5, "points": 10 }` (everyone that close), `"scale"` (shrinks evenly to none at `"distance"`) or `"halve"` (halves every `"distance"`). The distance is a whole number: percent for cut the line and draw the graph (up to 100), degrees (180), dots (500), milliseconds (60000) or km (20016).
- `"decide"` in teams, for `"bus"`, `"lucky-doors"`, `"majority"` and `"hangman"`: `"anyone"`, `"vote"` (with `"voteSeconds"`, default 20) or `"captain"`.

The games. Settings go in `"settings"`, unless marked *on the scene*:

- `"reaction"`: tap at GO. `"minWaitMs"` (1000–10000) and `"maxWaitMs"` (1000–15000).
- `"tap-race"`: tap fast. `"seconds"` 3–60 is the play time; the scene's own `"seconds"` must be longer.
- `"perfect-circle"`: draw the roundest circle. `"seconds"` 3–30, as for tap race.
- `"clap-beat"`: clap or tap on the beat; scene `"seconds"` at least 9. `"pace"`: `"easy"` or `"hard"`.
- `"stop-clock"`: stop a vanishing clock at a target. `"targetMs"` (2000–60000) and `"visibleMs"` (from 0, below the target).
- `"speed-run"`: an obstacle course. `"maze": true` (a new maze each round) or `"course"`: five rows of seven tiles, `S` top left, `F` bottom right, `#` wall, `.` open, with a way through. `"scrambled": true` mixes up the arrows.
- `"cut-the-line"`: hit a percentage. `"target"`: `{ "mode": "exact", "value": 37 }` or `{ "mode": "range", "min": 25, "max": 75 }`; default random.
- `"match-the-angle"`: aim at an angle. No settings.
- `"count-the-dots"`: `"viewSeconds"` (1–30, always include it when you give settings), `"count"`: `{ "mode": "exact", "value": 100 }` or `{ "mode": "range", "min": 1, "max": 500 }` (default 20–120), `"allowOverlap": true`. The scene's `"seconds"` is the guessing time afterwards.
- `"draw-the-graph"`: players draw the missing half of a chart; put the question in `"question"`. `"graph"`: `{ "visible": [10, 20, 35], "hidden": [55, 65, 62], "startLabel": "2000", "splitLabel": "2010", "endLabel": "2020", "yLabel": "Index" }`: 2–50 readings each, scaled to 0–100. Also in `"graph"`: `"scale": { "min": 0, "max": 5000 }` (the real axis values), `"splitAt"` (0.15–0.85), `"source"`, `"sourceUrl"` (HTTPS) and `"sourceNote"`. Use real data you are sure of, or leave settings out for a built-in chart. Top-level `"graphLibrary"` keeps up to 50 spare charts: `{ "key": "graph-<uuid>", "question": "…", "graph": { … } }`.
- `"revealEasing"` for `"count-the-dots"` and `"draw-the-graph"`: `"ease-in"` (default), `"ease-out"`, `"ease-in-out"`, `"linear"` or `"instant"`.
- `"heads-or-tails"`: one coin for everyone. `"points": [10]` pays each right guess; *on the scene* `"flip": "host"` lets the host flip.
- `"red-or-black-roulette"`: players bet their own points, so give no `"points"`. `"betFloor"` (default 100): how much a player with fewer points may still bet; 0 allows only points they have.
- `"lucky-doors"`: hidden points behind doors, in thousandths: `"doorsMilli": ["0", "5000", "10000"]`; `"order": "fixed"` keeps that order.
- `"majority"`: left or right in secret; the majority gets the 1st-place points.
- `"brick-rally"`: brick breaker, fastest clear wins; scene `"seconds"` up to 120 (default 90). `"preset"`: `"steps"`, `"circuit"`, `"cascade"` or `"oudje"`; or `"map"`: exactly 24 strings of 32 cells: `.` empty, `#` brick, `+` two hits, `3`–`9` that many hits, `S` split ball, `W` wide paddle. `"lives"` 1–9 (default unlimited).
- `"hangman"` (galgje): *on the scene* `"lives"` (3–12, default 7) and `"words"` (your own, one drawn per round; make them fit the theme and language), or the built-in list in `"wordLanguage"`: `"en"`, `"nl"`, `"de"` or `"ro"`, with `"hardWords": true` in the settings.
- `"undercover"` (Mr. White, from 3 players): civilians share a word, undercovers get a similar one. *On the scene* `"pairs"` (civilians' word first: `[["coffee", "tea"]]`) or `"wordLanguage"`, `"undercovers"` (1–3), `"mrWhite"` (default `true`, from 5 players), `"turnSeconds"` (10–120), `"voteSeconds"` (15–180). Give it time: `"seconds": 900`.
- `"bus"` (drive the bus, a drinking game; also with `"alone": true`): scene `"seconds"` 120–180. *On the scene* `"sips": [1, 2, 3, 4]` per round, `"rainbow": false` (no rainbow call), `"oneBus": true` (the same cards for all teams).
- `"relay-drawing"` (teams only): teams take turns on one drawing, then vote. `"secondsPerTurn"`, `"voteSeconds"`; `"animation": true` for animation frames with a secret prompt per team, with a neutral question.
- `"draw-together"` (teams only, at least two): a team draws one idea together, everyone in their own part of the paper; the other teams guess it. Give `"ideas"`: short things that happen, easy to draw, 2–60 characters, at least three per team (`["A penguin misses the bus", "Grandma wins the lottery"]`), fitting the theme and language; they are secret, so never put one in `"question"`. Ready-made ideas fill up in `"wordLanguage"` (`"en"`, `"nl"`, `"de"`, `"ro"`) unless `"fill": false`. Everything else is optional: `"way"`: `"paper"` (default) or `"each"` (every player draws a whole scene alone); `"sees"`: `"everything"` (default), `"edge"` or `"nothing"` of the others' parts; `"moving": false` for still drawings (default: up to three pictures per part that play as a film); `"scenes"` (1–5, default 3); `"drawSeconds"` per scene (15–300, default 45); `"choices"` (2–5 ideas to choose from, default 3); `"guessSeconds"` (20–180, default 45); `"decides"`: `"host"` (default) or `"drawers"`; `"linesUp": true` gives points for lines that meet (with `"edge"` or `"nothing"`); `"points"`: `{ "gotIt": 10, "close": 5, "drawersGotIt": 5, "drawersClose": 2, "bet": 2, "linesUp": 3 }`. Give no scene `"seconds"`. One quick drawing: `{ "moving": false, "scenes": 1, "drawSeconds": 90 }`.
- `"where-in-the-world"`: see below.

`"relay-drawing"`, `"draw-together"` and `"bus"` are team games: outside a team round they get teams of two for that round.

### Map games: `"where-in-the-world"`

Everyone drops a pin on a globe. Points halve every 1,500 km from 1,000 unless `"scoring"` says otherwise (Europe-sized: 300 km, a country: 50, a city: 10). Use `"seconds"` of 30–60. In `"settings"`:

- One place: `"answer": { "kind": "spot", "at": { "lat": -45.0312, "lon": 168.6626 }, "name": "Queenstown, New Zealand" }`, always needed, also with a draw. Areas (`"city"`, `"region"`, `"country"` with a GeoJSON `"outline"`) are best left to the editor; `"inside": false` measures to the centre instead of the edge.
- More places (up to 20): `"places"`: a list of `{ "answer": { … }, "text": "a riddle" }`. Only for places the user names.
- Drawn places, usually the best choice: `"draw": { "pack": "world-cities", "level": "medium", "area": "europe", "count": 8, "live": true }` with `"clue": "name"`. Packs: `"world-cities"`, `"capitals"`, `"landmarks"`, `"islands"`, `"netherlands"`, `"mountains"`, `"countries"`, `"stadiums"`, `"areas"`. Level: `"easy"`, `"medium"`, `"hard"`, `"mixed"`. Area: `"world"`, `"europe"`, `"asia"`, `"africa"`, `"americas"`, `"oceania"` or `{ "country": "NLD" }`. `"live": true` draws new places in every room.
- `"clue"`: `"name"` (*Where is Kyoto?*), `"photo"` (the scene's picture, default), `"text"` (each place's riddle) or `"street"`.
- `"split": true`: the points are a total over all places. In a `"halve"` scoring also `"full": 25` (full points up to 25 km) and `"quick": 200` (extra for a fast pin).
- `"map"`: `"see"`: `"full"`, `"coast"` (no borders or names), `"fog"` (taps clear it; `"fogKm"` 100–2000, `"fogLifts": true`, `"tapCost": true`, `"fogLines": false` takes away the equator and the other lines to help, which are there by standard) or `"blind"` (a grid); also `"names": true` (country names on the map, standard none), `"canSwitch": false`, `"screen": "map"` (the map on the shared screen while guessing).
- `"view"`: `"globe"` or `"flat"`; `"showArea": true`; `"showCountry": true` (the phone names the country under the pin, standard not); `"reveal": { "pins": false, "lines": false, "fly": false, "speed": "slow" }` (`"slow"` or `"fast"`).
- `"players": { "max": 3, "owner": "after" }`: players add their own holiday photos in the lobby (1–5 each); `"owner"`, when to tell whose it is: `"after"`, `"now"` or `"never"`.
- `"play"` makes it another game: `"flag"`, `"shape"` (tap the country), `"neighbours"` (tap all countries next door), `"border"` (draw it), all with pack `"countries"`; `"paint"` (colour in the area) with `"areas"`; `"hot-cold"` (find a hidden city) with `"capitals"` or `"world-cities"`; `"compass"` (point an arrow, from `"start": { "at": { "lat": 52.3676, "lon": 4.9041 }, "name": "Amsterdam" }`). The tapping games take only `"map": { "see": "coast" }`, which makes them harder (it is the standard of `"neighbours"`, where `"full"` makes it easier).
- `"rules"` for those: `"near"` (flag and shape: points for a neighbouring country, 0–1000, default 700), `"turn": true` (turned shape), `"compassOnly": true` (no map), `"each"` (neighbours: points per country, 100), `"wrongMs"` (neighbours: cost of a wrong tap, 2000), `"within"` (hot-cold: km, 300), `"showKm": false`, `"brushes": false` and `"outside"` (paint: cost of going outside, 0–3, default 1). A hand-written border place can name its neighbour: `"with": "BEL"`.
- `"count"` adds a number question after the pin: `{ "ask": "people", "step": 10, "share": "half" }`. `"ask"`: `"people"`, `"metres"`, `"seats"`, `"km2"`, `"temperature"`, `"time"`, `"bikes"`, `"osm"` (with `"osm"`: `"bridges"`, `"cafes"`, `"playgrounds"`, `"traffic-signals"`, `"bike-parking"` or `"drinking-water"`) or `"own"` (each place then has `"number": { "value": 1200, "question": "…", "source": "…" }`). `"step"`: 10 or 2. `"share"`: `"half"`, `"third"` or `"tenth"`.
- Street view (`"clue": "street"` with `"street": { "who": "everyone", "walk": true }`, or `"who": "host"`) and real photos (`"surprise": { "mapillary": true, "commons": true }`) do not work with `"live"`, and the user must open *Choose places* in the editor once to find them: tell them. Never write `"secret"` or `"spares"`.

### Duel games

`"game"` on a `"duel"`; `"ready": true` first shows how it works.

- `"rps"` (`"settings": { "firstTo": 2 }`), `"tictactoe"`, `"chess"`.
- `"creature-duel"`: `"settings": { "size": 3 }` for three creatures each (default 1).
- `"country-duel"`: questions about one country. `"settings"`: `"map"` (as for Territory, default `"world"`), `"firstTo"` (1–5, default 3), `"seconds"` (10–60, default 20).
- `"eight-ball"` (pool): `"matchSeconds"` on the scene caps the match. `"pick": "teams"` takes a random player from each of two teams (needs Pick teams first). `"settings"`: `"shotSeconds"` (0, 15, 30, 45 or 60), `"felt"` (`"green"`, `"blue"`, `"teal"`, `"red"`, `"purple"`, `"gray"`), `"start": { "side": "random", "percent": 30 }` (`"left"`, `"right"` or `"random"`; 10–40) and `"ballBehavior": { "preset": "arcade" }` (or `"realistic"`, `"heavy"`, or `"custom"` with `"rollingResistance"` 0.005–0.120, `"railBounce"` 0.65–0.97 and `"stopSpeed"` 5–35).

### The whole game (top level)

- `"wheels": [{ "title": "Forfeits", "entries": ["Sing a song", "Tell a joke"], "removePicked": true, "spinSeconds": 5 }]`, optional `"colors"` (2–8 hex). A scene with `"spin": "Forfeits"` lets the host spin it there. The result stays on every screen until the host clears it; on that scene `"wheelNote"`: `"once"`, `"round"` or `"never"` shortens that, and `"wheelClear": true` on a later scene removes it.
- `"awards"` at the end, in order: `"winner"`, `"teamWinner"`, `"mostCorrect"`, `"mostWrong"`, `"fastest"`, `"slowest"`, `"mostVotes"`, `"minigameChamp"`, `"luckiest"`, `"mostReactions"`, `"fewest"` (wooden spoon), or `{ "award": "scene", "scene": "karaoke", "title": "Karaoke champion" }` (most points in one scene). Left out: the standard ones; `[]`: only the podium. `"awardSeconds"` (default 6) each, or `"awardsAuto": false` for the host to step through.
- `"endScreen"`, *only when asked*: `"title"`, `"confetti": false`, `"picture": { "id": "<library UUID>", "kind": "image" }`, `"music"` (`"quiet"`, `"stop"` or a song) and `"dip": false` (music stays loud under the fanfare).
- `"getReady": 3`: a countdown (0–10) before every round with answers. `"autoRevealSeconds"` (0–120): results appear by themselves. `"quickTime"`: what the host's extra-time button adds (5–600, default 30). `"idleCloseMinutes"`: close an empty room (0: never).
- `"phoneQuestion": true`: quiz and poll questions also on the phones, for when players may not see the screen well. `"questionCounter": true`: “Question 4 of 12”.
- `"sideGames": false` removes the games on the phones while waiting; `"chips": true` adds play money; `"openInvites"` (1–10, default 3) challenges waiting at once.
- `"ownReactions": ["🍻", "Proost"]` (up to 12, 16 characters each). `"soundboard"`: any of `"fanfare"`, `"tada"`, `"ding"`, `"airhorn"`, `"drumroll"`, `"boing"`, `"sad-trombone"`, `"applause"`.
- `"birthdayVote": true`: players can secretly vote to sing. `"phoneEffects": true`: players choose their own score sound and effect. `"breakPicture": { "id": "<library UUID>", "kind": "image" }`: the picture during a break.
- `"room"`, only what differs from the standard: `"showScores": false` (hidden until a scoreboard), `"saveOnTap": true` (a tap saves the answer at once), `"autoClose": false` or `"autoCloseSeconds"` (1–30 after the last answer, default 3), `"reactions": false`, `"reactionLimit"` (0–30), `"soundboard": false`, `"breakVotes": false`, `"breakPercent"` (10–100), `"codeOnScreen": true`, `"screenButtons": false`, `"captainsHint": false`, `"lobbyMusicAutoplay": false`, `"eventSounds": false`, `"revealSound"` (`"soft"`, `"percussion"`, `"off"`; older than `"eventCues"`) and `"eventCues"` (see *Music and sounds*).

### Placeholders in texts and wheel entries

The room fills these in when the scene opens; one without a value stays as written.

- Random people: `{player}` (also `{name}`), `{player2}`, `{team}`, `{team2}`, `{captain}`. By score: `{leader}`, `{last}`, `{leaderTeam}`, `{lastTeam}`, `{place:4}`, `{teamPlace:2}`, and `{winner}` and `{loser}` of the previous scored round.
- `{round}`, `{roundName}`, `{players}` (how many play), `{me}` and `{myTeam}` (on each phone its own). Chance: `{dice}`, `{number:1-10}`, `{pick:sing|dance|mime}`.
- Own lists: `"fields": { "fruits": ["apple", "banana"] }` at top level; `{fruits}` is then a random one.
- Chains: `{source | step | step}`, where the source is `players`, `teams` or an own field. Filters: `startsWith`, `endsWith` and `contains` (`startsWith:A`), `team` (`team:Red`), `points` and `place` with `>`, `>=`, `<`, `<=`, `=` or `!=` (`points>=10`, `place<=3`), `won` and `lost` with `last` or a scene's title (`won:last`, `lost:"Reaction duel"`). End with `pick` or `pick:2` (random), and `list` or `count`. Examples: `{players | startsWith:A | list}`, `{players | team:Red | pick:2 | list}`. Short: `{player:A}` (one whose name starts with A), `{everyone:A}` (all of them).

### Look

When the user asks for no style, give the game the standard one: `"look": { "theme": { "preset": "paper-night" }, "nextScene": { "use": "surprise" } }`. Change more only when the user asks for a style or colours.

`"look"` at top level, or on one scene: `{ "theme": { "preset": "neon" }, "texts": { "answer.saved": "Locked in!" }, "animations": { "sceneEnter": { "preset": "drop" } } }`.

- `"preset"`: `"paper-night"` (Paper, dark: what new games start with), `"paper"` (Paper, light), `"studio"`, `"party"`, `"neon"`, `"pub"`, `"clean"`, `"retro"`, `"terminal"`, `"kids"`, `"elegant"`, `"space"`, `"mars"`, `"saturn"`, `"neptune"`, `"ocean"`, `"christmas"`, `"birthday"`, `"mbou"` (MBO Utrecht). The other theme fields change it:
- `"colors"`: `"background"`, `"background2"`, `"surface"` (cards), `"text"`, `"muted"`, `"accent"` (main buttons), `"accentText"`, `"success"`, `"danger"`, `"answerText"` as `"#rrggbb"` (or `"#rrggbbaa"`), and `"answers"`: 2–8 colours. Keep strong contrast between text and what it sits on.
- `"font"` and `"headingFont"`: `"system"`, `"rounded"`, `"serif"`, `"slab"`, `"mono"`, `"condensed"`, `"playful"`, `"elegant"`, or a library font the user gave: `{ "id": "<font UUID>", "name": "Space Grotesk" }`. `"textScale"` (0.8–1.6), `"uppercaseHeadings"`, `"radius"` (0–40). `"textTypes"`: `"heading"`, `"body"` and `"small"`, each `{ "font", "scale" (50–300), "color", "bold" }`.
- `"background"`: `"gradient"`, `"solid"`, `"dots"`, `"stripes"`, `"glow"`, `"grid"`. `"backgroundMotion"`: `"none"`, `"starlight"`, `"light-lines"`. `"tiles"`: `"filled"`, `"outline"`, `"glass"`, `"flat"`. `"gradients": true`.
- `"markers"` on answers: `"letters"`, `"numbers"`, `"shapes"`, `"none"` or `"custom"` (with `"customMarks"`, up to 8 emoji). `"markerShape"`: `"circle"`, `"square"`, `"rounded"`, `"plain"`. `"markerPlace"`: `"start"`, `"end"`, `"top"`. `"routeMarkers"`: `"arrows"`, `"answers"`.
- `"timerStyle"`: `"ring"` (standard), `"digits"`, `"clock"`, `"bar"`, `"segments"`. `"timerShowNumbers"`, `"timerTurn"`: `"clockwise"` or `"counterclockwise"`, `"timerColors"`: `{ "face", "time", "ending" }`.
- `"sliderStyle"` (cut the line): `"blade"`, `"notch"`, `"ring"`, `"dial"`. Maps: `"mapColors"`: `{ "sea", "land", "line", "glow" }`, `"mapGlow"`, `"mapStars"`.
- `"animations"`, one per moment: `"sceneEnter"`, `"answersEnter"`, `"answerSaved"`, `"timerEnding"`, `"reveal"`, `"scoreboard"`, `"cutscene"`, `"lobbyJoin"`, `"mediaEnter"`, `"teamsEnter"`, `"explanationEnter"`, `"voteEnter"`, `"routeEnter"`, `"duelEnter"`, `"minigameEnter"`, `"finaleEnter"`. Presets: `"none"`, `"fade"`, `"rise"`, `"drop"`, `"zoom"`, `"pop"`, `"slideLeft"`, `"slideRight"`, `"flip"`, `"spin"`, `"blur"`, `"bounce"`, `"wobble"`, `"shake"`, `"pulse"`, `"cascade"`.
- `"nextScene"`: the animation between two scenes on the shared screen, with the players in it. Give every new game `"nextScene": { "use": "surprise" }`: a different one each time that fits what comes next. Change it only when asked: `"use"` can be one of `"walk"`, `"page"`, `"film"`, `"soft"` (a plain fade), `"closeup"`, `"lift"`, `"dive"`, `"slam"`, `"stripes"`, `"shapes"`, `"paint"`, `"bus"`; `"from"`: a list of the ones the surprise may take; `"fits": false`: any of them, whatever comes next; `"speed"`: `"slow"`, `"normal"`, `"fast"`; `"newRound"`: the one before a new round (`"surprise"` takes the big ones; a round with its own `"graphic"` keeps its own entrance). On one scene, `"look": { "nextScene": { "use": "bus" } }` is the way to that scene. It replaces `"sceneEnter"` between scenes.
- `"texts"` replaces the app's own words, such as `"answer.submit"`, `"answer.saved"`, `"answer.captainsOnly"`, `"vote.submit"`, `"vote.saved"`, `"drawing.submit"`, `"wait.challenge"` and `"explain.ok"`.
- `"phoneMenuIcons"` (whole game only) changes phone menu icons, such as `{ "scores": "star" }`. Keys: `scores`, `players`, `chat`, `react`, `break`, `games`, `challenge`, `sound`, `effects` (Settings), `birthday`, `leave`, `language`, `slots`, `blackjack`, `roulette`, `coin`, `packs`, `leaderboard`. Icons: `scoreboard`, `teams`, `chat`, `smile`, `pause`, `minigame`, `duel`, `sound`, `gear`, `phone`, `cake`, `exit`, `globe`, `star`, `sparkles`, `flag`, `wheel`, `heart`, `cigarette`, `reels`, `cards`, `coin`, `gift`, `bars`.

### Steps and screens around a scene (only when asked)

- `"before": { "title": true, "scores": true }`: a title card and the scoreboard before the question. `"after": { "right": true, "points": true, "scores": true, "leader": true }`: after the reveal, who got it right, the points it gave, the scoreboard and the leader. The result itself already shows who got it right and the points, so use `"right"` and `"points"` only when asked. Only on scenes people play. A Pick teams scene takes `"title"`, `"scores"` and `"custom"` before, and `"scores"`, `"leader"` and `"custom"` after.
- The leader: write `"leader": { "when": "new" }`, which shows it only after a scene that puts somebody new in front (the room goes past it otherwise). `"leader": true` shows it after the scene every time.
- Settings in place of `true`: `"title": { "text": "Lightning round", "line": "Phones ready!" }`; `"right": { "order": "fastest", "answer": false, "times": false }` (`"order"`: `"fastest"` or `"points"`). Every step, and `"explain"`, also takes `"heading"` (its big text, up to 60 characters; on the title card that is `"text"`), `"textBoxes"` and `"slideImages"`; steps also `"line"` (small text, up to 120).
- `"custom"` on either side: a slide of your own, `{ "textBoxes": [{ "key": "pause", "text": "Drinks break!", "size": "heading", "placement": { "x": 50, "y": 45, "width": 70 } }] }`, or a list of up to 6.
- `"screens": { "intro": { … }, "results": { … } }` gives a scene's intro or results their own `"background"`, `"backgroundMotion"`, `"colors"` (`"background"`, `"background2"`), `"graphic"` (as for `"round"`), `"textBoxes"` and `"slideImages"`. The results' texts may name the answer.
- `"phone": { "title": "Look up!", "text": "Tap the right city.", "question": true, "scale": 130, "color": "#ffcc00" }`: other words on the phones than on the screen. `"question"` shows or hides the question there; `"scale"` 50–250.

### Territory (only when asked, team games only)

Teams win countries on a map during the whole game. Top level: `"territory": { "map": "europe", "ready": true }` (`"europe"`, `"asia"`, `"africa"`, `"north-america"`, `"south-america"`, `"oceania"`, `"world"`; `"ready": true` explains it once). Every team round that lets the best team take a country gets `"after": { "territory": true }`, or `{ "territory": { "heading": "{team} won the round", "seconds": 20, "battles": false } }`.

Optional: `"start": "none"` (standard `"one"` country each), `"who": "turns"` (standard `"best"`), `"picks"`: `"captain"` (standard), `"vote"` or `"turns"`, `"battles": false` (only free countries), `"battleSeconds"` (5–120, default 20), `"regionBonus"` (300), `"perCountry"` (100), `"off"` (ids of ready-made questions to skip, such as `"CHE-capital"`) and `"own"` questions: `{ "id": "own-lake1", "country": "CHE", "kind": "choice", "text": "Which lake is in Switzerland?", "choices": ["Lake Geneva", "Lake Garda", "Lake Como"] }` (right answer first), or `"kind": "number"` with `"number": 1291`.

### Placing and styling on the slide (only when asked)

The app lays scenes out well by itself. Positions are percentages of the shared slide: `"x"` and `"y"` are the centre, `"width"` 2–100, `"rotation"` -180 to 180 degrees.

- `"textBoxes"` (up to 8 per scene): `{ "key": "tip", "text": "…", "placement": { "x": 72.5, "y": 64, "width": 36 } }`, rotated with `"layout": { "rotation": -8 }`. Without `"placement"` they flow in rows of 12 columns: `"layout": { "width": 6, "startColumn": 7, "newRow": true }`; `"textBoxPhoneColumns": true` on the scene keeps the columns on phones. `"source": "places"` with an empty `"text"` lists the scene's placement points.
- `{ "x", "y", "width", "rotation" }` also in `"titlePlacement"` (cutscenes), `"promptPlacement"` (question), `"timerPlacement"`, `"chipPlacement"` (points line) and `"captainsPlacement"`. An answer: `{ "key": "a", "label": "Friday", "placement": { "x": 26.5, "y": 61, "width": 32, "height": 14 } }` (`"width"` from 8, `"height"` from 5).
- Text style, on a text box, in `"promptStyle"` or in a cutscene's `"titleStyle"`: `"size"` (`"heading"`, `"body"`, `"small"`), `"align"` (`"left"`, `"center"`, `"right"`), `"font"`, `"scale"` (50–500), `"color"`, `"bold"`, `"italic"`, `"underline"`, `"strike"`, `"wrap"` (`"break-word"`, `"word"`, `"none"`), `"overflow"` (`"visible"`, `"clip"`, `"scroll"`), `"lines"` (1–32, fixed height) and `"verticalAlign"` (`"top"`, `"middle"`, `"bottom"`).
- Some letters only: `"marks": [{ "start": 0, "end": 4, "color": "#ffcc55", "italic": true }]` (UTF-16 offsets, end exclusive, in order, no overlap), also on an answer object.
- `"sharedTimerStyle"`: another `"timerStyle"` on the shared screen for this scene. `"hideChips"`: any of `"label"`, `"count"`, `"points"`, `"judges"`, `"captains"`, `"teams"`.

### Pictures and video (only with ids or links the user gave)

- `"media": { "id": "<library UUID>", "kind": "image" }` (or `"video"`, `"audio"`) on a quiz, writing, upload, drawing, challenge or cutscene. Optional `"alt"`, `"caption"`, `"crop": { "ratio": "landscape", "x": 50, "y": 50 }` (`"square"`, `"landscape"`, `"portrait"`), `"trim": { "startSeconds": 2, "endSeconds": 8 }`, `"waveform": false`, and `"zoomOut": true`: a picture that starts zoomed in and zooms out over the scene's `"seconds"`. Without the picture yet, write a timed quiz and tell the user to add it and switch on *Zoom out*.
- `"mediaLayout"`: `"position"` (`"below"`, `"above"`, `"left"`, `"right"`), `"size"` (`"compact"`, `"standard"`, `"wide"`), `"imageWidth"` (10–80), `"imageRotation"`.
- `"slideImages"` (up to 12): `{ "key": "photo", "id": "<library UUID>", "x": 72.5, "y": 55, "width": 24, "rotation": -8, "alt": "…" }`.
- `"youtube": { "videoId": "M7lc1UVf-VE", "startSeconds": 5, "endSeconds": 15 }` on the same scenes as `"media"`.

### Music and sounds

- The playlist is added in the editor. A scene may say `"music": "quiet"` (under a speech) or `"music": "stop"` (silence).
- Moment sounds: `"eventCues"` in `"room"`, or for one scene `"music": { "mode": "keep", "cues": { "scores": "drumroll" } }`. Moments: `"open"` (scene starts), `"tick"` (last seconds), `"end"` (answers close), `"reveal"`, `"scores"` (before a scoreboard), `"finale"` (before the end screen), `"winner"`, `"wheelClick"` and `"wheelWin"` (those two game-wide only). Values: `"default"`, `"off"`, `"percussion"`, a soundboard name, `{ "kind": "media", "id": "<library UUID>", "label": "Bell", "start": 2, "length": 0.5 }` or `{ "kind": "folder", "folder": "Drumrolls" }` (a random one).
- *Only with library songs the user gave,* the scene's `"music"` object: `"mode": "play"` with `"track": { "kind": "audio", "id": "…" }`, and optionally:
  - `"folder": "Quiz themes"` (a random song from that library folder), `"timing": { "start": "question", "end": "reveal" }` (start `"scene"`, `"question"`, `"reveal"`; end `"closed"`, `"reveal"`, `"next"`), `"crossfade": true`.
  - `"clip": { "start": 12.5, "end": 42, "fadeIn": 1, "fadeOut": 3, "fadeInCurve": -40, "fadeOutCurve": 60, "loop": true }` (seconds; curves -100 to 100), also on songs in the playlist's `"music": { "tracks": [ … ] }`.
  - `"sequence"`: up to 30 songs in a row, each with optional `"clip"`, `"gapBefore"` (negative overlaps), `"timelineStart"` and `"lane"`.
- In any mode, `"mix": { "background": 25, "scene": 100 }` (0–100), with `"backgroundMuted"`, `"sceneMuted"` and `"backgroundEnvelope": [{ "time": 0, "gain": 1 }, { "time": 8, "gain": 0.3, "curve": 20 }]`. `"sounds"`: up to 6 tracks, `{ "name": "Drumroll", "volume": 80, "muted": false, "clips": [{ "kind": "audio", "id": "…", "at": 12 }] }` (up to 12 clips, `"at"` in seconds after the scene opens). A song or sound can take `"folder"` for a random one.

### Translations (only when asked)

On a scene: `"translations": { "nl": { "prompt": "Welke dag is het?", "labels": { "friday": "Vrijdag" } } }`, for `en`, `nl`, `de` and `ro`. `prompt` is the question or text, `title` a cutscene's title, `explanation` its explanation, `labels` the answers, routes or items by key (give them an explicit `"key"` and `"label"`), `screens` the text boxes of `"screens"` by key. The app's own words: `"look": { "translations": { "nl": { "answer.saved": "…" } } }`.

### Changing an exported game

Keep every field you do not need to change, including ids and `"editor"` (its `"positions"` hold the group names and colours of the Flow editor).

### Example

A birthday game of about 20 minutes. Note how few fields most scenes need.

```json
{
  "title": "Emma turns 30",
  "look": { "theme": { "preset": "birthday" } },
  "awards": ["winner", "mostCorrect", "fastest", "fewest"],
  "wheels": [{ "title": "Forfeits", "entries": ["{name} sings a song", "{name} tells a joke", "Everyone swaps seats"], "removePicked": true }],
  "scenes": [
    { "id": "welcome", "type": "cutscene", "title": "Happy birthday, Emma!", "text": "Grab your phone.\nLet's see who knows her best." },
    { "id": "round-emma", "type": "round", "name": "All about Emma" },
    { "id": "born", "type": "quiz", "question": "On which day of the week was Emma born?", "answers": ["Monday", "Wednesday", "Saturday"], "correct": "Saturday", "places": [3, 2, 1], "seconds": 20 },
    { "id": "countries", "type": "number", "question": "How many countries has Emma visited?", "answer": 17, "min": 0, "max": 50, "seconds": 20 },
    { "id": "excuse", "type": "writing", "question": "Emma is late again. What is her excuse?", "seconds": 60 },
    { "id": "excuse-vote", "type": "vote", "question": "Best excuse?", "votesOn": "excuse", "pointsPerVote": 5, "seconds": 40 },
    { "id": "forfeit", "type": "cutscene", "title": "Spin the wheel!", "text": "Who is the lucky one?", "spin": "Forfeits", "wheelNote": "once" },
    { "id": "choose", "type": "party-choice", "question": "What next?", "options": [{ "label": "Act it out", "to": "statue" }, { "label": "Draw it", "to": "portrait" }], "seconds": 20 },
    { "id": "statue", "type": "challenge", "question": "Build a birthday cake out of people!", "maxPoints": 10, "seconds": 90, "next": "round-final" },
    { "id": "portrait", "type": "drawing", "question": "Draw Emma at 80", "maxPoints": 10, "seconds": 60, "next": "round-final" },
    { "id": "round-final", "type": "round", "name": "Fast fingers", "final": true },
    { "id": "clock", "type": "minigame", "game": "stop-clock", "question": "Stop the clock at 10 seconds!", "settings": { "targetMs": 10000, "visibleMs": 3000 }, "points": [10, 6, 3], "seconds": 25 },
    { "id": "cities", "type": "minigame", "game": "where-in-the-world", "question": "Where in the world?", "seconds": 30, "settings": { "answer": { "kind": "spot", "at": { "lat": 48.8566, "lon": 2.3522 }, "name": "Paris, France" }, "draw": { "pack": "world-cities", "level": "easy", "count": 3, "live": true }, "clue": "name" }, "scoring": { "kind": "halve", "distance": 1500, "points": 10 } },
    { "id": "scores", "type": "scoreboard", "title": "Final scores", "show": "players" }
  ]
}
```

<!-- ai-instructions:end -->

## Tips

- Ask the AI for the exact number of scenes and the length you want ("about 20 minutes", "8 questions").
- Ask for themes, inside jokes or names of your friends; the AI can write them into the questions.
- If the import shows problems, paste the problem messages back to the AI and ask it to fix the JSON.
- The exact internal format (with `nodes`, `stages` and `edges`, as written by **Export as text**) can be imported too.
