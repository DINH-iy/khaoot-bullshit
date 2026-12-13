# Using the party game builder

What the app does today and where to find it, for the owner, hosts, game authors and players. Starting and stopping the app is in [Running the party game](running.md); writing a game as text is in [Making a game from text](importing-games.md).

**Contents:** [1. Getting started](#1-getting-started) · [2. Hosting a room](#2-hosting-a-room) · [3. On the phones](#3-on-the-phones) · [4. Making games: the editor](#4-making-games-the-editor) · [5. Rounds and scenes](#5-rounds-and-scenes) · [6. Minigames and duels](#6-minigames-and-duels) · [7. Pictures, video and music](#7-pictures-video-and-music) · [8. Arcade](#8-arcade) · [9. Admin](#9-admin) · [10. Where to try or play a game](#10-where-to-try-or-play-a-game)

## 1. Getting started

### A test version for other people

1. Once: `npm ci`, `npm run db:env`, `npm run db:up`. After pulling new code, every time: `npm run db:migrate:deploy` (it only adds what is new).
2. `npm run build`, then `npm run network:public`. It prints `PUBLIC ADDRESS: https://….trycloudflare.com` and opens the host menu, signed in as you.
3. Testers open that address on their phone or computer. The address changes every time the test link starts; send the new one each time. Lost the host tab? `npm run host:link`.

On this computer alone, `npm run host` builds the app, starts it and opens the host menu signed in as the owner. The first run writes `ROOM_TOKEN_SECRET` and `LOCAL_OWNER_TOKEN` into the ignored `.env`.

### Signing in and finding your way

- **Owner:** the private owner link (it carries a key once; the browser then keeps it in an HttpOnly cookie for `/api/host`). On a development server bound to loopback, the join screen also offers **Sign in as owner**. Owner hosting is a stand-in for real sign-in and is refused in production.
- **People with a role** sign in with their personal key and get **Edit games** on the start page (or open `/?host=1`).
- Signed in, the host menu, the editor and the admin pages have one top bar: Play, Host, Editor and the owner menu. **Editor** opens the last game edited in this browser. People with a role see Play, Editor and Host (*Games* when their role may not host real rooms). The server decides what each person may do; the buttons only follow it.
- **Light / dark mode** and **Language** are in the menus; both are remembered in the browser.
- **Patch notes** (join screen and host menu) list what changed, newest day first. A commit adds a note with a `Patch-note:` trailer: one English sentence about what players, hosts or authors can now do.

## 2. Hosting a room

### The host menu

*Your games* (a table on a wide window, with search past four games) has **+ New game**, **Import from text** and **Copy AI instructions**; under it the built-in games, each with **Open room** (and, for the owner, **Edit**). The owner sees every game, with *by …* under games an editor made; an editor sees the games they made and those shared with them. Each card shows when its draft was last edited, who saved it and who has it open. The cards on the host page show the same: *Last edited* and the faces of whoever is editing now.

Built-in games: "Friday Night Chaos" (a route vote), "Timed quiz", "Team party", "Minigame madness", "Bar games", "Draw party", "Picture party" and the untimed "First reliable game". The owner can change a built-in game with **Edit this game** (their own version; once published, rooms use it) and go back with **Restore original…**.

### Joining

Players join with the room code (3 + 3 boxes; once the code belongs to an open room the screen names the game and how many are in) or the QR, which only asks for a name. A personal key and *Take over my seat* sit under Join; the Arcade, hosting and Patch notes at the bottom.

- **Seat takeover:** a player whose phone died opens the room on another phone, chooses *Take over my seat* and picks their seat (only seats with no phone connected). A room setting decides whether the host approves first; the old phone's access is cancelled and score and answers stay with the seat.
- **Accounts while joining** (Room settings, off by default): *Make me an account* makes the phone a new person and shows its key once.
- **People you added** (Players → *Add people…*, groups first): they see *Played with us before?* with those names; tapping one asks the host, and a yes signs that phone in as them for good.
- **Looks** are used at once unless the host ticks *Players confirm their look before it is used*.

### The lobby and the host's controls

The host's lobby shows the players as rows (two columns, three past 30) with *Manage* and remove, next to *Start the game*, what is ready (shared screen, music, anyone reconnecting, side games) and *Invite players* with the QR, the code and the join link. The host's own screens use the app's colours; only the shared screen in their frame shows the game's look.

During the game:

- The connection is a dot in the top bar (status, *Reconnect and sync*, measurements); the round is one line of chips (what to do now, a player's team, the time) with an (i) for details.
- The host panel has the main buttons, icon tools (pause, smoke break, quick time of 30 seconds unless the game sets `quickTime`, the stopwatch with more time options, reopen) and four sheets: **Room settings**, **Shared screen & invite**, **Players** and **Back to lobby**. The scores are a small foldable card, big only at scoreboard scenes and the end. *Show scores now* (More, or *Show scores first* after a reveal) puts the players' scoreboard on the shared screen with a fade until *Back to the round* or *Next*; the round fades back in.
- **Undo:** after **Close answers**, **Reveal** or **Next** a toast offers Undo for 6 seconds. It puts the room back on every screen (a reveal's points are taken back with new score entries). Only the latest step, from the host's own screen, and not for steps that set up more than their scene (a minigame or duel closing, a party choice, making teams, the end).
- **Slow connection:** an unconfirmed host step shows **Not confirmed yet** and *Slow connection · retrying*, and is sent again with the same command id, so it never happens twice. A changed room setting shows **Saved**.
- **Host phone:** Players → **Host phone** gives a connected player **Host controls** (start, pause, resume, close, reveal, next). **None** takes them back.
- **Automatically reveal results** (Room settings, the host phone, or Game settings → Host tools for new rooms), with a delay (0: at once).
- **Moderation:** change a name or photo for this room, **Change look** (the same character builder the player has: parts, a photo or a drawing) or **New random look** (asks first), remove a picture, kick a player. A look the host sets is for this room only; a signed-in person keeps their own character for the next game; a room ban keeps a signed-in account out. **Correct scores** is one form with a player and a signed point change.
- **Back to lobby** (asks first) starts the same game in a fresh lobby with a new code; phones and the shared screen move along with names, looks and accounts, and the room settings carry over. The old room's scores and answers stay.
- **Closing:** the host closes a room for everyone from Room settings or the host menu. Game settings → Host tools sets how many minutes an empty room stays open (0: never closes by itself); **Keep this room open** overrides it.
- **Side games and chips** switches are in the host panel at any time.

**Room settings** has six tabs: During the game, Sounds & music, Host tools, While waiting, Joining & invite and This room. A game sets what its rooms start with (**Game settings → Room settings**: scores visible, reactions and how many per 10 seconds, break votes and how many must agree, ending a round soon after the last answer). The host can change them, except ending a round once the game has started. *Your words (Galgje, Undercover)* takes the host's own words for every later round in that room; *Use the game's words again* clears them.

When time runs out, a phone sends what the player had chosen, typed, ordered, uploaded or drawn but not sent (the server accepts it for 1 second, 3 in drawing rounds).

### Test bench

**Open test bench ↗** (Shared screen & invite) shows the host screen with virtual phones beside it (the host screen is the host's own, in the app's colours, from the lobby on), each its own player (past four the phones scroll; each has landscape and reload buttons). *Real phones too* lets real players join. In a practice room, or a room of only bench phones, the bench moves through the game: previous and next question or any question from its list (Shift + ← / →, G then Q), or a scene in the host's running order; a question played again replaces its earlier points.

## 3. On the phones

- **The dock** is always at the bottom: in the lobby **More · Scores · React · Chat · Sounds**, between rounds **Menu · Scores · React · Chat · Break n/m**, and while the round needs the player only **Menu · React · Break**.
- **The lobby** shows the player big (the pencil changes the look), who else is here and *Your games*: the three side games played last or most, all games and the chip balance.
- **Menu → This phone:** Sound, Effects, Vibrate, **Bigger text**, and in the lobby **Test my microphone**. The menu's footer has **Settings**, **Language** and **Leave room** (red, asks first).
- **Language:** each player picks one on the join screen and later under Menu → 🌐, starting from the phone's own. The game's standard texts follow it, and the author's translations where there are any; the original is the fallback. The shared screen follows its own browser.
- **Characters** are built from a body, colour, eyes, mouth, hat and an extra, and optionally facial hair, piercings and tattoos & marks (*Surprise me* sometimes adds those), or a drawing or photo (metadata removed; the host can remove it). They show in the lobby, player list, scoreboard and results, and the phone remembers them.
- **Reactions and sounds:** the reaction button opens *React* (recent ones first) and *Sounds*. A game can bring its own reactions (an emoji, short text, or a picture or GIF) and soundboard (Game settings → Reactions & sounds). A sound plays on the shared screen, one at a time, 20 seconds apart per player; the host can switch the soundboard off.
- **Chat:** room, team and private chat when the host allows it (Room settings), with reports and mutes. Players can send a photo to the room (kept 30 minutes); final scoreboards show reactions and chat messages the host picked.
- **Smoke break:** players vote for a break that pauses the game.
- **Team celebrations:** while teams are made, a team picks *🎉 Our celebration*: an emoji, a short cheer and a sound, or its own (typed emoji; an uploaded or recorded sound up to 2 MB, 6 seconds). When the team wins a round or the game, the shared screen and the team's phones show it.

### Side games and chips

Players play on their phone while waiting; as soon as a round needs them, the side game closes (*Round started: your side game is paused*) and the server refuses side-game moves until the round is done.

- **Menu → Games:** Slot machine, Blackjack, Heads or Tails, Roulette, Packs (collect 15 items in four rarities) and the Leaderboard, searchable and filtered by Solo / Against someone / Chips.
- **Menu → Challenge:** challenge another player to rock paper scissors, tic-tac-toe, chess, creature duel, 8-ball pool or Brick Rally, for fun or for chips. The other player sees a banner (Open or Later) with the chosen settings. Moves arrive on both phones at once; afterwards both can watch the replay and save it as a video. Challenges and replays are deleted when the room ends (a stake in play goes back). A player can have 3 invites waiting unless the game or host changes it.
- **Chips** are play money: everyone starts with 200 (Admin → Chips & packs) and earns more per point, for places, for taking part and for winning a minigame, duel or arcade round; no free refills. People keep their chips across games; guests' chips are for that room only. The leaderboard shows this room and all time.
- Side games are **on** and chips **off** in a new room. A game can change both (Game settings → *Side games & chips*), and so can the host at any time.
- What pays is shown in each game: the slot machine pays back about 94 of every 100 chips, blackjack pays 3 to 2 (dealer stands on 17, double on the first two cards, no splitting), packs never pay chips back. The server draws every card, reel and pack.

## 4. Making games: the editor

Each game opens at `/?edit=<game>`. The editor saves every change by itself. Several people can edit at once: each sees the others' saved changes, selections and pointers, and undo only takes back their own steps (undo history is kept in the browser). Coming back opens the same place: the editor, the selected scene, the open panel and part of Look & feel.

### The bar

One bar on top: the **p.** menu (Game settings, Share & invite, Versions, the libraries, copy or export, view only, other places, dark mode, language, help), the game's name with *Draft* or the published version, the save state, the estimated length and the number of problems (click for the list), **Flow / Scene / Look**, **Search** (Ctrl/⌘ K: find a scene, add one or run a command), Undo and Redo, who is editing, **Rehearse** (from the start, from the selected scene, or the test bench) and **Publish** (the problems to fix, *Publish vN*, *Play vN*). On a phone the three editors and a round Play & publish button float at the bottom, and menus open as sheets.

Keys: R rehearses, Shift + R from the selected scene, Shift + P opens Publish, Shift + V switches View only, G then F / S / L goes to an editor, A then Q / V / M adds a quiz, vote or minigame. **Help & shortcuts** (or ?) lists every gesture and lets you remap shortcuts. View only (*Viewing*) looks through a game without changing it.

Rehearsing runs the draft in a practice room without publishing; rehearsing the same game again replaces its practice room, keeping the code, phones and shared screen.

### The map (Flow)

The map is the game's structure: adding, connecting, moving and deleting scenes, party-choice routes and where each scene leads.

- *Add scene* (or A, or right-click empty map) opens a picker with search, categories (Rounds, Games, Between rounds, Prefabs), recently used scenes and a preview. Clicking an arrow adds a scene on it or removes the connection.
- Connect scenes by dragging between ports (with snapping). Problem markers show per scene.
- Select a scene for its panel (*Try it*, *Edit this scene*); select several (Shift-, Ctrl- or ⌘-drag) for the bottom bar: group, duplicate, save as prefab, line up, delete. Right-click a scene or arrow for its menu (also the menu key or Shift + F10). Delete or Backspace asks first.
- **Groups** (Ctrl/⌘ + G): drag the frame to move its scenes, collapse it into a *Scene group* card, rename it or give it a colour; Ctrl/⌘ + Shift + G ungroups.
- **Tidy up** wraps long games into rows (Ctrl + Shift + L), lays them in one line, lines up selected scenes and straightens arrows; arrows can get bend points. Zoom, Tidy up, Tips and History are bottom left, with a minimap for large games.
- **Prefabs:** *Save as prefab* keeps selected scenes in the database for you and your editors; insert them from the Prefabs tab. Scenes can also be duplicated or copied between games.
- **Replace scene type** starts the scene with the new type's defaults (Undo works); it asks first when links would be lost.
- On a phone the game is a list in play order (*List | Map*).

### The Scene editor

The content: questions, answers, parts, points and who plays. The scenes in play order on the left (the list folds to icons; routes fold), the scene in the middle as the shared screen or a phone, and its settings on the right in tabs: *Content* (*Question* on a quiz, *Game* on a minigame), *Media* (the scene's picture, video or song and the pictures on the slide), *Deciding* on a party choice, *Points*, *Players & time*, *Music* and *Notes*. A scene's parts are a strip under the canvas. **T** tries the scene in a popup (group rounds use sample players). On a phone the scenes are behind ‹ name › and the list is a sheet.

- **The canvas:** select the title, question, timer, a text box, an answer, a picture or the scene's own picture to move, resize or turn it; **Position** in the bar above the canvas takes exact numbers for any item (X and Y of its centre, width, height, rotation) and puts it back in its automatic place; a selected item has the right panel to itself (*Esc* deselects; the scene's own picture has its placement, size, zoom, description and caption there, and *Picture settings* on the *Media* tab selects it) and a toolbar above it. Add text boxes (Blank, Heading, Instructions, Placement breakdown) and up to 12 freely placed pictures. Dragged items snap to the slide's centre lines and edges and line up with the sides and centres of the other items (a pink guide shows the line); **Snap to grid** above the canvas (Off, Coarse, Medium, Fine; remembered in this browser) shows a grid and puts an item that lines up with nothing else on it. Alt drags freely. Selecting letters or words opens the same toolbar for just those words (font, size, bold, italic, underline, strikethrough and colour). Phones always use a responsive layout; text boxes stack unless *Keep columns on phones*. **On phones** (cutscenes, questions, challenges and votes, in *Content*) keeps a lot of text off the phones: *Everything*, *Only the title* (the title or question; texts, text boxes and the picture stay on the shared screen) or *Nothing* (phones say *Look at the screen*). Answers and votes stay on the phones; the phone preview shows the choice.
- **Length hints:** a quiz question past 120 characters or an answer past 75 turns its count amber; a text the canvas shrinks below 70 % gets an amber mark and a line in the problems. **Suggest a fit** (in that line, and in the toolbar of the text or an answer) gives it more size where it can: for a text a wider box, a line more and then the condensed font; for the answers big tiles instead of a list and bigger boxes for answers placed by hand. It stops at the first that fits; one Undo takes it all back. Where there is nothing to try (answers in tiles that are simply too long), the button does not show: shorten the text.
- **Countdown style** per scene: Numbers, Shrinking clock, Progress bar, Progress ring or Arcade segments; *Use Look & feel* inherits.
- **Host notes** on each part show in the host's controls during rehearsal and play.
- **Translations:** the Notes tab and Game settings → General open *Languages*: every text of the game next to its translation, a tab per language with how many are done, *Only missing*, and a copy-the-original button.
- **Phone previews** are drawn as a real phone of the chosen model (iPhone 16 / 15, 16 Pro Max, 14 / 13, SE, Galaxy S24, S24 Ultra, A15 / A25, Pixel 8 / 9), scaled as a whole, never stretched. The choice also sizes the test bench's phones. **Try this question** opens the whole draft on the test bench at that question.

### Look & feel

How the game looks and talks, for the whole game or one scene: the parts on the left (Style, Colours, Fonts, Shapes & background, Answer marks, Timer & sliders, Texts, Animations, Phone menu), the preview in the middle, the chosen part on the right. The preview draws the real screens (lobby, question, answer saved, results, scores) on the shared screen or a phone; *Scene shown* picks which scene the question is taken from, and the question looks exactly as on the Scene editor's canvas. Looks are data only, validated by the server; authors never write code.

- **Styles:** built-in presets grouped as Yours, Everyday, Bold, Space & sea, Occasions and Brands. *Studio* (near-black, violet buttons, answer shapes, ring timer) is the default for new games and the redesign's look. Every built-in style's timer is a ring in its accent. Built-in styles never change: changing one makes a style of yours. **Save as new style** keeps a look for you and your editors; when you change a saved look you choose **Create new style**, **Update**, **Only change this look** or **Cancel**. Games keep their own copy of a style's values.
- **Colours** with the app's picker (shade square, hue and opacity, hex or RGBA, the look's colours, an eyedropper in Chrome and Edge). Palettes import from and export to Canva, Figma, Coolors or Adobe (hex, a Coolors link, CSS, design tokens, .ase/.gpl). Readability warnings show.
- **Fonts:** upload WOFF2, WOFF, TTF or OTF (10 MB) or paste a Google Fonts link; shared with the owner and editors; a font in use can't be removed.
- **Shapes & background:** roundness, tile style, an optional gradient, background motion (Starlight, Light lines; static with reduced motion).
- **Answer marks:** A B C, 1 2 3, shapes, your own or none, with their shape and place; arrows or the same marks on party choices.
- **Timer & sliders:** numbers or a clock whose slice runs out (pulsing in the last seconds), with its own colours; the slider for Cut the Line (Blade, Notch, Ring, Dial).
- **Texts:** every text players and screens show, and each minigame's *how to play*; translations per language.
- **Animations** for each moment: sixteen ready-made or built from blocks, on a timeline.
- **Phone menu:** the icons of the phone menu and side-game picker.
- Scenes with their own look carry an *Own look* tag; *Use the game's look everywhere* resets them in one undo step.

### Game settings

A dialog (**p.** menu) with its parts on the left: name, start scene, side games & chips, challenge invites, wheels of fortune, end-of-game awards, music, reactions & sounds, room settings, host tools and languages. **Teams** are not a game setting but a **Pick teams** scene (section 5).

### Versions, sharing and other ways to make a game

- **Versions** (**p.** menu or Ctrl/⌘ + S) keeps a named copy of the whole game on the server; a game keeps up to 60. **Go back** first keeps the current game as *Before going back* when no version has it; Undo also takes it back; the published version only changes when you publish.
- **Sharing:** **p.** → *Share & invite* → *Who can edit this game* (the maker or the owner ticks editors, and can set *Made by*); copying a person's invite link also shares the game.
- **Copying:** **Copy** next to a game, or *Make a copy of this game* in the editor.
- **Text:** games can be imported from text, for example written by an AI assistant ([Making a game from text](importing-games.md)); the instructions the app copies cover every feature and make the AI ask a few questions first. The editor exports a game as text too.
- **Simple editor:** for people the owner switches it on for (Admin → person → *Simple editor*): parts in one list, nine filled-in templates, the words, answers and time up front, *More options* for points, a picture, music and notes, and one *Start a room*. Full-editor parts (routes, several parts, duels, wheels, teams) are shown, not changed. The owner can see it with `?simple=1`.

## 5. Rounds and scenes

- **Question rounds:** a quiz or poll question shows on the shared screen; phones show just the answers unless *Show the question on phones* (Game settings → Room). With *save on tap* (on for new games) the tapped tile is the answer until the round closes; otherwise players press *Save answer*. Answers are tiles (up to six) or a list unless the author chose a layout (big tiles, list, true or false). Other answer styles: typing, putting items in order, a number, uploading a picture, GIF or short video, and drawing.
- **During a round** a phone shows one line (question number, time, a time bar); the shared screen shows who has answered and the clock.
- **Reveal:** the phone shows your own result first (right or not, points, place and how it moved); the shared screen shows the answers with the share that chose each. Closed rounds reveal automatically or via the host.
- **Checking answers:** on a revealed quiz or ordering round, **Check the answers (n)** lists every answer; **Count as correct** / **Not correct** change its points (and everything that follows from them); **Undo** goes back. The phone is told.
- **Judging categories:** a challenge, or a writing, upload or drawing round the host scores, can have categories instead of free points (*Points → How the host scores → Categories*): each has a name and its own points (Name 3, Presentation 5, Taste 10). In the room the host taps the winner (or winning team) of each category; tapping more names makes a tie, each getting the full points, and tapping a name again takes them back. The results show every category and who won it. Categories replace the points by place.
- **Points by place:** any scene that gives points can also pay 1st, 2nd, 3rd…, or split a total evenly, steeply or equally (fastest correct answers, most votes, the host's places, a minigame's results). Writing, upload and drawing rounds can get points from the host (*The host gives points*).
- **Intro before the round** (scene setting): the round waits while everyone reads it and taps *Got it!*; it shows an explanation, the points at stake (worked out from the round's scoring) and/or a picture; *Only on the shared screen* tells phones to look up. Drawing and minigames can count down 0–15 seconds after *Explanation first*.
- **Voting:** one choice, several, or ranked (the first choice gets the most points). Vote, drawing and upload results can show as cards, stepped by the host or on a timer. Host tools can add a *Private birthday vote* that prompts players to sing.
- **Drawing rounds** (optionally blind, or finishing a doodle) can be voted on or judged. Every drawing pad except Draw the graph and Perfect circle has 16 colours, 4 sizes, an eraser, undo and start over, and works with the keyboard.
- **Placeholders:** write `{player}`, `{team}`, `{dice}`… in any scene text, answer, route option, intro, host script, translation or wheel entry, and the room fills them in when the scene opens (the same on every screen). Typing `{` lists them as you type (arrow keys, Enter or Tab); the **{ }** button in a text's or answer's toolbar and a right-click inside a canvas text (no words selected) list them too, in four submenus (people, scores, room, chance), with *Paste*. In the editor each placeholder is tinted, as something that changes; **Example** (canvas tools, on a scene with placeholders) shows the scene filled in by a made-up room of five players in two teams with scores and a previous round, what each placeholder became tinted (the canvas is a preview until you switch it off). The list: a random player (`{player}`, also `{name}`, and a different one `{player2}`), team (`{team}`, `{team2}`) and its captain; first and last place (`{leader}`, `{last}`, `{leaderTeam}`, `{lastTeam}`) or any place (`{place:4}`, `{teamPlace:2}`) and the previous scored round's `{winner}`/`{loser}`; `{round}`, `{roundName}`, `{players}`; each phone's own `{me}` and `{myTeam}` (the shared screen says *everyone* / *every team*); `{dice}`, `{number:1-10}`, `{pick:a|b|c}`. A wheel result shown on later scenes keeps its names. One without a value stays as written.
- **Fields** (Game settings → Fields): the game's own lists, such as `fruits` with apple, banana and strawberry (one value per line); `{fruits}` is one of them at random, new on every scene, and is tinted and suggested like the others. **Lists and filters**: `{player:A}` (a player whose name starts with A), `{everyone:A}` (all of them: *Anna, Ahmed & Aisha*), and chains such as `{players | team:Red | pick:2 | list}`, `{players | contains:an | count}` or `{fruits | pick:2 | list}` (filters `startsWith`, `endsWith`, `contains`, `team`, and comparisons on the scores such as `points>=10` or `place<=3` with `>`, `>=`, `<`, `<=`, `=`, `!=`, and how a game went: `won:last`, `lost:Karaoke` (first or last place in the previous scored round, or the last time the scene of that name was played; a name that matches no scene is pointed out under the canvas tools and under the wheel's entries); then `pick`/`pick:N`, `list` or `count`); with nobody left the room shows "—". The **Lists & filters** submenu has examples.
- **Rounds:** add a *Round* scene (add menu, *Between*) before the first scene of each round. It starts the round, which lasts until the next Round scene or the end of the game; rounds are numbered in the order they are played, and the round's label on the shared screen and phones leads with it (*Round 2 · …*). The Round scene is the round's intro on every screen. In the *Round graphic* look it shows its title over the round's big number, the round's name and its text (switch off *Show the round number* to show the title big instead; *Show as the final round* says *The final round*). In the *Own design* look it is an ordinary slide where `{round}` and `{roundName}` fill in. Under *Moves on*, *After a timer* goes on by itself after its seconds (5 by default; the host can still press Next), *Host continues* waits. Games made before the Round scene had a *Starts a new round* switch on other scenes: their drafts were given a Round scene in front of each such scene; published versions still show the old short round card until they are published again.
- **Challenge clock:** a challenge with a timer can set *Clock starts: When the host starts it*. The round then opens without a clock; phones and the shared screen say the clock starts when the host says go, the host's big button is **Start the clock · 1:00** (with *Close answers* next to it), and once started the shared screen shows the clock big, red in the last seconds.
- **Who wrote this?:** a round (*Rounds → Who wrote this?*) that brings back answers one card at a time, in a shuffled order. Its answers come from earlier writing, upload or drawing rounds without points (a round a vote uses is not offered; the names wait until the last card), and/or from *Answers given before the game*. On each card everyone picks who wrote it from the names of all the scene's writers (never their own); the writer sits that card out and sees "This one is yours". The card closes when its timer ends (per card, 20 seconds to start with) or the host closes it; **Reveal** shows the writer with who guessed right, then the big button is **Next card** until the last card, then **Next**. *Points*: for a right guess (5) and for the writer per player fooled (2). Always played alone.
- **Most likely to…:** a round (*Rounds → Most likely to…*) of statements, one card at a time ("…forget their keys"). *Statements*: one per line in the scene (three examples to start with, up to 50), played in that order, and/or the answers of earlier writing rounds without points, added after them in a shuffled order (those rounds skip their own reveal, so the statements stay a surprise until their card); *Shuffle all statements* mixes everything. On each card everyone picks a player on their phone (never themselves). Timer per card (20 seconds to start with); **Reveal** shows the room's pick (the player with the most votes, or every tied player) with the votes per player, then **Next card** until the last card. *Points*: for everyone who voted for the room's pick (3). Always played alone.
- **Quiz about a player:** a round (*Rounds → Quiz about a player*) that turns answers players gave about themselves into quiz cards, one at a time in a shuffled order. Its answers come from earlier writing rounds without points (one that a vote or Who wrote this? uses is not offered) and/or from *Answers given before the game* (the same upload, library spreadsheets and *Spreadsheet of answers* as Who wrote this?). Each card says *About {name}* with the round's question (or the file's column), and shows that person's own answer mixed with other people's answers to the same question (*Options per card*: 4 to start with, 2 to 6; an answer with no other answer to mix with is left out). Everyone else picks one; the person sits the card out and sees their own answer. Timer per card, **Reveal** marks the right answer with how many picked each, then **Next card** until the last card. *Points*: for the right pick (5) and for the person per player who knew it (2); someone from the file who is not in the room earns nothing. Always played alone.
- **Answers given before the game:** for a Who wrote this? with *Answers given before the game*, the host uploads a CSV or Excel (.xlsx) file in **Room settings → Host tools** (the lobby's checklist says whether it is uploaded and opens it). The first row names the columns: a name column (called Name, else the first), then one column per question; each filled cell is a card (at most 300 answers; up to 100 cards per scene, picked at random). A Google Forms or Microsoft Forms export works as it is; timestamp and e-mail columns are left out. The panel shows an example and offers it as a file. Names are matched to the players when the scene starts (case and accents do not matter; a first name is enough when only one player has it); someone not in the room is still a card and a name to pick, and fooling points only go to players. The host sees the names and questions, never the answers. Every uploaded file is kept in the media library (as a spreadsheet of answers); **From the library** picks one of those instead of uploading. In the editor, the scene's *Spreadsheet of answers* attaches one from the library (*Choose*; upload a CSV or Excel file there): rooms start with it, and the host's own upload or pick replaces it in that room. After a Who wrote this? round's last card, its results (each card with its question, answer, writer, how many guessed right, and whom each player guessed) are saved to the media library as an Excel file named after the game and the day.
- **Show answers:** a scene (*Between rounds → Show answers*) that brings back the answers of one or more earlier writing, upload, drawing or quiz rounds. *Show them*: one at a time (the host's big button is **Next answer** until the last card, then **Next**) or all at once. *Who wrote each*: the host shows each name (cards say *Who wrote this?* until the host taps **Show name**), always shown, or never shown. The host's list under the screen has every card with **Show**, **Show name** and **Skip** (a skipped card leaves every screen; **Bring back** returns it). Before a vote on the same answers, names must stay hidden. On a game with party choices, a round that was not played adds nothing.
- **Show-only scenes:** a cutscene (text, optionally a picture, video or song) and a scoreboard. Scoreboards show places, movement and the last round's points; a team scoreboard is a column per team.
- **Party choices (routes):** the players, the captains or the host pick one of several routes, which can join again; ties and empty votes follow the game's rules and the host can always choose.
- **Wheel of fortune:** a scene type of its own (or spun by the host on chosen scenes); before the spin the shared screen shows the wheel standing still under the title. After the spin the wheel and its result stay on every screen until the host taps **Close the wheel** (or goes on); then the result stays in a corner of the shared screen. Long entries wrap onto more lines on the wheel instead of being cut off. *Test spin…* in the editor.
- **Teams:** a game is everyone-for-themselves unless it has a **Pick teams** scene: a number of teams or exact sizes, made at random, by the host, by the players or **By skill** (the host can rebalance with revealed scores). *Team names* name them (empty: Red, Blue…). The host picks any colour per team; with *Team colours chosen by: Teams and host* a team picks one of twelve on its phones. With *Team names chosen by: Teams and host* a team types its own name on its phones while teams are made (its captain when it has one, else anyone in it); the host can rename any team in its column. In the room each team is a coloured column: the host taps or drags players, makes captains, adds teams (up to 12), shuffles and starts. A phone that picks its own team sees each team as one big button in the team's colour. When the host starts, everyone sees *These are the teams*: every team with its players on the shared screen, and on a phone “You're on team …” in the team's colour (a round that makes its own teams shows it for a few seconds as it starts). With *Later scenes play in these teams* (on for new Pick teams scenes) every later scene plays in these teams, only the captains answering when the scene has captains, unless its *Who plays* says *Alone*; older games keep choosing *Who plays* per round. A round can also have its own split (2v2, 1v3, 1 vs everyone…), always confirmed by the host. Points go to the team, each member or both. Scenes played in teams show a team badge on their flow card and in the Scene editor's list, and *Played in teams* next to their type in the panel. A new Drive the bus or Pass the pencil scene plays in the game's teams (in a game without teams: teams of two for that round); Drive the bus can also be played alone.
- **End teams** (*Back to playing alone*): comes with every new Pick teams scene, not connected; connect it where the teams should end. After it, scenes are played alone again (team scores stay). Left unconnected (the card says *Not connected yet*), the teams last to the end.
- **Captains:** *Assigned* (the host picks, otherwise random) or *Elected* (teammates vote on their phones; the host's pick wins, then the most votes, a tie is drawn). Captains can answer for their team. Draw the Graph, Heads or Tails, Roulette and Undercover are always played alone.
- **Team scores when teams are made again:** *Start from zero*, *Keep each team's score*, *Add up the members' scores*, *Share out the old team scores* or *The host types the scores*. Every screen shows *Starts with … points*; players' own scores never change.
- **Awards show** at the end, configured by the author: statistics, best in one scene, the wooden spoon, and **Winning team** (`teamWinner`). On the shared screen (which shows a podium for the winner) the awards move on by themselves, 6 seconds each unless the game says otherwise (Game settings → Awards: *Awards move on by themselves*, *Seconds per award*). Once the game is over the host has the awards under the screen: back and on, *Move on by itself* and the seconds per award; the shared screen follows. Phones swipe or step through on their own.
- **Scene media:** a quiz, writing, upload, drawing or challenge round and a cutscene can show a picture, video or song (section 7).

## 6. Minigames and duels

Minigames play on the phones, each with settings, points by place (ties share) and team play including one against the rest. Results are checked against the server clock and each phone's measured network delay; pausing restarts a running minigame with a fresh countdown. A **Minigame draw** picks and plays one minigame in the scene (**with routes** gives each result its own continuation). Phones without a shared screen show what they need themselves (the dots, the coin, the roulette spin, the other players' progress), and every phone shows everyone's places at the results.

- **Reaction duel, Tap race** (live race bars), **Stop the clock** (no time-left badge) and **Lucky doors** (shuffled or fixed).
- **Step games** (Lucky doors, Drive the bus, Left or right): in a team round a team chooses by anyone tapping, a team vote (a tie goes to the captain or a random pick) or the captain.
- **Drive the bus:** teams (or, with *Who plays: Solo*, each player alone) guess red or black, higher or lower, inside or outside, then the suit; a wrong guess costs the team that round's sips. Three different suits unlock **Rainbow** (the *Rainbow rule* switches it off).
- **Left or right:** everyone picks in secret; the majority wins.
- **Perfect circle** and **Pass the pencil** (teams take turns on one picture, shown live, then vote; an animation mode has private prompts, frames and a guessing round).
- **Speed run** (the stock route or your own obstacle grid), **Clap the beat** (tap the lit cues or use the microphone locally), **Creature duel** (one creature or teams of three).
- **Cut the Line** and **Match the Angle:** the same random target for everyone, an unmarked bar or ray in tenths, 20 seconds; closest wins.
- **Count the Dots:** the same pattern on every screen for *Dot viewing time* (5 s), then *Guessing time* (15 s); a fixed count or a random range (standard 50–500); closest guess wins, earliest breaks ties.
- **Heads or Tails:** pick a side in secret; the coin flips when guesses close or when the host taps **Flip the coin**.
- **Roulette:** one European table everywhere (hosted round, arcade, phone side game). Bets on a number, colour, odd/even, halves, dozens or columns (35 to 1, 2 to 1, 1 to 1). In a hosted round players bet their own points up to their score or the minimum stake (100), or make one free pick.
- **Brick Rally:** a brick breaker on 32 × 24 maps; tough bricks take 2–9 hits; Split Ball and Wide Paddle bricks; the **oudje** preset spells "Menno is oud!". Solo in the arcade, as a race in a lobby or scene (the fastest verified clear wins), or as a challenge. Lives are unlimited unless set.
- **Draw the Graph:** players continue the same partial chart; at the reveal every guess draws against the real line (the host can replay, pause or show all lines); lowest average error wins. Charts come from the game's **Graph library**, an [Our World in Data link, CSV or pasted data](../product/graph-data-sources.md), or typed values; preview and practise before saving.
- **Galgje (Hangman):** every player or team guesses the same word letter by letter; **Guess the word** names the whole word (a wrong guess costs a life). Fewest wrong guesses wins. Your own words or built-in words in English, Dutch, German or Romanian.
- **Undercover / Mr. White** (3+ players): most share a word, undercover players have a similar one, Mr. White (from 5 players) none. Clues out loud, then a vote; a tie gets one re-vote. A voted-out Mr. White may guess the word. Own pairs or built-in pairs in four languages.
- **Duels:** a head-to-head scene puts two players (random or picked by the host) against each other while everyone else bets on the winner: a contest the host decides, rock paper scissors, tic-tac-toe, chess (rules from chess.js on the server), creature duel or 8-ball pool. Winner, runner-up and right bets are paid automatically.
- **8-ball pool** (scene picker: Head-to-head duel; also a challenge and in Tryout): drag to aim or tap a spot, the ridged wheel for fine aim, pull the cue on the power bar (or **Shoot**), spin, aim assist, a ghost ball, *Swap* sides, landscape and **Rotate table**. The other phones, host and TV see the aim live (never stored). *Configure 8-ball pool* has Match (matchmaking, match time, time per shot), Table (cloth colour, starting side and line, ball behaviour) and Points; **Team vs team** draws one player from each of two teams. Standard rules: open table after the break, first legal pot assigns solids or stripes, ball in hand behind the line after a foul, the 8 in the pocket opposite your last ball.

Players' how-to-play texts can be reworded per game in Look & feel → Texts → Minigames. The [minigame playtest checklist](../product/minigame-playtest.md) is the tuning queue; the [game catalog](../product/game-catalog.md) lists what exists and what could be added.

## 7. Pictures, video and music

- **Media library** (**p.** menu, or a scene's *Picture, video or song* and *Music*): shared by the owner and editors. Upload a PNG, JPEG, WebP or GIF (10 MB), an MP4, WebM or MOV (80 MB) or an MP3, M4A, Ogg, WAV or FLAC (25 MB), 4 GB in all. *Spreadsheets* holds answers given before a game (a CSV or Excel file of 2 MB at most, read when it is uploaded) and Who wrote this? results; a spreadsheet is never a scene's media, and only the owner and editors can download one (**Download**). Filter by game; each file says which games use it, and a file a draft or latest published version uses can't be removed. Each file can have a **credit**; the shared screen names a song with its credit when it starts.
- **In a scene:** crop a picture or cut a video or song for it; set placement, size, a description for screen readers and a caption. Pictures show everywhere; a video or song plays on the shared screen only (or the host's screen without one), with a Play button when the browser wants a tap. The host has *Play*, *Pause* and *From the start*. Files play as uploaded, so keep them small. A song can show its waveform (**Show waveform**).
- **YouTube:** *Add media → Add YouTube video* with an optional start and stop; it plays in YouTube's player on the shared screen (**Open on YouTube** when it can't be embedded).
- **Background music** (Game settings → Music): a playlist from the lobby on, optionally shuffled with fades. Each scene keeps it, plays its own song, plays quieter or is silent; under a scene's video or song it ducks by itself. In the room: the host's **Music** tab (and *Change* on the lobby's music check) shows the song playing now with its place, stop, back, play or pause, next and restart, the volume (60 %), and the game playlist, each song with **Play now**; *Start the music* shows when the browser blocks sound. *Autoplay lobby music* is on by default.
- **Import from YouTube** (Music → Add a song): audio you may use, saved as MP3 (public videos up to 20 minutes; a repeat import reuses the track). **Trim** any library song and **Save MP3 copy**. This needs FFmpeg with libmp3lame and a current yt-dlp on the server (looked for in `.local/tools/audio/`, then on the PATH).
- **Advanced mix:** a waveform player to set clip start and end, fades and curves; arrange the playlist or a scene song's tracks on a timeline with lanes and crossfades; preview the clip, ending or mix. The host can adjust levels for the current scene.
- **Round sounds** (Game settings → Room settings, or the host's Room settings): the countdown, round-end, reveal and winner sounds, chosen, uploaded, trimmed or muted (ticks up to 1 second, other cues 6).
- **Standard songs:** `npm run music:defaults` (once per server, after a build) downloads four free songs (Kevin MacLeod, CC BY 4.0; Gichco, public domain), checked by SHA-256 and never kept in the repository; *Use the standard songs* puts them on the playlist. Spotify can't be used (its terms forbid games); play it yourself and switch *Music plays* off.
- Old answer pictures, videos and drawings are deleted after `MEDIA_RETENTION_DAYS` (14) once a room is over; library files are never cleaned up by themselves.

## 8. Arcade

Minigames and head-to-head games with friends, without a host or a game: **Arcade** on the start page (`/?arcade`). It wears the join screen's look.

1. Type your name (a signed-in phone plays as that person) and **Open a lobby**: you are its *leader*. Optionally set a **Lobby password**.
2. Invite with the link or QR (**Invite players**), or others tap **Join** under *Open lobbies*.
3. **Lobby settings** locks the lobby (members can always come back), sets the password or leaves.
4. The leader picks a game (**Minigames** or **Head-to-head**), **Alone** or **In teams**, and its **Game settings**; the others see the choice read-only. **Play** sends every phone into the round. Drive the bus and Pass the pencil need teams; a duel picks two players and everyone else votes for the winner.
5. The leader runs the round from their phone and can **Set up shared screen** for games that use one.
6. Back in the lobby: the last rounds' top three (swipe back through up to 20) and the lobby's total.

The arcade page has all-time leaderboards (people with a personal key only). If the leader leaves for 45 seconds, the longest-present player leads. An empty lobby closes after 15 minutes. Limits: 40 open lobbies, 24 players a lobby, 10 new lobbies a minute per address. Like hosting, the arcade runs in the test version only, never in production.

## 9. Admin

The owner's menu (top right; `/?admin`). The admin menu is the owner's alone.

### People, keys and roles

- **People** (`/?admin=people`): add a person (tick **Can edit games** for helpers); their personal key (like `K7QM-4XPT-9RWD`), link and QR appear. On their phone: **Have a personal key? Sign in**, or open the link. From then on that phone joins as them, with their character and chips; a second phone of the same person continues the same seat; **Not …?** signs out.
- A person's page shows their stats (games, wins, top 3, points, answers, minigames, challenges and their main rival, arcade, side games, chips, favourite and last game, each with a rank), **Share key**, **New key** (the old one stops working), **Sign out phones**, **Rename** and **Remove** (history stays).
- **Groups:** add people to groups (up to 500 each); in a room, *Add people…* ticks a whole group.
- **Leaderboard:** titles with the top three each (Champion, Brainiac, Confidently wrong, Sharpshooter, Never misses a party, Arcade king, Duel master, High roller) and a sortable table. Every people list pages 50 at a time and searches on the server, ignoring capitals and accents. Stats count finished real games only.
- **Roles** (Admin → Roles): **Editor** and **Viewer** to start with, changeable, plus your own (for example a *Quizmaster* who may host). App permissions: make games, see and edit every game, manage the media library, test bench and tryout, host real rooms. Game permissions on a shared game: look, change, publish, versions, rehearse, copy, share, remove. A game's maker may always do everything. Changes take effect at once. The server checks every permission on every request.
- **Keys** work like a password you can look up: give one only to its person and make a new one if it got out. The server checks keys by hash and stores them encrypted with a key derived from `ROOM_TOKEN_SECRET` (the database alone doesn't reveal them; changing the secret makes them unviewable but still valid). Typing keys is limited to 20 tries a minute per address (behind a Cloudflare tunnel set `TRUST_CLOUDFLARE_LOCAL=true`). A phone's sign-in belongs to one address. Guests still join by typing a name.

### Feedback

Testers tap **Feedback** (the right edge, or the top bar), choose *Something is broken*, *Idea or wish* or *Minigame idea*, and can **Point at something** (up to five things), add a name, and attach one picture (2 MB) or clip (5 MB). **Owner → Feedback reports**: filter, search, change status or kind, write a note, delete, **Mark N as done**, and **Copy as text**, which includes each pointed-at thing's file and line in the code. A report never keeps what was typed into the game or anything after `#` in an address. The file and line come from the build (`apps/web/tooling/source-tags.ts`; `PARTY_SOURCE_TAGS=off npm run build` leaves them out). Limits: 30 reports a minute and 200 an hour per address, at most 5000 unhandled.

### Device logs

Phones and screens keep a short log (taps, requests and room commands with their answers and timing, connection changes, script errors). When something goes wrong the device sends it a few seconds later (at most once a minute); when a game ends every device sends its log with figures; the server keeps its own unexpected errors too. **Owner → Device logs** (`/?admin=logs`): *Problems*, *Finished games* or *Everything*, search by room code, player, error code or request id, open a log for its timeline, and **Copy as text**. A log never holds typed text, field values, keys, tokens, cookies or anything after `?` or `#`; ids are cut to 8 characters. Logs are kept 7 days (at most 20 000).

### Live rooms, storage, health, chips and the join screen

- **Live rooms:** every open room, with *Open as host* and *Close room*.
- **Storage:** free disk space and what the server keeps, with *Clean up now*.
- **Action log:** what you and the editors changed, newest first.
- **Health:** database, room updates, errors, disk and memory, each OK, worth a look or a problem. Retry room updates that stopped retrying, clear old undelivered updates of finished rooms, or mark problem reports as reviewed.
- **Chips & packs:** starting chips and which pack sets exist.
- **Join screen:** the site-wide look of the join screen and arcade.
- **GIFs (KLIPY):** the API keys for the phones' GIF picker (kept on the server).

## 10. Where to try or play a game

| What you want to do | Where to go |
| --- | --- |
| Quickly play or replay a stock minigame, or practise 8-ball | **Host menu → Minigame Tryout**: the test bench with virtual phones, **Play selected** or **Replay**; 8-ball has **Free play** on one phone. |
| Test a draft with its own settings and flow | **Editor → Rehearse**: from the start, the selected scene, or the test bench. |
| Check one scene while editing | **Scene editor → Try this scene** (T). |
| Play with friends outside a hosted game | **Start page → Arcade**. |
| Challenge a player in a running room | **Phone menu → Challenge**. |
