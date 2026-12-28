# New features from the redesign (to build later)

Things the redesign shows that the app doesn’t do yet, or does differently. Screen numbers match the screen map. “Check” = it may partly exist already; compare with the app before building.

## Players and phones

- **Chat: pictures and GIFs (21).** Photo and GIF buttons in the chat composer (no video). GIFs from KLIPY (search, Stickers, Trending, “Powered by KLIPY”; needs a free API key). Nothing is kept after the room closes. Tap a picture to open it: **Download** and Report. The host can remove any picture.
- **Recent reactions (19, 21).** Your last used reactions come first, in the React sheet and in the row on “Eyes on the screen”, with ••• for all.
- **Dock always at the bottom (21).** During a round, a slim bar (Menu, React, 🚬 Break); between rounds, the full bar. Break uses the game’s break icon.
- **Phone settings (21).** Vibrate and Bigger text, next to Sound and Effects. Check.
- **Join screen (06).** Code entered in boxes (KX7-Q2M style). After a QR link or a valid code, show the room’s name, host and player count before joining.
- **Your result first (20).** After a reveal the phone shows your verdict, points, place and movement (↑1) big; everyone’s points folded below. Your own row pinned at the bottom of the scores.
- **Profile pictures everywhere.** Use the player’s look/photo instead of coloured dots (answered rows, seats, scoreboards).

## Host

- **Undo toasts.** Host actions that can be undone (remove player, close answers…) show an Undo toast for 6 s instead of a confirm.
- **Room settings in 6 tabs (16).** During the game, Sounds & music, Host tools, While waiting, Joining & invite, This room.
- **Clip problems (19).** If a video can’t play: Try again or Skip to the question on the host phone; the screen says “One moment”. Check.
- **Shared screen reconnecting (11).** Keeps the room code and QR visible while it reconnects.
- **Growing rooms (15, 17, 20).** No player limit: seats shrink in steps, then a name wall “and N more”; host list gets search and filters after 12; scoreboards go to 2 columns then “and N more”.

## Side games

- **Mode colours and filters (15).** Solo (teal), Against someone (orange), With chips (yellow) on tags and filter chips. 3 personal quick picks (last or most played) + “All N games”.

## Editor and admin

- **Simple editor (34).** The same editor with fewer choices for less technical people: templates, plain words, advanced options behind “More options”. Switched on per person in **Admin: people (31)**.
- **Patch notes (09).** Area tags (Editor, Host, Players, Games) as filters, search, and “New since your last visit”.
- **Every Add shows its result (01–05).** Check each add button matches the boards.

## Formats (keep the same everywhere)

- Room code: 6 characters, shown as KX7-Q2M.
- Personal key: 12 characters, K7QM-4XPT-9RWD.

## Minigames (22, 23)

- **Scrambled arrows (Speed run).** Option: the arrow buttons sit in a shuffled order per player. Check.
- **Real roulette.** European wheel (0–36, green 0) on the screen with the last numbers; on the phone a real table: number grid, dozens, red/black, odd/even, 1–18/19–36, chip sizes, undo last chip.
- **Drive the bus, all 4 cards.** Red/black → higher/lower → inside/outside → suit, with Rainbow when the first three are different suits.
- **Pass the pencil tools.** Brush sizes, eraser, undo, clear, all 16 colours.
- **Team rounds for every minigame.** Team banner on phones; team race and team podium on the screen; shared moves by anyone, vote or captain (doors vote shown).
- **Game kit.** Every new minigame follows the kit on page 22.
- **Roulette: your own chip amount.** A 5th chip (✎) where the player types any amount from 1 to their points; it stays as their own chip.
- **Any minigame alone or as a challenge (no Brick Rally special case).** Today the app has a Brick Rally-only solo button on the arcade home, Brick Rally as its own side game, and Brick Rally as the only minigame you can challenge someone to. Make it generic: Arcade home → “Play alone” opens the game picker and runs any of the 19 minigames just for you (best results still count); side games list “Minigames · 19” (solo or against someone); the challenge picker gets “Minigame…” next to the head-to-head games (same game, both play, best result wins).
- **Simple editor details (34).** Parts in a plain list (no routes), 9 pre-filled templates, only question/answers/time up front, “More options” for points/picture/music/notes, one “Start a room” button (publish + open). Parts that use full-editor features show read-only. Turning it on/off is logged in the action log.
- **Test bench without a 4-phone cap (29).** Keep adding phones; past 4 the phones column scrolls.
- **Admin sidebar (31–33).** One sidebar grouped People / Content / System with counts that need attention (open reports, health warnings), replacing the long owner-bar list.
- **Lucide icons everywhere.** Swap the Font Awesome solid icons (presentation/icons.tsx) and every emoji used as an icon for Lucide outline icons. Emoji only for content (reactions, chat, cards).
- **Minigame covers (32).** Each of the 24 games gets a 16:10 cover: a default made from its colour and icon, or a picture the owner uploads in Admin › Minigames (drop or choose a file, drag to pick what stays in view, Use default cover). Shown in game pickers, open lobbies, round headers and the shared-screen intro.
- **Guides (38).** The in-app manual as a fifth part of Help & shortcuts: 10 chapters, search, topics as short numbered steps with “Show me” (dims the app and pulses a ring around the target, with a bubble), drawn pictures made from the app’s tokens.
- **Music family (36).** Music & sounds page, the scene’s Music tab (Background / Its own song / Quieter / Silence), library picker and media library share one set of parts (song row, art square, ▶, “Plays” choice, moment chip). Any song or sound can be “one at random from a folder”, picked once per room; every library folder with audio is a sound set.
- **One mixer everywhere (16, 36).** The track sequence becomes the single mixer used in the host’s Music tab, the editor’s Music tab, the game playlist and sound trimming. New on top of today’s timeline: per-track volume, Mute and Solo; volume lines with any number of points (+ adds one at the playhead, − removes the selected one) instead of only a fade-in and fade-out; scene moments (Question starts, Reveal…) as markers on the timeline.
- **33 new minigames (35).** Claim the Grid, Spot the Difference, Stack Attack, Codebreaker (team vs team), Control Room, Picture Telephone, Bluff Builder, Secret Auction, Share or Snatch, Split it Evenly, Shadow Match, Match the Photo, Take One or Two, Risky Switches, Perfect Swing, Last Second Stop, Jump Rope, Follow the Signal, Count the Crowd, Memory Grid, Match the Face, Trace the Line, Five Letters, Slice It, Flap, Build Your Meme, Code the Robot, Creature Quest (side game), Roll the Ball, Runner, Kart Dash, Paint the Map, plus a “host types the word” option on Hangman. Rules, modes and editor settings per game are on page 35.
- **Showing off what players made (41).** Pictures, GIFs, videos and drawings on the shared screen one by one (who made it, caption, reactions floating up, videos play once and skip after 8 s if they won’t load) or all at once as a wall with medals; voting on pictures without names until the vote ends; on phones “On screen now” for your own entry; the gallery page with filter chips, a lightbox with a filmstrip, and Download all as a ZIP made in the browser.
- **Where in the world? (42).** A map-guess minigame: a globe that becomes a street map as you zoom (Globe / Flat map switch on the phone; the host picks the shared screen’s view), pins hidden until time’s up, a fly-over reveal with curved flight paths, points that halve every N km. Answers can be a spot or a whole city, region or country (inside = spot on, outside measured to the edge). Built on MapLibre GL JS + OpenStreetMap tiles, outlines from Overture Maps; later variants (place names, flags, clues that get easier, several pins, duel) reuse the same pin, map and points.
- **Places for map rounds (43, 46).** Several places in one scene, picked by hand, from packs, by surprise or from players’ own photos.
- **Eight more map games (44, 45).** Street view, whose flag, whose shape, which way, neighbours, hot and cold, paint it, where and how many; with fog of war (radius is a setting), coastlines only or a blind map.
- **Territory (44, 46, 48).** Teams win countries during the whole game; taking another team’s country is a battle with questions about that country until one team is better.
- **The map follows the game’s style (47).** Sea, land, borders and glow come from the style, or are picked in Look › Map.
- **Map rounds that keep going (48).** Big groups, late joiners, no pin, no connection, and swap or skip a place as the host.
- **Map games in the arcade (49).** Photo, map and answer on your own phone without a host, Territory as one game of ten turns, a country duel, and perhaps Today’s five: the same five places a day for everyone.
- **More room for the game on phones (50).** No bar at the bottom during the game: Menu and React sit in the line at the top, with your last six reactions one tap away and your team's letter in teams.
- **One sheet for every phone menu (51).** Scores and Chat big with what's new, the rest as a list; Teams tab, team chat, private replies, everything about this phone in one place.
- **Blackjack with split and double (52).** Holland Casino rules: no hidden dealer card, double on 9, 10 or 11, split up to four hands.
- **Slot odds (52).** What every line pays and how often it comes, worked out from the game's own weights.
- **Matches in one frame (52).** You, the score and the other on one line, chat, one end screen with replay and rematch, also for Brick Rally.
- **Your answer is in, and your result (53).** Your own answer stays, you see who has answered, and every result has the same order with your place and the gap to the next player.
- **Draw together (54).** A team draws on one square paper, everyone live in their own equal part; one still drawing, or up to five scenes that move. The other team guesses, the team that drew bets on it, the host decides: Not it, Close or Got it. Own ideas in the editor and the room.
- **Dropdowns with search (55).** One dropdown for the whole app; in Places the world as small maps, countries with flags and how many places each one has.
- **Getting ready (56).** In the lobby a thin ring around each player's face fills while the phone gets the map; the host sees “3 of 4 phones ready” and can start any time.
- **How it works as a poster and three steps (58).** The shared screen shows a poster for 3 seconds, then three moving steps; every way to play the map has its own. New before a duel’s betting and once for Territory. The long text is on the host’s screen to read out.
- **Choose and set up a minigame (67).** A wall of pictures instead of pages of boxes; then the real shared screen and phone, with one button per setting under them.
- **The phone while playing (68).** Every minigame has one thing to do, as big as it can be, and one button that says what happens.
- **Lines to help in the fog of war (69).** The equator, 30 and 60 degrees and the poles over the fog, with a scale on the phone; the blind map gets the names. On as the standard, also in games that exist.
- **Quiz board (70).** A new kind of scene: pick a square, buzz first, answer out loud, the host decides. Solo or in teams, power-ups under squares, everybody answers, a last question to bet on.
- **Jeopardy in the arcade.** Open a lobby, fill in or pick a saved board, show it on a TV and let people join, also halfway, without making a game first. The leader is the quizmaster.
- **Set up a scene step by step (71).** A new scene opens as two to five steps, one thing at a time, next to the real screen that fills up while you type. Nothing is required; *Always go through the steps* turns it off.
- **The line under a scene (72).** The scene and what stands around it as stops on a line. A stop grows into a small picture of the real screen; the + opens a row of pictures and the one you pick drops onto the line.
- **A calm scene screen (73).** One list instead of tabs: what is changed most open on top, then a line per setting with what it is now, and one More button for everything else.
