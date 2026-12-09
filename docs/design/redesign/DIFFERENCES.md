# Where the app differs from the boards

Every place a built screen was left different from its board on purpose, with the reason. Nothing here is a fault to fix by itself: it is a list to look through and decide on. Things that are simply not built yet, and the decisions still open, are in [OPEN_POINTS.md](OPEN_POINTS.md).

When a difference is taken away (the app is made to match, or the board changes), remove its line here.

Reasons used below:
- **Style**: the look of a game belongs to its style (BUILD_PLAN rule one), so the board's value is not forced on every game.
- **Game's text**: the words are a text of the game that an author may have changed.
- **No data**: the game does not have what the board shows.
- **App behaviour**: the app does something the board does not draw, and removing it would take a feature away.

## Everywhere

| Where | The board | The app | Why |
|---|---|---|---|
| Phones in a room | A phone status bar (9:41) on top | None | It is the phone's own bar, not part of the page. |
| Phones in a round or at a result | No dock | The dock stays at the bottom | DESIGN.md §8: the dock is always there (board DockRound draws it). |
| Studio look | Amber `#D97706`, green `#059669`, teal `#0891B2` answers | One step darker (`#b45309`, `#047857`, `#0e7490`) | White text on the board's colours is 3.2–3.8 : 1; the style test asks 4.5 : 1. |
| Studio look | A radial glow in the top right corner | A diagonal gradient from the glow colour | The app's backgrounds have no corner glow. |
| Studio look | Sixth answer shape is a hexagon; eight shapes | The app's bolt; six shapes, then they repeat | The app's mark drawings have no hexagon, half circle or bar. |
| Phone, your result | A green `#059669` or red `#E11D48` circle with a white mark | The style's own *success* and *danger* colours (Studio has the boards' two), the mark in the style's background colour | Style: found on 9 Dec in the 15 built-in styles, where every style showed the same green and red. |
| Shared screen and phones | Plain coloured dots with an initial for players | The players' own characters or pictures | FEATURES.md: profile pictures everywhere. |

## 01 Editor shell · 02 Flow

| Where | The board | The app | Why |
|---|---|---|---|
| Flow map | Smaller cards, curved arrows | Cards 202 wide, straight-cornered arrows | Saved maps keep their positions. |
| Flow panel › Points | A select “1000 · faster answers earn more” | A number | The app has no speed scoring setting there. |
| Add scene picker | An icon tile for a minigame; *Recently used* always | The game's real cover; *Recently used* only once something was added | App behaviour. |
| Scene menu | *Delete scene* | *Delete scene…* | It asks first, and the dots say so. |
| Replace scene type | 9 tiles | 16 tiles | One per real scene type. |
| Phone · scene sheet | Four quick rows, only ••• | The laptop panel's body and a ✕ | App behaviour: every setting stays in reach on a phone; ✕ is the way out for the keyboard and screen readers. |
| Phone · Add a scene from the top | “Goes after …” | No line | App behaviour: a scene added from the top is not connected to one. |
| Route group | One card with name and colour | *Rename group* and *Group colour* from the group's menu | App behaviour: the menu was already there; a hex field is the colour picker's *Custom*. |
| Empty game | No bar at the bottom | Zoom, Tidy up, Tips and History stay | The bar belongs to the editor, not to the map's content. |

## 03 Scene editor · 34 Simple editor

| Where | The board | The app | Why |
|---|---|---|---|
| Stage | Only the dashed *Add an image, GIF or video* | The panel keeps its own *Add media* too | The panel's button is the keyboard's way to it. |
| Stage, kind of round | The kicker right over the question | Top centre of the stage | The question can be moved by hand; the kicker has a fixed place. |
| Simple editor templates | Ninth template *Guess the number* | *Put in order* | No data: the app has no number round. |
| Media library | Durations on song and video tiles (“0:45”), “from YouTube”, “standard” | The kind and the size; a *GIF* badge | No data: the library does not keep a file's length or where it came from. |
| Media library | A drawing on every tile | The picture itself; songs and videos on a coloured tile with an icon | App behaviour: you see the file. |
| Media library › drop row | *Upload a file* only | Also *Add YouTube video* (a scene) and the switch *Place pictures freely on the slide* | App behaviour: a scene can show a YouTube clip, and a picture can go on the slide by hand. |
| Media library › details | *Use this*, *Remove from the library* | Also *Audio player*, *Crop* / *Cut clip* and *Trim* for the chosen file | App behaviour: these were on every row before. |
| Media library › *Used in* | “Music Mayhem · question 4” | The games that use the file | No data: the library knows the games, not the scenes. |
| Media library on a phone | *Cancel* as words; no search | ✕; a search field under the chips | No underlined or word-only buttons (owner's rule); search is how a long library is used on a phone. |
| Try this scene | *Restart* and “3 sample players answer too” in the foot; ‹ Question 4 of 8 › steps through the game | *Restart* under the answer on the phone; no sample players; the arrows step through the scene's parts | No data: practice has no sample players; a scene with one part has nothing to step through. |
| Try this scene › minigame | Both devices | One device at a time (it starts at once) | App behaviour: a minigame's shared screen is a live view of its own. |
| Languages › Add a language | French, Spanish, Italian… | The app's four languages | No data: phones, texts and translations exist for English, Dutch, German and Romanian only. |
| Languages | No way to remove a language | A red ✕ next to *Export for a translator* | App behaviour: a language added by mistake can be taken out. |
| Trim a song › Name | *Name* | *Track name* | The field's existing name (the YouTube import uses the same). |
| Obstacle course | 9 × 9 | 7 × 5 | No data: Speed run's course is 7 × 5 everywhere. |
| Edit map | Six rows of wide bricks; three brushes | 32 × 24 tiles; *Split ball* and *Wide paddle* too | No data / App behaviour: Brick Rally's maps are that size and have those tiles. |
| Configure 8-ball pool › Table | Ball behaviour, start position, match time | Cloth colour, starting side and line, ball behaviour | App behaviour: the settings 8-ball has. |
| Try this scene on a phone | The round fills the page, the shared screen small on top | The phone frame with the Phone model picker, *Shared screen · Phone* to switch | AGENTS.md: every phone preview shows the Phone model picker and keeps the model's size. |

## 04 Look & feel · 05 Editor dialogs

| Where | The board | The app | Why |
|---|---|---|---|
| Preview moments | Four | Six (also *Joining* and *Answer saved*) | App behaviour: both have their own texts and animation. |
| Style | No JSON | A “Game style JSON” fold at the end | App behaviour (copying a style between games). |
| Timer | No preview | A small timer preview with *Play preview* | App behaviour. |
| Shapes & background | *Starlight* is a background | Background (Glow, Gradient, Plain, Dots, Stripes, Grid) and *Background motion* (Off, Starlight, Light lines) apart | App behaviour: motion can be put on any background. |
| Answer marks | Shapes · A B C · Your own · None | Also *1 2 3* | App behaviour. |
| Timer › The clock | Runs out · Clockwise · Counter-clockwise | Clockwise · Counter-clockwise, and *Show countdown numbers* as a switch | No data: the app's timer has a turn and a numbers setting, nothing for “runs out”. |
| Texts | No language choice | *Text language* above the texts | App behaviour: the texts can be written per language. |
| Look on a phone | Each part's value in words (“Easy to read”, “14 px · glow”) | The style's name; other parts “N changed here” or “Standard” | No data: a part has no one-line description. |
| Look & feel | One *Remove all look changes here* (left) | Also one at the end of the part (clears this layer) | App behaviour: the left one makes scenes follow the game; the panel's one undoes the changes of the part's layer. |
| p. menu | One *Library* row | *Media library* and *Graph library* | App behaviour: two different libraries; one row would hide one. |
| Game settings › Reactions & sounds | A grip per sound; each sound's length | No grip, no length | App behaviour / No data: the soundboard has no order setting; sounds do not carry their length. |
| End awards › Add an award | *Make your own award…* | Only the built-in kinds | No data: a game file has no awards of your own. |
| Versions | A *PUBLISHED* chip; “7 of 20” | No chip; the limit is 60 | No data: a version does not know it was published; 60 is the server's limit. |
| Copy or export | The short text form in the box; *Download .txt* | The game's exact JSON in the box, *Download .json*; the readable outline as *Download .txt* | The JSON is what Import takes back; the outline is for reading only. |

## 06 Join · 12–14 Host menu

| Where | The board | The app | Why |
|---|---|---|---|
| Join screen | Name counter /20; “hosted by …” | /40; no host name | 40 is the server's limit; no data: the server has no host name. |
| Join screen | No such links | *Sign in as owner* on this computer, *Take over my seat* once the room is known | App behaviour: the canvas has no way in to those screens. |
| Host's own screens (lobby, Room settings, host controls) | The neutral app colours with a white bar | The game's look | Owner's decision (9 Dec 2026): without a shared screen the host's screen is what the room looks at. |
| Import | Four steps, *Import and open* | Five steps, *Import* | The fifth step explains the check; the button opens the editor. |

## 07 Key & seat · 08 Look builder

| Where | The board | The app | Why |
|---|---|---|---|
| Seat page | “Question 6” | “Game in progress” / “In the lobby” | Flows branch, so there is no question number. |
| Seat page | “The host will be asked to approve” | No such note | App behaviour: whether the host is asked is a room setting. |
| Seat page | “Left N min ago” always | Unknown after a server restart | No data: kept in the server's memory. |
| Welcome card, Save as picture | The board's purple | The look's accent | Style. |
| Look builder | The board's simplified character and option names | The app's own character drawing and names | DESIGN.md §9: reuse the app's real visuals. |
| Look builder | No eraser; *Clear* | The eraser at the end of the size row; Undo / *Start over* | App behaviour; *Start over* is a game text. |
| Look builder | Tabs, Cancel and Save normal while a photo is sent | Faded | They cannot be used then. |
| Look builder | Cancel and Save on top | Only *Done* at the bottom where looks apply at once | Nothing to cancel in such rooms. |
| Look builder › Photo | A sample photo | The character, until there is a photo | No data. |
| Look builder on a laptop | — | A 440-wide column over the room | The board is phone only. |

## 15 Lobby phone · 21 Dock · 25 Side games

| Where | The board | The app | Why |
|---|---|---|---|
| Lobby phone | “All 11 games” | The side games the app has | Minigames as side games are not built (OPEN_POINTS.md). |
| Lobby phone | Quick picks from the person's history | From this phone's history; “Not played yet” | No data on the server. |
| Lobby phone | “You're in!” | “You're in, {name}!” | Game's text (a game's own text stays). |
| Game names | “Slots” | “Slot machine” | The app's names. |
| Language sheet | “Language”, flags | “Language on this phone”, no flags | Emoji flags would be UI icons. |
| *Test my microphone* | In a round too | Only in the lobby | App behaviour, as before. |
| *Bigger text* | Questions and answers | The whole round area one size up | One switch for everything on that phone. |
| React | Count line pinned; “React” | Scrolls with the list; the game's title “Send a reaction” | Game's text. |
| React › Recent | Any reaction | The standard ones only, up to 3 | A game's own reactions differ per game. |
| Chat photos | — | 16 a room, 64 MB in all, 3 a minute per player, gone with the chat | Memory limits; photos live with the chat. |
| Side games | Prediction | Not there | The app has no such side game. |
| Side games sheet | “Side games · 6”, chips next to the title | No count; (i) and chips on their own row | Space for the (i). |
| Side game page | Only the chips in the bar | Also (i) and close | The rules and a way out. |

## 15 Lobby (host and shared screen)

| Where | The board | The app | Why |
|---|---|---|---|
| Faces | Coloured circles with an initial | The player's own look | The players made them. |
| Player row | “Phone”, “Test bench”, “captain material” | “Phone”, “Reconnecting…”, “Just joined” (8 s) | The room does not know which phone is on the test bench; captains come with team rounds. |
| ••• menu | Rename, Remove picture, Show code to rejoin, Kick out, Ban | *Rename or new photo* (opens the form), Remove picture, Kick out, Ban | There is no code to rejoin a seat; a new photo needs the form. |
| Host phone | — | *Host phone* picker under the players | It is how a player's phone gets the host's controls; the board has no place for it. |
| Music check | “Quiz bed · upbeat · 60%” | The first song's title and the volume; *Change* opens the music controls | Same facts from the game. |
| Shared screen check | “Living room TV” | “The TV shows the game” | Screens have no names. |
| Phone lobby bar | ••• only | ••• and the gear (Room settings) | As the host's phone during the game (§16). |
| Shared screen | Address `party.example` | The address the phones use | The real address. |

## 16 Host controls

| Where | The board | The app | Why |
|---|---|---|---|
| Room settings › During the game | — | *A tap saves the answer* as a row | A setting the app has; the board has no row for it. |
| Room settings › Reactions | The game's own reactions as chips | The standard reactions as chips | Which reactions are allowed is chosen from the standard set. |
| Room settings › Sounds | Four chips that play the sound | The *Round sounds* list (a sound per moment, ▶ to listen) | Each moment can have its own sound. |
| Room settings › Host tools | *Result cards…* (All at once, I advance, Timed) | Not there | The room has no such setting yet. |
| Room settings › Host tools | *Host phone · Link a phone…* | A picker of the players' phones | That is how a host phone is chosen. |
| Room settings › While waiting | *Private birthday vote* | Not there | No such feature. |
| Room settings › This room | *Close the room when empty after · 30 min* stepper | *Keep this room open* switch | The room's idle time is fixed; the host can only keep it open. |
| Room settings › This room | — | *Host menu* row | The way back to the host menu, which was in this tab before. |
| Running order | Every scene by its name (“Music Mayhem”, “Movie night”) | Cutscenes, scoreboards, party choices and Pick teams by their title; rounds by their kind (“Quiz · 3 questions”), minigames by their game | No data: scenes have no names, and a round's question must not show before it is asked (the host's screen may be what the room looks at). |
| Running order | The whole evening listed | Played and playing scenes, then only what certainly follows; at a party choice “The rest follows the party choice” until it is decided | Flows branch. |
| Head over the screen | “Music Mayhem · question 4 of 8” | “Quiz · question 4 of 8” (the scene's kind, or its title) | No data: scenes have no names. |
| Shared screen in the frame | A drawing of the question | The shared screen itself, drawn at this window's width (960–1440) and scaled; *Show it big* (corner button) fills the window | “Same as the shared screen”; a host whose screen is the one the room sees can still show it big. |
| Colours | Neutral app colours, light or dark | The game's look | Owner's decision (9 Dec 2026), see 06. |
| Next step when revealed | *Show scores first* next to *Next* | Only *Next* | App behaviour: the room has no “scores before the next round” step; a scoreboard is a scene the author places. |
| More menu | *Show scores on screen now* | Not there; *Reopen answers without a time limit*, *Call a break* and *Spin the wheel* are | Same; the others are today's host tools that the board has no place for. |
| Scores tab | “After question 3”, *Give or take points…* | “Scores so far”, *Correct scores* | No data: flows branch, rounds have no number; the button is today's text. |
| Music tab | The song card, volume, *Mixer…*, the playlist | Today's music controls | The mixer is step 6.5 (left for later by the owner). |
| Players tab | ••• per row | ••• opens the player's tools under the row (rename, new photo, remove picture, take out of the room) | App behaviour: the tools a host has today. |
| Top bar | *p.* menu | *p.* menu with Host menu, Shared screen & invite, Players and people, Test with virtual phones, Room settings; the room code opens Shared screen & invite | App behaviour: these were the host panel's icons. |
| Phone, top bar | Pause and ••• | Pause, Room settings (gear) and ••• | Room settings needs a way in on a phone. |

## 17 Question stages

| Where | The board | The app | Why |
|---|---|---|---|
| Phone, saved bar | “Answer saved!” | “Your answer is in!” | Game's text (`answer.saved`). |
| Phone, saved tile | The tick in the tile's colour | A dark tick on white | One rule for every style's colours. |
| Phone, writing | *Send answer* | *Save answer* | Game's text (`answer.submit`). |
| Phone, ordering | *Lock in this order* | *Save answer* | Game's text. |
| Phone, ordering | *Oldest* / *Newest* at the ends | None | No data: the game does not name the ends. |
| Phone, list | A hint line “One answer. 8 options…” | None | It is the board's own note, not a text of the game. |
| Head line | “Question 4 of 8 · Music Mayhem” (the scene's name) | “Question 4 of 8 · <game>”, counting the parts of the scene; the game's title where a scene has one part | Owner's decision (9 Dec): flows branch, so there is no question number for the game; scenes have no names. |
| Clock, shared screen | Always a ring with the seconds | The ring for styles with a ring timer; other styles keep their own timer face in that corner | Style. |
| Clock, phone | Always the time and a bar | A style whose timer is a clock face keeps that clock | Style. |
| Shared screen, ordering | “Put them in order on your phone: oldest first” | “Put them in order on your phone.” | No data. |
| Slides laid out by hand | — | Keep their own arrangement and the room bar, while answering and at the reveal | Existing games must not break. |

## 20 Reveal & results

| Where | The board | The app | Why |
|---|---|---|---|
| Phone, your result | “You were the 2nd fastest (2.4 s)” | Without the seconds | A round's opening time includes its intro, so a time would mislead. |
| Shared screen, reveal | “fastest: Sam, 2.1 s” | “fastest: Sam” | Same. |
| Phone, your result | “310 behind Noor in 4th” | “310 behind Noor” | Kept short; the place is on the scoreboard. |
| Phone, your result | The place card always | Only where the room shows scores | Secret scores stay secret. |
| Phone, your result | *Everyone’s points* | *Points this round* | Game's text (`results.points`). |
| Scoreboard chip | “Scores · after round 4” | The game's title | Flows branch, so rounds have no number. |
| Phone scoreboard | “Scores after round 4” | The scene's own title | Game's text (the scoreboard scene's title). |
| Phone scoreboard | Your row always pinned at the bottom | Ringed in the list; pinned from place 9 on | Up to place 8 it is on the screen anyway. |
| Points this round | A step after every reveal | A scene the author places (*Points this round* in Add scene) | Owner's decision (9 Dec 2026): the author chooses where it goes. |
| Result cards | A line of text under the name (“My boss as a giraffe…”) | None | No data: a drawing or upload has no caption. |
| Result cards | The picture on a white card | Drawings and uploads on white; a written answer on the look's surface, large | A written answer is the card itself. |
| Result cards | “Draw it · results” in the chip | The kind of round and the game's title | Scenes have no names. |
| Team scores | An emoji on every column | Only when the team chose a celebration | No data: teams have no emoji otherwise. |
| Team scores | Nothing top right | “9 players” | Left from the scoreboard's head. |
| Celebration | “Their own sound · 6 s” | No such line | It describes the sound instead of adding to the moment. |
| Celebration | — | Confetti replaces the team's emoji raining down | The design. |
| Wheel | The board's own wheel drawing | The app's wheel (its pointer, slice colours, label direction) | DESIGN.md §9: reuse the app's real game visuals. |
| Wheel | “Next round counts twice. It stays in the corner until then.” | “It stays in the corner until the next spin.” | No data: the game does not know what an entry does. |
| Wheel, phone | — | No wheel on phones any more, only the result | The design (RPhone_wheel). |
| End, shared screen | — | Only the awards and the podium; the list of final scores is on the phones and in the Scores card | The design (RTv_finale). |
| End, award slide | One winner | Several winners side by side, smaller | Ties and team awards exist. |
| End, award slide | The board's own drawings per award | A line icon per rule | The app's icon set. |
| End, phone | Only your own result | The awards follow under it | App behaviour: phones can step through the awards. |
| End, phone | Right answers “11/16”, average time “2.4 s” | Points, place, awards won | No data: the game does not keep those per player. |
| End, phone | *Play again* | *Leave room* | The room has no such step. |
