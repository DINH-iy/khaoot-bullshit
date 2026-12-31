# Where the app differs from the boards

> Boards, sources and check manifests named below for finished pages (`scripts/design/manifests/…`) were removed from the working tree on 22 December 2026; they are in git under the tag `redesign-boards`.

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
| Canvas on a wide window | (Boards drawn at their own size) | The 16:9 canvas keeps its shape, so a wide window leaves space at its sides | The owner chose to leave it (23 Dec); a smaller step strip or a narrower panel would make room. |
| Stage | Only the dashed *Add an image, GIF or video* | The panel keeps its own *Add media* too | The panel's button is the keyboard's way to it. |
| Stage, kind of round | The kicker right over the question | Top centre of the stage | The question can be moved by hand; the kicker has a fixed place. |
| Scene Music tab (MU_scene) › top | Only the tab: the scene's name and “Question · tab Music” | The scene's header, tabs and the mode as a line (*Its own song*) above the tab | The inspector's own header (another screen's board); the panel is compared from *This scene plays* down. |
| Scene Music tab › playlist, quieter, silence | The line, then *Moment sounds · same as the game* | The line, then the *Mixer…* and *Moment sounds* rows (as with its own song) | App behaviour: these scenes can have sound tracks and their own mix too; the mixer must stay reachable. |
| Scene Music tab › own song | “ABBA · 3:50 · starts at 1:02” | The length and where the clip starts | No data: library files have no artist. |
| Scene Music tab › phone | A sheet with *Saved with the scene* and *Done* | The tab inside the phone editor's scene page | The phone editor's layout (not this tab). |
| Music & sounds (MU_page) › songs | “ABBA · 3:50” | The length only | No data: library files have no artist. |
| Music & sounds › moment sounds | A list per moment (five moments) | The mixer's compact line: the sound's name, *Change* (opens the list), ▶; seven moments (also *Before the scoreboard*, *End screen*), a library sound's *Trim cue* under its row | Owner, 15 Dec 2026: the same line as the mixer's Sounds tab; the extra moments and the trim are the Room settings control's. |
| Music & sounds › phone *Moments* | Each moment's choice as a line under its name, with ⋯ | The same compact line as the desktop (name, *Change*, ▶) | Owner, 15 Dec 2026 (see the row above). |
| Music & sounds › phone *Music* | *Shuffle Off ›*, *Fade between songs On ›* | Switches (also *Autoplay in lobby*); *Mixer* says *Game playlist* | App behaviour: one tap to change; the playlist's mixer has no volume of its own. |
| Music & sounds › sound sets | “24 songs”, “9 sounds” | “N sounds” | No data: the library does not know a song from a sound. |
| Music & sounds › empty playlist | The empty box | The same, and *Shuffle* and *Fade between songs* are greyed | App behaviour: they need two songs. |
| Media library (MU_library) | *choose files* as accent words in the drop row | *Choose files* as a small accent button | No underlined or word-only buttons (owner's rule). |
| Media library › drop row | The sentence only | Also *Add YouTube video* (a scene) and the switch *Place pictures freely on the slide* | App behaviour: a scene can show a YouTube clip, and a picture can go on the slide by hand. |
| Media library › tiles | Name only | Also a *GIF* badge, and a ✓ on the file already in this scene | App behaviour: a GIF plays where a picture is still; a picker says what the scene has now. |
| Media library › details | A song's card; *Trim this song*, *Delete* | Pictures and videos show the file on top of the card; *Use this* when picking; *Crop* / *Cut clip* for a scene; *Download* for a spreadsheet; a × on each tag | App behaviour: these were there before; a tag can be taken off. |
| Media library › *Used in* | “Pub Quiz Night · Scene 3” | The games that use the file | No data: the library knows the games, not the scenes. |
| Media library on a phone | No search; ▶ on every row; “+ 40 more files · 1.9 GB of 4 GB”; *Upload* alone in the foot | A search field under All · Pictures · Songs; ▶ only on songs; every file, then the space used; *Camera* and *From YouTube* as icons next to *Upload* (and *Use this* when picking) | Search is how a long library is used on a phone; a picture has nothing to play; taking a photo and importing from YouTube worked on a phone before. |
| Library picker (MU_picker) on a phone | No search; ⋯ on every row; *Open library* in the foot | A search field under the folder tabs (a search shows every folder); no ⋯; *Open library* only in the editor (the host room has no media library: the foot says *Tap a sound to use it*) | Search is how a long library is used on a phone; a picker row has nothing more to do than pick or listen. |
| Library picker › title | *Add a track* | *Add a track* from the mixer; *Choose a sound* for a moment sound | App behaviour: the same picker chooses a moment sound. |
| Library picker › no folders | Every row under a folder title | Songs without a folder under *Not in a folder* (no title when no song has a folder) | No data: a song need not be in a folder. |
| Try this scene | *Restart* and “3 sample players answer too” in the foot; ‹ Question 4 of 8 › steps through the game | *Restart* under the answer on the phone; no sample players; the arrows step through the scene's parts | No data: practice has no sample players; a scene with one part has nothing to step through. |
| Try this scene › minigame | Both devices | One device at a time (it starts at once) | App behaviour: a minigame's shared screen is a live view of its own. |
| Languages › Add a language | French, Spanish, Italian… | The app's four languages | No data: phones, texts and translations exist for English, Dutch, German and Romanian only. |
| Languages | No way to remove a language | A red ✕ next to *Export for a translator* | App behaviour: a language added by mistake can be taken out. |
| Trim a song › Name | *Name* | *Track name* | The field's existing name (the YouTube import uses the same). |
| Obstacle course | 9 × 9 | 7 × 5 | No data: Speed run's course is 7 × 5 everywhere. |
| Edit map | Six rows of wide bricks; three brushes | 32 × 24 tiles; *Split ball* and *Wide paddle* too | No data / App behaviour: Brick Rally's maps are that size and have those tiles. |
| Configure 8-ball pool › Table | Ball behaviour, start position, match time | Cloth colour, starting side and line, ball behaviour | App behaviour: the settings 8-ball has. |
| Try this scene on a phone | The round fills the page, the shared screen small on top | The phone frame with the Phone model picker, *Shared screen · Phone* to switch | AGENTS.md: every phone preview shows the Phone model picker and keeps the model's size. |
| Canvas › moving one answer | The other answers stay where they are | Moving one answer places all of them (they can shift a few pixels) | App behaviour: a slide has either the automatic answer grid or placed answers, not a mix; saved games keep their layout until *Reset*. |
| Canvas › answers | Sized to the board | A placed answer starts at 110 units wide | App behaviour: the size the room uses for placed answers, so the TV and the editor agree. |
| Canvas › selected item › path | *Question 4 / Text box 2 · Hint* | The scene's name as the list shows it (*Quiz / Text box 1 · Hint*) | App behaviour: the panel's head and the scene list name a scene the same way. |
| Canvas › selected text › Text role | Heading · Body · Small · Instructions | Heading · Body · Small | App behaviour: there is no Instructions size; the *Instructions* text box is a Body box with its own words. |
| Canvas › selected text › grid | Width and *Start on a new row* | Also *Start column* | App behaviour: the automatic grid could already start a box in a set column; the panel keeps that. |
| Canvas › selected answer › toolbar | *Place freely* | *Place freely* while it lines up with the others, *Reset position* once it is placed | App behaviour: one button for the step that comes next. |
| Canvas › size | 760 wide at 1440 × 900 | As large as the space next to the panels allows, as tall as the window leaves room for (at least 760) | Owner, 11 Dec 2026: the screen was too small on large monitors. |
| Canvas › a question placed by hand | Free on the slide | Never above the head line (round chip, answered count, clock): it stops just under it, on the canvas and in the room | App behaviour: the board layout now also draws slides laid out by hand, and older placements were made without a head line. |
| Canvas › selected item panel | X, Y, width and rotation fields in the panel (SceneCanvas, SceneCanvasAnswer, SceneCanvasPicture) | The panel says where to find them; the fields are in the *Position* menu in the bar above the canvas | Owner, 13 Dec 2026: placement controls leave the scene panel for one menu, for every scene type. |
| Media tab (scene's own picture) | Placement, size and the words under the file | *Picture settings*: they are in the picture's own panel, opened by selecting it on the canvas | Owner, 13 Dec 2026: the panel was too cluttered; the picture works as a text does. A video or song keeps them in the field. |
| Scene panel tabs | The media field on the *Content* tab | A *Media* tab after the first tab, with the scene's media and the pictures on the slide | Owner, 13 Dec 2026: media is something else than the question; Add media and selecting a picture open the tab. |
| Canvas › text toolbar | *Reset* with a word | An icon with its name as a tooltip | The toolbar is one row on a narrow stage. |
| Canvas › text toolbar | Over the canvas | It can cover the canvas tools row while a text near the top is selected | It follows the text; it moves away when nothing is selected. |
| Canvas › vote, scoreboard, Pick teams, minigame | The boards' own sample answers and players | Made-up answers and players (Sam, Noor, Alex, Kim; Player one, two, three), drawn by the room's own parts; the phone's line has Menu and React but does nothing when tapped, and the team phone shows the game's mark, not a team letter | App behaviour (owner, 13 Dec 2026: the editor is the game): the room's own drawing with sample data; reactions, Break and your team need a live room. |
| Text fields | A menu of their own on right-click | The browser's menu | App behaviour: copy, paste and spelling stay as people know them. |
| Try this scene | “Try question 4” | *Try this question* / *Try this scene* | No data: the panel does not know the scene's number in the play order of a game with routes. |
| Content tab › info scene | *Moves on* under *Players & time* | On the Content tab | An info scene has no *Players & time* tab. |
| Points tab | *On a tie*, *How points are given* | Not there | No data: the server has no such settings; they come with the scoring work. |
| Minigame › How to play | Per scene | The game's own explanation (Game settings › the intro) | No data: a scene does not carry its own explanation; the server sends one per game. |
| Minigame › Configure minigame | Only the rules in the panel | The rules, plus *Configure minigame* for tests, preview, timing and graph import | App behaviour: those tools do not fit the panel. |
| Minigame › game card | *Change game…* and *Try alone* | *Change game…* only | Owner, 23 Dec: the card's *Try alone* went; the scene bar's *Try* does the same. *Where in the world?* is tried on the test bench there, since the practice preview has no places, map or street view. |
| Duel | Tabs *Game* and *Players & time* | One panel: the game card, then the settings | The duel has few settings; a second tab would hold one row. |
| Graph library | *With answer / What players see*, *Use this graph* | The graphs where they are used, edit and preview; a scene picks a stored graph in its own settings | App behaviour: the library is the overview; the choice is made in the scene. |
| Room sounds (DlgRoom) | Chips with ▶ per moment | A row per moment with a select and ▶ | App behaviour: each moment picks one of many sounds; a select keeps that short. |
| Add songs (DlgMusicAdd) | Durations and cover tiles | Names only | No data: the library does not keep a song's length or cover. |
| Help on a phone | A sheet from the bottom | A centred dialog with the four tabs as one row | App behaviour: the dialog is shared with the desktop; its tabs fit one row. |
| Share on a phone (DlgPhoneShare) | People with faces who can edit | The share link, *Copy link* wide | No data: a game is not shared with named people. |
| Simple editor › answers on a phone | A coloured edge on each field, no remove | The shape mark and the red ✕, as on a computer | One way to see and remove an answer on every screen. |
| Simple editor › More options on a phone | A row with › that opens a screen | It opens in place | Short switches that expand (owner's rule for phone screens). |
| Simple editor › Picture | *Add a picture* | *Add a picture*; with a picture its name, *Change* and a red remove | App behaviour: a picture can be swapped or taken away. |
| Simple editor › Music | One select | One select: the game's playlist, softer, silence, a song of its own | App behaviour: the four music choices a scene has; the mix stays in the full editor. |
| Simple editor › Try it | A phone next to the TV | The same rehearsal as the full editor | App behaviour: one way to try a game. |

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
| Timer & sliders (LookDesktopTimer) | A *Sliders* part (Blade, Notch, Ring, Dial) | No sliders part; the tab is *Timer* | The owner's decision (14 Dec 2026): Cut the Line draws the board's scissors bar, the only game that used the slider style, so the setting went. |
| Fonts (LookDesktopFonts), Headings | The question is outlined as a heading (“Questions, titles and big numbers”) | Questions follow **Body text** (“Questions, answers and explanations”); Headings are titles, headings and big numbers | App behaviour: a question's text is body-sized unless its author makes it a heading; moving it would change every game's questions (owner, 23 Dec: keep Body text). The board's sample texts stay on the cards. |
| Fonts, preview marks | One outline round the whole answers block, label above it | An outline round each text of the open kind (question and each answer for Body text), the label over the first | The preview marks the texts the kind really changes. |
| Fonts, weight | Regular, Bold, Heavy | The same three, stored in the look's existing bold switch (the kind's standard weight is no setting) | Keep the data model (owner): old looks read the same. |
| Fonts, colour swatches | Look's text colour, lilac, pink, gold | Look's text colour, then the look's muted, accent and fourth answer colour | Content: the swatches come from the look being edited. |
| Fonts, removing an added font | Not shown | A red remove next to each *Added* font in the menu, off while a look uses it | App behaviour: the shared library still needs its remove. |

## 06 Join · 12–14 Host menu

| Where | The board | The app | Why |
|---|---|---|---|
| Join screen | Name counter /20; “hosted by …” | /40; no host name | 40 is the server's limit; no data: the server has no host name. |
| Join screen | No such links | *Sign in as owner* on this computer, *Take over my seat* once the room is known | App behaviour: the canvas has no way in to those screens. |
| Import | Four steps, *Import and open* | Five steps, *Import* | The fifth step explains the check; the button opens the editor. |
| Built-in covers | Each game in its own style (fonts, stripes, dots) | The board's cover colours as a gradient, the app's font | The built-in games have no look of their own (they play in the default style); the colours are for the cover only, so the stage does not change. |
| Your games rows | “Your version of a built-in game · 12 scenes”, “made with an AI” | Who made it and the rounds (“By you · 6 rounds”) | No data: the list has no scene count or origin; the owner asked to see who made each game. |
| Your games status | “Not published” for a game without problems | *Ready to publish* | The board shows both for the same state; *Ready to publish* says what to do. |
| Open rooms on a phone | “Friday Night Chaos · question 4 of 8” | The game's title only | No data: the room list does not carry the round. |
| Host cards | *BY YOU* badge on the cover | *by you* under the cover (the badge only says *Not published*) | Owner's request (9 Dec 2026): who made a game, inside the card. |
| Owner bar | The person's initial in the avatar | The initial of the signed-in person (11 Dec); O for the owner signed in with the owner key alone | The owner key carries no name; once the owner's browser is also signed in as a person, that name's initial shows. |
| Owner bar, p. menu | — | Minigame Tryout, Patch notes and Feedback | These had to go somewhere: they were in the old header. (The admin pages left it for the admin sidebar, 9.1.) |
| Full guide, texts | Short texts written for the board (scene types, how it works, teams) | The texts of docs/guides/importing-games.md, word for word | The guide is read from the same file as the AI instructions, so the two never disagree; the board's shorter texts would drift from them. |
| Full guide, example | “7 scenes, about 20 min” | “8 scenes”, no time | The board's example has 8 scenes in its code; the time is not known without playing it. |
| Full guide, scene types | 15 kinds, one row each | Every row of the guide's table, incl. *Minigame draw* | The rows come from the guide's own table. |
| Full guide, Look & feel | Look only | Look, pictures and music | Those sections of the guide had no other part to live in. |
| Full guide on a phone | Status bar and a grab handle at the top | The Import sheet shows behind it; no handle | It opens over Import as a dialog; it is closed with *Guide* ‹ or Esc, not dragged. |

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

## 09 Patch notes · 10 Feedback (9.5)

Patch notes compared with `scripts/design/manifests/m09.json` (PatchDesktop 69 %, PatchDesktopHost 66 %, PatchPhone 27 %, PatchEmpty 11 %; commit notes replaced by an empty list, last visit 27 Nov). The high numbers are the content: the boards show shortened notes and a plain grey page; the app shows the real notes over the join screen. Feedback was checked by eye on the join screen (laptop and phone): its boards are drawn over a host room.

| Where | Board | Built | Why |
|---|---|---|---|
| Patch notes, notes | Short sample sentences | The real notes, in full (Sunday 29 November has 10) | The notes are what changed; they are not shortened for the page. |
| Patch notes, parts | Every note has one | Written before the note (“Host: …”, by hand for every note so far), or else guessed from its words; “All: …” for a note about no one part (shown under All, without a badge) | Owner's choice (21 Dec 2026): both. |
| Patch notes, first visit | “2 new days since your last visit” | “Every change, newest first”, nothing marked New; after that “N new days…” or “Nothing new since your last visit” | App behaviour: the last visit is kept in this browser; a first visit has nothing to compare with. |
| Patch notes, Players badge | Not drawn | Green | The board draws Editor, Host and Games only. |
| Feedback, button | Bottom left on every screen | The same, but hidden where the screen already has Feedback: the owner bar, the editor, a phone in a room (its menu) and the host's phone; never on the shared screen | Kept: those screens have their own way in, and the button would cover a round's answers or the room would see it. |
| Feedback, About | One thing with Change | Up to five, each with **Change** and a red ✕, then **Point at another thing** | Owner's choice (21 Dec 2026). |
| Feedback, name | No name field; “No names or answers are sent” | An optional **Your name** (remembered on this device); the thank-you says “No answers are sent” | Owner's choice (21 Dec 2026): the admin list shows who sent a report. |
| Feedback, Change | Purple text | A small ghost button in the same purple | DESIGN.md: no text links as buttons. |
| Feedback, sent | Check, thanks, Send another / Done | The same, with the report's id under the text | Kept: testers quote it when they ask about a report. |
| Feedback, footer | “Goes to the organiser” | The same; hovering it says what is sent with a report | Kept from the earlier form's note, shortened. |
| Feedback, picker | A ring and a dark label | The same; on a phone no label (a finger covers it) | DESIGN.md §8. |
| Join screen phone | No board | The round button sits above the foot links (Host a game · Arcade · What's new) | It would cover *Host a game*. |

## 11 Loading & errors

| Where | The board | The app | Why |
|---|---|---|---|
| Room closed, phone | “You came 2nd…” and *See the final scores* | Both only once a round has given points | No data before the first scores. |
| Room closed, host and shared screen | — | Go to the start page as before | The boards only show the phone. |
| Seat taken, phone | — | Shown when the phone reconnects and its seat has a newer key; a player the host removed only leaves the room | The server tells the two apart (SEAT_TAKEN). |
| No connection, phone | “Your answer 1982 is kept…” | “Your answer is kept and sent when you’re back.” (or “Everything you sent is saved.”) | The phone keeps the unsent command, not a label for it. |
| No connection, phone | The answers greyed out | The answers keep their colours | Greyed-out answers fail the contrast check; the band says enough. |
| No connection, phone | An answer can still be tapped and is sent on return | The answers are locked until the connection is back; an answer tapped just before it dropped is kept and sent | The server decides whether the time is up; an answer queued while offline could arrive after the round closed. |
| Toasts | Five toasts in the picture | At most three, newest on top (the board's own rule) | The board shows every kind at once. |
| Page skeleton | — | Used on the host page while its games load | The board names no page; the host page is the one that waits longest. |
| Did not load, host page | — | The host page's own load error uses the same page, with *Join a game as a player instead* as the second button | The host page always had that way out. |
| Did not load | “Copy details” as a text link | A copy icon button next to the code | No underlined text buttons. |
| Toasts, phone | — | At the top, under the status bar, full width | The bottom of a phone holds the pinned action (and the bar, in the lobby). |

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
| Blackjack | Hit and Stand in white text | Dark text on the success and danger colours | Dark text reads on every preset's green and red (the light ones too). |
| Blackjack | “Dealer · 10 showing”, the rule line on the felt | “Dealer” and the total once shown; no rule line | The app's texts; the rules are in the (i). |
| Heads or Tails | Coin with an H | The game's own coin faces; “Win the same number…” under the bet | The minigame's coin; the rule stays visible. |
| Packs | “Open a pack for 160” under the pack | The button, and the seal can still be dragged to tear the pack (“Or drag the seal…”) | Owner's decision 18: both ways open it. |
| Packs | Set tabs with only the name; “20% off” on the pack | The set buttons also show the price, sale and how many you own | More use per tap; there is one set in most rooms. |
| Pack reveal | “Legendary!” above the card; the title “Party Beasts pack” | The rarity stamp on the card; the title stays “Packs” | The card's own stamp already says it. |
| Leaderboard | “Dinny (you)” | Your row outlined, no *(you)* | The outline marks it. |
| Chips (i) | Its own page titled “Chips” | The (i) of the open game: the page keeps the game's name, and the slot machine's *What pays* is on it | One (i) for the rules and the chips. |
| Chips (i) | “Best win 400” on the card; 1st place only | No best win (the wallet does not carry it); 2nd and 3rd under 1st; *To start* as a cost | No data; the full rule. |
| Chips (i) | *Broke? Get 200* always shown | Only when you can take it (under 10 chips) | The server allows a refill only then. |
| Paused side game | The game open with “Paused: the game needs you right now” | When a round starts the side game closes so the round has the phone; opened again during the round it shows that bar, locked, until the round is done with you | Owner's decision 19: the round comes first. |
| New challenge | *First to* 1 · 2 · 3; avatars as coloured letters | 1 to 5; the players' own avatars | The game allows up to 5; avatars as everywhere in the app. |
| New challenge | No how-to-play text | The chosen game's rules in one small line | Players see what they challenge to. |
| Chat | No room or team choice | *Room · Team · Private* over the messages | The app has team and private chats. |
| Chat | — | A small flag beside someone else's message: *Report* | Reporting stays one tap away. |
| Chat | “Chat, pictures and GIFs disappear…” | “Chat and pictures disappear when the room closes” (the full rule on hover) | No GIFs yet (OPEN_POINTS). |
| Menu (DockMenu, LobbyPhoneMore) | No Feedback | A flag button next to ✕ in a round, a small square at the end of the lobby's footer | App behaviour: on phones feedback lives in the menu (the edge tab would cover a round's answers). |
| Menu tiles | Badges with counts on Chat (3) and Packs (2) | A dot on Challenge when something changed; no counts | No data: the phone does not count unread messages or unopened packs. |
| Menu tiles | Icons in the text colour | Icons in the game's accent (or the game's own menu icons) | Style. |
| Lobby menu | — | No *Games* tile: the side games open from *Your games* on the lobby page | As the board; a game's own *Games* icon shows on the round menu's *Side games* tile and nowhere in the lobby menu. |
| Lobby menu | *Vote break* tile | Only in a round | A break can only be voted on while the game runs. |
| Players | “Joris (captain)” | No *(captain)* | No data: the room's standings do not say who the captain is. |
| Players | 40 players, search | Search from 13 players on (the host list's rule), then 9 rows and “and N more” | Growing lists (style.md). |
| Scores sheet foot | “Updated after each reveal. Team scores: swipe left.” | The game's own scores note (“Scores include revealed rounds only.”) | Game's text. |
| Lobby › Scores | — | “Scores show here after the first round.” | Not on the boards; the sheet was empty. |
| About this round | Opened from the round's name in a minigame | Opened from the round's name in the head line of a question, vote, party-choice, duel-bet or challenge round on the phone; other rounds keep the (i) next to the round | The quiet head line is only on those rounds yet (minigames are a later step). |
| About this round | A picture of the minigame in the tile | The kind of round as an icon | Question rounds have no picture. |
| About this round | A *Scoring* row (“Most taps wins”) | No scoring row | The phone does not get the round's points once it has started. |
| About this round, head | “Round 6 of 12 · Minigame” | “Round 4 of 8 · <game>” for a scene with parts, else the game's title | Same counting as the head line (§17). |
| Chat (DockChat) | Your own GIF not shown | Your own GIF sits in your coloured bubble, with the GIF badge | The same as your own photos; it shows which messages are yours. |
| Chat (DockChat) | Room only | Room · Team · Private tabs above the messages; GIFs and photos only to the room | The chat already had team and private messages; KLIPY GIFs go to the room like photos. |
| GIF picker (DockGifs) | The list goes on as you scroll | A More button under the last GIFs | Every page is a KLIPY request, and test keys allow 100 an hour: only a tap asks for more. |
| GIF picker (DockGifs) | “oops” in the box | “Search KLIPY” in the empty box | KLIPY requires this placeholder. |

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
| Room settings › Joining & invite | *People who played before · Add people…* | Not there | People are added under *Players and people* in the *p.* menu. |
| Room settings › This room | *Close the room when empty after · 30 min* stepper | *Keep this room open* switch | The room's idle time is fixed; the host can only keep it open. |
| Room settings › This room | — | *Host menu* row | The way back to the host menu, which was in this tab before. |
| Running order | Every scene by its name (“Music Mayhem”, “Movie night”) | Cutscenes, scoreboards, party choices and Pick teams by their title; rounds by their kind (“Quiz · 3 questions”), minigames by their game | No data: scenes have no names, and a round's question must not show before it is asked (the host's screen may be what the room looks at). |
| Running order | The whole evening listed | Played and playing scenes, then only what certainly follows; at a party choice “The rest follows the party choice” until it is decided | Flows branch. |
| Head over the screen | “Music Mayhem · question 4 of 8” | “Quiz · question 4 of 8” (the scene's kind, or its title) | No data: scenes have no names. |
| Shared screen in the frame | A drawing of the question | The shared screen itself, drawn at this window's width (960–1440) and scaled; *Show it big* (corner button) fills the window | “Same as the shared screen”; a host whose screen is the one the room sees can still show it big. |
| After the big step | *Saved* | “Answers closed”, “Answer revealed” or “Moved on” with Undo and its countdown | ★ Undo toasts (FEATURES.md); *Saved* shows after a room setting changes (as on HostRoomRevealed). |
| Undo | — | Not offered when a minigame or duel closes, for a party choice's announcement, for a Next into making teams, a party choice or a duel, or for the Next that ends the game | Those steps set up more than their scene (teams, a tally, a match, chips paid out); taking them back could leave the room half undone. |
| Not confirmed yet | The big button keeps its words (“Close answers”) | It says “Not confirmed yet” with a spinner | Owner's request (10 Dec 2026): the button keeps the action and says so. |
| Not confirmed yet | The time box and *Reveal straight away* as usual | Greyed until the server answers | One host action at a time: a second one could be based on a room that has already changed. |
| Paused | *Close answers* stays the big step | *Resume* is the big step | The server does not close answers while the room is paused. |
| Next step when revealed | *Show scores first* next to *Next* | The same; while the scores show, that button says *Back to the round* | Built 11 Dec (decision 14) as a room state, not a step in the game file: Next takes the scores away and goes on. |
| More menu | *Show scores on screen now* | There, with *Reopen answers without a time limit*, *Call a break* and *Spin the wheel* | The others are today's host tools that the board has no place for. |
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
| Phone, writing saved | *Change my answer* and “you can still change it” | The answer stays on its card, read-only, over the saved bar | A written answer is final once sent (only a tapped choice can change). |
| Phone, writing | “Answers are shown without names” in the card, “Everyone votes on the funniest afterwards.” | Only the count in the card | No data on the phone for either line. |
| Phone, ordering | *Lock in this order* | *Save answer* | Game's text. |
| Phone, ordering | *Oldest* / *Newest* at the ends | None | No data: the game does not name the ends. |
| Phone, list | A hint line “One answer. 8 options…” | None | It is the board's own note, not a text of the game. |
| Phone, quiz or poll question | The question over the answers | Only the answers, which take its room; the question stays on the shared screen (and for screen readers) | Owner, 11 Dec 2026: as Kahoot does. *Game settings → Room → Show the question on phones* (`"phoneQuestion": true`) brings it back. |
| Head line | “Question 4 of 8 · Music Mayhem” (the scene's name) | “Question 4 of 8 · <game>”, counting the parts of the scene; the game's title where a scene has one part | Owner's decision (9 Dec): flows branch, so there is no question number for the game; scenes have no names. |
| Clock, shared screen | Always a ring with the seconds | The ring for styles with a ring timer; other styles keep their own timer face in that corner | Style. |
| Clock, phone | Always the time and a bar | A style whose timer is a clock face keeps that clock | Style. |
| Shared screen, ordering | “Put them in order on your phone: oldest first” | “Put them in order on your phone.” | No data. |
| Slides laid out by hand | — | Keep their own arrangement and the room bar, while answering and at the reveal | Existing games must not break. |
| Team round, host | The team tools on the shared screen | The preview shows the room's team cards; the host's team tools (move players, captains, colours) sit under it | The preview frame is not clickable; the host keeps every tool. |
| Phone, drawing | “You can see your drawing” over the paper | No label (a blind round keeps its banner) | The open round needs no warning; only blind rounds do. |
| Phone, drawing | A bin to start over | The turn-back arrow (*Start over*) | The bin means delete elsewhere (red); this clears the paper. |
| Phone, drawing | The pencil next to the sizes | The eraser (the pen is any size dot) | The pen has no separate tool. |
| Phone, upload | The card shown while uploading | Same; the screenshot check shows the empty state | The check cannot pick a file part way through. |
| Phone, upload saved | *Change my answer* | The picture stays on its card over the saved bar | An upload is answered once (only a tapped choice can change), as writing. |
| Shared screen, who answered | Colour tiles per player | The players' own faces | Real avatars. |
| Phone, number round | Nudges −10 / −1 / +1 / +10 | Nudges by the round's step (−10 steps, −1 step, +1, +10) | A round's step can be 10 or 0.5. |
| Phone, ordering | One heading line plus a hint | The heading fits on one line, no hint | No data: the game does not name the ends. |
| Editor stage | The round's kicker over the question | The room's chip (“Question 1 of 2 · <game>”) and “0 of 3 answered”, three sample seats | The editor shows what the room will show; it has no players, so sample players stand in. |
| Editor stage | *Add media* inside the screen | Under the screen, at its right edge | Inside it covered the timer ring. |
| Phone, time's up | A hint “One answer. 8 options…” | None | As the list above. |

## 18 Social stages

| Where | The board | The app | Why |
|---|---|---|---|
| Shared screen, How it works (STv_explain) | The explanation in the middle of the screen | Right under the heading | Owner, 16 Dec 2026: a short explanation left a big gap under the heading. The editor's canvas shows it the same way. |
| Vote, head line | “Vote · Caption this” (the writing round's name) | “Vote · <game>” | Scenes have no names (as §17). |
| Vote, phone button | “Pick the funniest first” | “Pick your favourite first” | The board's word fits one question only. |
| Vote, saved | *Change my vote* | No button: a vote is final once saved | The server keeps one vote per player (as before); changing it would need a new rule. |
| Vote with pictures or drawings | — | Keeps its tiles, with “Entry 1…” | No board for it. |
| Party choice, routes | An icon and a subtitle per route (“A music quiz with snippets”) | The game's answer mark (arrow) and the label | Routes only have a label; no data. |
| Party choice, colours | Blue, pink, amber, green | The game's answer colours | Style. |
| Party choice, phone | A tap saves at once; “you can still switch” | Tap a route, then *Save vote*; final once saved | A mis-tap could not be undone: the server keeps one vote. |
| Party choice, live counts on the phone | A thin bar under each route | Not on the phone; on the shared screen | The phone's route control has no counts yet. |
| Teams, shared screen faces | Faces of everyone in a team | The players' own avatars | Real avatars. |
| Teams, host | — | The host keeps the full team tools (move players, captains, colours, shuffle) | The host board for teams is not on page 18. |
| Duel, bet | Stakes 10 / 50 / 100 / 250 chips and “1 250 chips” | One pick; the stakes line shows the points for the winner and a right bet | Bets are a pick in this game; chip stakes do not exist for duels. |
| Duel, sides | “Won 2 duels” / “First duel” | “3 bets” | No duel history is kept. |
| Duel, split bar | The duelists' colours | The game's first two answer colours | Players have no colour of their own. |
| Duel, head line | “Duel · Rock paper scissors” | “Duel · <the scene's question>” | The question names the duel. |
| Challenge, phone | “Joris got 80 points” as the host gives them | Not shown while the round is open | Judgments are shown at the reveal. |
| How it works, head line | “Minigame · Tap race” | The round's own line (as §17) | Same rule as question rounds. |
| Pick teams, after the host confirms | — | *These are the teams* (the scene's own title, when it has one: owner, 14 Dec 2026): the shared screen shows every team as a column in its colour with all its players; a phone shows only “You're on team” and the team's name, big, on its colour. A round that makes its own teams shows the same for 5 seconds as it starts (a tap closes it). | The owner asked for it (13 Dec 2026): before, the screen hardly changed when the host started, so it felt like nothing happened. The board shows only the forming step. |
| Pick teams, phone | A card per team with its colour dot, faces, names and *You're in this team* | Each team one big tile in its colour (like the answer tiles): its name, faces and count; your team ringed with *You're in this team*. When someone else makes the teams: only your own tile, and how the teams are made. | The owner asked for it (13 Dec 2026): the cards were too busy; the choice should read like the answer tiles. |
| Pool duels, duel games being played | — | Keep their own screens | Head-to-head games are not part of page 18. |

## 19 Media stages

| Where | The board | The app | Why |
|---|---|---|---|
| Host, clip controls | A still from the clip in the tile | The clip's kind as an icon on a gradient | No data: the host's phone does not load the clip itself. |
| Host, clip controls | “Jaws · trailer” (the file's name) | The scene's title or question | No data: a scene's media carries no name. |
| Host, clip controls | *Sound on the screen* switch, “Music fades under the clip” | Not there | No such setting yet. |
| Host, clip failed | “YouTube blocked it on this screen (age limit or region).” | “The shared screen could not load it.” | No data: the screen does not learn why a clip failed. |
| Shared screen, clip | Only the clip under the question | The answers stay under the clip | Players read the answers from the screen too; the room must keep them. |
| Shared screen, clip | “Sound on” at the end of the time bar | No sound label | No such setting. |
| Shared screen, round label | “Video round”, “Picture round” | The game's title | Same rule as the question head (§17). |
| Shared screen, autoplay blocked | — | The screen shows *Play the video*; the host's controls show the clip paused | Browsers may refuse to play before someone touches the screen. |
| Phone, music round | “Music round · Song 3 of 10”, the clip's time on the strip | The game's title; the strip without time | No data on phones: only the host hears how the clip is doing. |
| Phone, eyes on the screen | A time bar under the text | No bar | Same: phones do not get the clip's time (relaying it to every phone would add traffic per player on the live path). |
| Shared screen, YouTube clip | A link to YouTube under the clip | No link | The shared screen is not clicked. |
| Phone, cutscene with a clip | The quiet head and only the card | The card inside the round's usual phone screen | Cutscene phones keep their layout until the remaining states (4.5) are done. |
| Shared screen, music round | “Faster answers score more” under the hint | “Answer on your phone while it plays.” | Speed scoring is not always on. |
| Shared screen, music round | “Plays twice” | Not shown | No data: a clip has no play count. |
| Shared screen, clip failed | “The host is fixing the clip” under the frame | Inside the frame | The answers stay under the clip (see above). |
| Shared screen, clip failed | A blurred still from the clip | A gradient frame | No data: the screen has no still of a clip that did not load. |

## 20 Reveal & results

| Where | The board | The app | Why |
|---|---|---|---|
| Phone, your result | “You were the 2nd fastest (2.4 s)” | Without the seconds | A round's opening time includes its intro, so a time would mislead. |
| Shared screen, reveal | “fastest: Sam, 2.1 s” | “fastest: Sam” | Same. |
| Phone, your result | “310 behind Noor in 4th” | “310 behind Noor” | Kept short; the place is on the scoreboard. |
| Phone, your result | The place card always | Only where the room shows scores | Secret scores stay secret. |
| Shared screen, results of a challenge, ordering, writing, a vote without cards, a duel, or an upload or drawing round nobody sent anything to | No board | RTv_points' layout: the scene's chip, the title, then on the left what the round shows (the categories as cards with who won each, the right order numbered, the answers with who wrote them and their votes) and on the right *Points this round* (every player, +0 too); a round with nothing to show on the left has the points alone, centred | Owner, 16 Dec 2026: these were the old card under the room bar and ran off the screen. A placed question, text boxes and pictures step aside at the reveal. Boards for them can still be designed. |
| Phone, results of a challenge, ordering, writing, drawing, a vote, a poll, guess the number or a duel | No board | RPhone_right's layout (a poll: a chart icon, *The votes are in* and what you picked, no points or place; guess the number: *It was 330 m. You guessed 500 m.*): a trophy (points) or a quiet dash (none), *Points for you!* or *No points this time*, the points, one line (the categories you won, the right order, your votes, what you wrote), your place, and everything else folded under *Points this round* | Same (they were the old *Results* card). |
| Phone, your result | *Everyone’s points* | *Points this round* | Game's text (`results.points`). |
| Scoreboard chip | “Scores · after round 4” | The game's title | Flows branch, so rounds have no number. |
| Phone scoreboard | “Scores after round 4” | The scene's own title | Game's text (the scoreboard scene's title). |
| Phone scoreboard | Your row pinned at the bottom of the screen | Below 9th place: the top nine, then your row right under them; in the top nine your row is ringed in the list | Not built yet: the phone's scoreboard after a round is rebuilt in step 10.4 (the menu's Scores page is built, 10.2). |
| Result cards, shared screen | — | The *Scores* peek stays in the corner | App behaviour: the host can show the scores at any time. |
| Celebration, phone | “Blue wins the round!” | “Blue win the round!” on the phone, “wins” on the shared screen | The board's own words per screen. |
| Points this round | A step after every reveal | A scene the author places (*Points this round* in Add scene) | Owner's decision (9 Dec 2026): the author chooses where it goes. |
| Result cards | A line of text under the name (“My boss as a giraffe…”) | None | No data: a drawing or upload has no caption. |
| Result cards | The picture on a white card | Drawings and uploads on white; a written answer on the look's surface, large | A written answer is the card itself. |
| Result cards | “Draw it · results” in the chip | The kind of round and the game's title | Scenes have no names. |
| Team scores | An emoji on every column | Only when the team chose a celebration | No data: teams have no emoji otherwise. |
| Team scores | Nothing top right | “9 players” | Left from the scoreboard's head. |
| Celebration | “Their own sound · 6 s” | No such line | It describes the sound instead of adding to the moment. |
| Celebration | — | Confetti replaces the team's emoji raining down | The design. |
| Wheel | The board's own wheel drawing; a long label cut off (“Double poin…”) | The app's wheel (its pointer, slice colours), labels from the hub out as on the board; a long label wraps onto more lines and gets smaller instead of being cut off | DESIGN.md §9: reuse the app's real game visuals. Long labels: tester feedback (4 Dec), they must stay readable. |
| Wheel | The wheel shown for a moment | It stays until the host taps *Close the wheel* (or moves on) | Tester feedback (4 Dec): the host decides when to continue. |
| Wheel | “Next round counts twice. It stays in the corner until then.” | “It stays in the corner until the next spin.” | No data: the game does not know what an entry does. |
| Wheel, phone | — | No wheel on phones any more, only the result | The design (RPhone_wheel). |
| End, shared screen | — | Only the awards and the podium; the list of final scores is in the phones' Scores card | The design (RTv_finale). |
| End, award slide | One winner | Several winners side by side, smaller | Ties and team awards exist. |
| End, award slide | The board's own drawings per award | A line icon per rule | The app's icon set. |
| End, phone | Only your own result | The awards follow under it | App behaviour: phones can step through the awards. |
| End, phone | Right answers “11/16”, average time “2.4 s” | Points, place, awards won | No data: the game does not keep those per player. |
| End, phone | *Play again* | *Leave room* | The room has no such step. |
| Upload round, phone results | No board | Your own upload big with its points and place (as RPhone_right), the others folded under *What everyone sent* | The owner asked for a nicer card (13 Dec); built on the question result's board. |

## 22 Game kit

| Where | The board | The app | Why |
|---|---|---|---|
| How to play, phone and shared screen | “1st 1,000 · 2nd 800 · 3rd 600”, “Round 6 of 12” | The scene's real points by place; the round number only in a numbered round | Content: the board's numbers are samples. |
| Paused, phone | “Your 98 taps so far are kept” | “What you did so far is kept” | No data: the frame is shared by every minigame and does not say each game's progress in words. |
| Your result, phone | A *Fastest stretch* card (15.2 / s) | Not shown | No data: a tap race keeps the count, not when each tap came. |
| Your result, phone | *Your best ever* always | Only for a player with an account, in a real room (not a tryout or practice) | No data: a best is kept per person. |
| Play and results, phone and shared screen | Only the game's name | A scene whose question says more than the game's name (Draw the graph's question, “Left or right? No talking!”) shows it under the head; centred on the shared screen, the lanes of the race shrink to make room | App behaviour: the question is part of those games. |
| Live race, shared screen | Plain coloured lanes | Each lane in the player's own colour, with their character | FEATURES.md: profile pictures everywhere. |
| Arcade | The Ready moment | The leader's *Start* stays until the arcade is redone (8.3) | App behaviour: the arcade has its own start. |
| Minigame draw, host phone (Rm_drawHost) | The phone's cards with *Choose it myself* and *Draw a game* under them | The host room: the shared screen's draw in its preview, *Choose it myself* next to *More* and *Draw a game* as the big button; *Choose it myself* opens the covers to pick from | App behaviour: the host keeps one host room on every round (6.3), in the app's colours. |
| Minigame draw, shared screen | “Round 6 of 12” top right | The round only in a numbered round | Content: the board's round is a sample. |
| Team round, phone (MgPhoneTeam) | The big count centred, “taps · you’re 2nd right now” | Tap race's own play screen (board Mg_tap: the count left, your place right, the bars of the players around you) with the team's letter and place in the line at the top | App behaviour: the phone keeps the game's own play screen in a team round; the line adds the team's place. |
| Team round, phone and shared screen | A team emoji (🦈) in its colour | The team's celebration emoji, or its first letter, in its colour | No data: a team only has an emoji when a celebration with one is set. |
| Team round, which games | Tap race | Every minigame whose team score combines the members' results (the scene's *Team result*); a captain's round, Drive the bus, Pass the pencil and Undercover keep their own team screens; the live team race is Tap race's (the only game whose progress is sent live) | App behaviour: the other games have their own team pictures (the bus rows, the drawings). |
| Minigame draw, before the draw | — (the boards show the shuffle and the result) | The cards with “A draw decides which game you play.” on the screen, “The host draws soon.” on phones | No board: the waiting moment is not drawn. |

## 23 The minigames

| Where | The board | The app | Why |
|---|---|---|---|
| Speed run (Mg_speed, Mg_speedScrambled) | A 9 × 9 course; all four arrows lit | The scene's course (5 rows of 7 by default); an arrow into a wall is greyed | Content: the course is the author's. A greyed arrow says the move is not open (the server refuses it anyway). |
| Speed run in teams (Mg_speedTeam) | “Joris just moved →” | “Anyone in your team can move it” only | No data: the view does not say who made the last move. |
| Heads or Tails (Mg_coin) | “Right guess: +500” | No points line | The points are on the results (the scene's points by place). |
| Lucky doors, team vote (Mg_doorsTeam) | “Mila and Joris picked 2, Sam picked 3”; no button | “Most votes wins.” with *Decide now* | No data: a vote is counted per door, not per name. *Decide now* is the existing way to settle a vote early. |
| Lucky doors (Mg_doors) | “Up to 8 doors: then 2 rows of 4” | Not shown | A note to the builder, not a text on the phone (the app lays out 5–8 doors in two rows). |
| Left or right (Mg_majority) | “8 of 12 have picked” | Sides that picked, of all sides | Same thing: in teams a side is a team. |
| Drive the bus (Mg_bus1–4) | “Decide together. Mila (captain) taps for the team.” always | Only when the team has a captain who taps; with *anyone* or a vote there is no line (a vote shows *Team vote* and its time) | App behaviour: how a team decides is a scene setting. |
| Drive the bus, after a guess | Nothing | “✓ Safe!” or “🍺 Drink!” under the cards | Kept from the old screen: in a drinking game the phone says at once who drinks. |
| Reaction (Mg_reaction) | “Round 1 of 3” | No round line | No data: Reaction is one tap per scene; rounds are separate scenes. |
| Clap the beat (Mg_clap) | 8 beat dots | 6 | Content: the game has six lit beats. |
| Brick rally (Mg_brick) | The field's shape and bricks | The scene's map | Content: the map is the author's. |
| Perfect circle (Mg_circle) | A tall drawing area | A square pad | A tall pad would stretch the circle and its score. |
| Draw the graph (Mg_graph, MgTv_graph) | Chart on the dark surface | The light chart | The chart (graph-chart) is shared with the editor's Graph Library and the result; restyling it is its own piece. The TV board shows the results moment, which is the existing result screen. |
| Pass the pencil (Mg_relay) | A prompt word line; “Send” only at the end | Title *Add to the drawing*, the Send button in the head, 4 sizes (*Huge* too) and *Clear* | No data for a prompt in a plain relay; Send and the sizes are the existing controls. |
| Undercover (Mg_undercover) | The word shown, “Hold to hide” | Hidden until tapped | Kept for now so a neighbour cannot read along (asked the owner, 14 Dec). |
| Undercover (Mg_undercover, MgTv_undercover) | Clues under the players (“cheese”) | No clue lines | No data: clues are said out loud; the app does not record them. |
| Heads or Tails (MgTv_coin) | “Flipping…” with 5 Heads, 4 Tails | During play the coin with “? ”, and “3 of 9 guessed” | The board shows the flip; while phones can still change their guess, the counts per side stay secret so nobody follows the crowd. |
| Left or right (MgTv_majority) | The result (“The majority went…”) | During play both sides with “?” and who has picked | The board is the result moment; during play which side anyone took is secret. |
| Roulette (MgTv_roulette) | “2nd 12” on the table | “13–24” | The table's own name for the dozen, the same word as on the phone's square. |
| Roulette (MgTv_roulette) | Only the spin | After the ball lands: the number in the panel, the winning picks marked, and the results list under *On the table* | The round's outcome has to show somewhere; the board draws only the spin. The first spin of a game has no last numbers. |
| Hangman (MgTv_hangman) | 9 cards in 3 rows | The cards fill the stage whatever the count (4 players: 2 rows of 2, taller cards) | Content: the board shows 9 players. |
| Pass the pencil (MgTv_relay) | “Draw: a haunted house” as the title | The turn and seconds left over the columns | No data: a plain relay has no prompt word (the animation version has its own screen). |
| Drive the bus (MgTv_bus) | One bus for all teams | **Each team its own** (default): a row of cards per team; **One bus for all**: the board | Owner, 14 Dec 2026: both, as a scene setting (*Cards*). With one bus a card turns once every team has guessed it, so no team sees it early. |

## 24 Head-to-head

| Where | The board | The app | Why |
|---|---|---|---|
| Chess, phone (H2H_chess, H2H_giveup) | A clock (“12:04”, “white · 11:58”) | No clocks | No data: challenges have no chess clock. |
| Rock paper scissors, phone (H2H_rps) | Line icons in “Last round: ✊ against ✌” | The picks as emoji in that line | The picks are the game's own symbols (the replay and video draw them too); the three big buttons use the line icons. |
| Creature duel, phone (H2H_creature) | Emoji on the move tiles (👊 💥 🛡️ 🔁) | The move's name and what it does, no emoji | DESIGN.md: emoji are content, never UI icons. The creatures keep theirs. |
| Creature duel, phone | One *Switch* tile | The same tile; with two creatures standing it opens a choice between them | The board's tile names two creatures: a tap has to say which. |
| You win, phone (H2H_result) | The replay as a short strip of the board | The whole replay frame (the board and its caption), in a card of the same width | A strip would cut off most of the board; the frame is also the saved video. |
| 8-ball pool, phone (H2H_pool) | An upright table with a power bar and spin button under it | The existing pool controls (cue on the side, *Rotate table*, *Spin*, *Shoot*), under the new frame | The pool game has its own aim, power and landscape controls (built and tested earlier); redoing them is their own piece. |
| Room duels, phone | The page-24 frame (game chip, you vs them) | The room's duel card (Duel · game, the pair) around the board; turn, draw offers, give up and the board are the same | App behaviour: a duel is a round of the room; its card is the round's (page 18). |
| Chess, phone | No highlight on the last move | Only people watching see the last move outlined; the players get it in the line under the board | As on the boards: the TV board outlines it, the phone board names it. |
| Watch and pick, phone (H2H_pick) | The page-24 frame alone | The same frame inside the room's duel card, under the room's header and timer | App behaviour: a duel is a round of the room (as above). |
| Shared screen, chess (H2HTv_chess) | Two clocks next to the players | No clocks | No data: room duels have no chess clock. |
| Shared screen, creature duel (H2HTv_creature) | “Turn N” at the top; the hit pill with its damage | “X to move”; the pill names the move only | No data: the view has no turn count or damage per hit. |
| Shared screen, replay (H2HTv_replay) | *win* between the players | *vs*, with the winner's avatar ringed in green | The same versus row as during the match; the ring says who won. |
| Shared screen, replays | Every game | Chess and tic-tac-toe loop their moves once decided; RPS, creature duel and pool keep the final board | No data: only chess and tic-tac-toe keep their moves in the view. |
| Shared screen, pool (H2HTv_pool) | The table alone | The table without its pocketed-ball trays and toolbar; the room's picks bars and shot-clock note at the side | The trays repeat the players' line; the picks are the room's. |
| Host's preview of the shared screen | The TV board | The host's preview keeps the room's duel card | Host screens use the app's own look (owner); the full frame is for the shared screen. |

## 16 Mixer

Restyled to MU_mixer (page 36, `scripts/design/manifests/m36mix.json`: clip selected, point dragged, solo, Sounds tab, dark, phone). The rows below hold for both boards.

| Where | The board | The app | Why |
|---|---|---|---|
| Scene song, selected clip | *Starts at* 0:31.0 as a number | *Starts at* and *Ends at* as moments (Scene opens, Question starts, Reveal / Answers close, Reveal, Next scene) | Owner, 14 Dec 2026: the scene song snaps to a moment so it follows the real moment in the room; other clips keep fixed seconds. |
| Selected clip | No remove | A red bin removes the clip (the toolbar's − does too) | App behaviour: remove buttons are red; a clip must be removable where it is edited. |
| Playlist track | “Playlist · Party mix”, “Party mix (24 songs)” | “Playlist”, “Game playlist (N songs)”, the first song's waveform | No data: a game playlist has no name. |
| Moments | Fixed places (0:31, 1:34, 2:04) | From the scene's timer (get-ready countdown, timer, reveal 6 s later); labels close together go up a row | Content: the board's times are samples. |
| Sounds tab | *Upload audio…* in the header | Upload is in each sound's list (*Upload…*), as in Room settings | App behaviour: an upload belongs to one sound. |
| Moment sounds track (MU_mixer) | **M**, **S** and a volume (90%) | **S** and *Change…* (phone: **S** only) | App behaviour: the moment sounds have no volume or mute of their own; *Change…* opens the Sounds tab where they are chosen. |
| Moment sounds chips (MU_mixer) | Opens, Countdown, Round end, Reveal (a game's sound in a plain outline) | The chosen sound's name; a game's sound in a dashed outline | App behaviour: the chip names what plays; dashed matches the Sounds tab's *Same as the game*. |
| Sounds tab (MU_mixer) | Five moments | Seven (also *Scoreboard*, *End screen*), each the board's line (*Same as the game · …* or the scene's own sound, *Change*, ▶); a library sound keeps its *Trim cue* next to it | New moments (Before the scoreboard and Before the end screen, owner 15 Dec); trimming needs a place. |
| Selected scene song (MU_mixer) | *Starts at* / *Ends at* as seconds | Moments (see the first row) | Owner, 14 Dec 2026. |
| Phone (MU_mixer) | Full screen, no Reset or foot line; *Done* in the clip strip | A sheet with the dialog's own foot (*Reset*, *Done*); the strip has *Starts at*, *Length* and *More…*; each head keeps its volume slider and the zoom buttons stay | App behaviour: the shared phone dialog; the volume and zoom must stay reachable on a phone. |
| Clip names (MU_mixer) | “Dancing Queen · chorus” | The file's name without its extension | No data: clips have no names of their own. |
| Game playlist mixer | The scene's tracks | The playlist's songs as one track, no moments or sound tracks | App behaviour: the playlist plays between and under scenes, it has no moments of its own. |

## 29 Test bench

| Where | The board | The app | Why |
|---|---|---|---|
| Bar, after the room code | Nothing | **Question navigation** (deliberate addition): previous and next as icon buttons around a button with the question number (“Question 4 of 12”) that opens every question of the game in a popover (number, scene name, “Question 2 of 8”, *Now* on the current one). Keys Shift + ← / → and G then Q, on the bench outside the frames. Built from the bar's own parts: the phones count's bordered group, its 28 px icon buttons, 13 px type, the app tokens | The owner asked for it (11 Dec 2026): the person testing must go to the next or previous question, or jump to any one and start there. The board has no navigation. Shown in bench rooms only (the server allows `stage.jump` there only): practice rooms, and a live room whose players are all bench phones; not in a minigame tryout (step 8.5 has its own picker). |
| Host screen, running order | Played, current and coming scenes; rows are not buttons | On the bench: every scene of the game in order, each row a button that goes there; the scene on screen shows its questions as small numbered buttons | The owner asked for it (11 Dec 2026): click the list on the left to go to a question. Only where the bench's navigation is allowed; a real game keeps the board's list. |
| Bar, phone model | “iPhone 15 · 393 × 852” | The app's model names with their size (“iPhone 16 / 15 · 393 × 852”) | The shared Phone model list (ui/phone-devices.tsx) names models by family; the same choice drives the editor's previews. |
| Host screen frame | The host room board drawn light inside the dark bench (Bench_2dark) | The host room as it really is, in the organiser's light or dark | The frame shows the real host screen; it follows the same theme as the rest of the organiser's pages. |
| Host screen and phones | Friday Night Chaos at Music Mayhem, 9 players, scores, answers | The game and players on the bench | Content: the bench shows the room it opens. |
| Phones count | Board stops drawing at 4 phones | Up to 99; past 4 the phones column scrolls (two columns, two rows in view) | FEATURES.md: no 4-phone cap. 99 is what a phone's seat name holds (test-seat.ts). |
| Right edge | Nothing | The app's *Feedback* tab | App behaviour: the feedback tab shows on every organiser page (step 9 redoes it). |

## 31–33 Admin sidebar (9.1)

Compared with `scripts/design/manifests/m31.json` (the sidebar and header of every admin board, light and dark). The pages' own content is still the old one until 9.2–9.4.

| Where | Board | Built | Why |
|---|---|---|---|
| Content group | Feedback, Chips & packs, Minigames, Join screen | Also **GIFs (KLIPY)**, after Join screen | App behaviour: the GIF keys page exists and had to go somewhere (owner's choice, 20 Dec 2026). *Minigames* (covers) comes with 9.3. |
| Top row | “Ctrl+K” | “⌘K” on a Mac, “Ctrl+K” elsewhere; hidden on a phone | The key that works on that computer; a phone has no keyboard. |
| Top row, clicked | Not drawn | Opens the **quick jump**: the admin pages (with their counts), Games, Host menu, Join as a player, Patch notes, Send feedback | Owner's choice (20 Dec 2026). No board: it is the editor's command menu (EditorDesktopCommand), the same part. |
| Warning counts (Feedback, Health) | #D97706 | The app's warning colour (`--ui-warn`, #B45309 light, #FBBF24 dark) | The tokens are the one set of app colours; the board's amber is not one of them. |
| Counts | Always a number | Feedback, Live rooms and Health show a count only when it is above 0 | A count that needs no attention is noise (the boards only draw ones that do). |
| Phone | No board | A slim header (menu button, p., title); the menu opens the sidebar as a sheet from the left | Owner's choice (20 Dec 2026). |
| Owner bar on admin pages | None | None: language, the avatar and *Join as a player* are not on admin pages (Join as a player is in the quick jump) | The boards' admin has no owner bar; language stays in the host menu. |

## 31 People, groups, roles and leaderboard (9.2)

Compared with `scripts/design/manifests/m31.json` (Adm_people, Adm_person, Adm_personSimple, Adm_groups, Adm_roles, Adm_board, Adm_addPerson, Adm_newKey) on the check copy filled by `npm run design:check -- people`. The leaderboard's numbers come from a fixed reply (`scripts/design/manifests/fixtures/leaderboard.json`): the check copy has no finished games.

| Where | Board | Built | Why |
|---|---|---|---|
| People list, Mila | Role “Owner” | No owner row | App behaviour: the owner signs in with the owner sign-in, not a personal key, so the owner is not a person on the list. |
| People list, filter | All · Game makers · Hosts · Players | All, one chip per role (the server's roles by name), Players | Owner's choice (20 Dec 2026): the roles are the owner's own, so the chips follow them. |
| People list, rows | 10 rows, then “and 26 more · scroll to load” | 50 rows a page, then “and N more · scroll to load”, loading the next 50 on scroll | Bounded pages (AGENTS.md); 10 a page would mean a request per screen of scrolling. |
| Person page, Role | A flat “Game maker ▾” | The shared Dropdown (bordered) | The app's one dropdown part (DESIGN.md §4); changing a role asks first. |
| Person page, stats | 12 tiles | The same 12, then **More numbers**: each number's place (“#3 of 41”) and the extras (win %, top 3, points, right and wrong answers, duels lost and drawn, each head-to-head game, side-game rounds, last game, the record against the rival) | Owner's choice (20 Dec 2026): the earlier person page showed all of these; the board shows the first 12. |
| Leaderboard, table | 6 number columns | The same 6, then **More numbers**: Win %, Top 3, Points, Right, Wrong | Owner's choice (20 Dec 2026), as on the person page. Clicking a column heading sorts by it. |
| Leaderboard, Sharpshooter | “Joris · 0.18 s” (fastest answer) | The most right answers (“Noor · 297 right”) | No data: answer times are not kept per person. Brainiac is the share right (at least 10 answers), as on the board. |
| Groups, bulk | Not drawn | Quiet **Add everyone / Add all N found** and red **Remove everyone / Remove those found** next to the search; a pager over 50 people | Owner's choice (20 Dec 2026): kept from the earlier groups page. |
| Groups, order | Friday crew first | Groups A–Z; people A–Z | App behaviour: the server sorts by name. |
| Roles, Player only | An editable card | A read-only card (no ticks, no ⋯): people without a role only play | App behaviour: “no role” is not a role the server stores; its rights cannot change. |
| Roles | Game maker, Host, Player only | Also the built-in **Editor** and **Viewer** (cannot be deleted) | App behaviour: every server starts with these two. |
| New key dialog | No QR | A 72 px QR code with “or scan this on their phone” | Owner's choice (20 Dec 2026): scanning is the quickest way to sign a phone in. |
| Phone | No board | Tiles 2 × 2; the list keeps name and last seen; the person page stacks Account over Stats; groups list over members (2 columns); role cards one per row; leaderboard titles 2 × 2 with the table scrolling sideways | DESIGN.md §8 (compact phone screens). |

## 32 Content: feedback, chips & packs, join screen, minigame covers (9.3)

Compared with `scripts/design/manifests/m31.json` (Adm_feedback 8.3 %, Adm_packs 7.8 %, Adm_join 24 %, Adm_covers 36 %) on the check copy filled by `npm run design:check -- content`. Adm_join's difference is mostly the phone (below); Adm_covers' is the cover drawings' own pixels and a few pixels of grid (the drawn covers are step 1.5's).

| Where | Board | Built | Why |
|---|---|---|---|
| Feedback, filter | Open shows every report | **Open** hides Done and Won’t do; **Done** and **Everything** next to it; a second filter All · Problems · Ideas (minigame ideas count as ideas) | Owner's choice (20 Dec 2026): the board's look with today's statuses kept. |
| Feedback, list meta | “Mila · iPhone 14 · …” | The phone (“iPhone”, “Android”) or, on a computer, the browser (“Chrome”), from its browser line; no model | No data: browsers do not say the model. |
| Feedback, attachment | “screenshot.png · View attachment” | “Picture · View attachment” (or Video) | No data: the file's name is not kept. |
| Feedback, detail | Status, device log, Copy, Delete | The same, then the report's kind (a dropdown), what the reporter pointed at, your note and the report's id | Owner's choice (20 Dec 2026): kept from the earlier list, under the board's rows. |
| Feedback, bulk | Not drawn | Quiet **Copy N as text** and **Mark N as done** by the filters (marking asks first) | Owner's choice (20 Dec 2026): kept from the earlier list. |
| Feedback, device log | “Open the 2 min before” | The same when the phone sent its last two minutes with the report; otherwise “None sent” | App behaviour: reports sent before 20 Dec, and from phones that could not send it, have none. |
| Chips & packs, amounts | Start with · Per round played · Daily bonus | Start with · Per round played, then **More amounts** (per point, 1st / 2nd / 3rd place, minigame won, arcade win) and **Save amounts** (only after a change) | Owner's choice (20 Dec 2026): the server has no daily bonus; the other six amounts stay. |
| Chips & packs, cards per pack | Editable | Shown, not editable (4) | App behaviour: every pack holds 4 cards. |
| Chips & packs, chance | A chance per card | Worked out: the rarity's chance shared by that rarity's cards, read-only; the rarity chances, sale, god packs and removing a set are in **Set settings** | Owner's choice (20 Dec 2026): the server draws by rarity. |
| Join screen, logo | A drawn party popper | The emoji 🎉 (or the owner's picture) | Owner's choice (20 Dec 2026): an emoji or a picture. |
| Join screen, form | Picture, logo, line, Save | The same, then **More style options** (the editor's full style controls, in a second card); **Save** only after a change; **Remove** is the red button | Owner's choice (20 Dec 2026); DESIGN.md (remove buttons are red, no text links). |
| Join screen, preview | A plain phone, caption only | The shared phone frame with the **Phone model** picker (iPhone 14 by default, taller than the board's) | AGENTS.md: every phone preview has the model picker. |
| Join screen, preview | White Join button | The look's own accent | The preview shows the saved look; the board's is a mock. |
| Join screen, picture | Shown as is | A thin veil of the look's own background colour over it (35 %) | DESIGN.md (contrast): the look's grey texts stay readable on a bright picture. |
| Covers, Use default cover | Plain text | A ghost button | DESIGN.md: no text links as buttons. It is not red: the picture stays in the media library. |
| Covers, focus | Not drawn | Dragging the big picture (or the arrow keys) moves what stays in view; a hint shows on hover | FEATURES.md (“drag to pick what stays in view”). |
| Phone | No board | Feedback: the list, a report opens over it with **All reports** back; Chips & packs: sets over cards; Join screen: the form over the phone; Covers: the chosen cover's panel over the covers (two a row), choosing one scrolls up to it | DESIGN.md §8 (compact phone screens). |

## 33 System: live rooms, health, device logs, storage, action log (9.4)

Compared with `scripts/design/manifests/m31.json` (Adm_rooms 5.2 %, Adm_health 4.5 %, Adm_logs 6.8 %, Adm_storage 5.8 %, Adm_actions 6.9 %, Adm_roomsDark 5.0 %). These pages show live server state, so the comparison uses fixed replies in `scripts/design/manifests/fixtures/system-*.json` and a stopped clock (`clock:` in the manifest). The rest of the difference is the sidebar's real counts (§31–33).

| Where | Board | Built | Why |
|---|---|---|---|
| Live rooms, tabs | *Live* lists games, rehearsals and arcade rounds | *Live* lists games only (the sidebar's count); *Practice* holds rehearsals and the tryout; *Arcade*; *Everything* lists all. The comparison opens *Everything* | App behaviour: *Live* matches the sidebar's “3”, which counts games only (9.1). |
| Live rooms, second line | “Music Mayhem · question 4 of 8” | “Round 4” | No data: the list does not read each game's scenes. The other lines are the board's (“Lobby · waiting to start”, “Paused by the host”, “Arcade · Tap race”, “Test bench · 3 phones”). |
| Live rooms, Host | A name on every row | “You” for your own games; the editor's name on their practice room; “Name (leader)” for an arcade round | No data: you host every game, and people have no host name of their own. |
| Live rooms, Open as host | On every row | Only on your own games | App behaviour: the server lets you enter only your own rooms as host (security). |
| Live rooms, Close room… | Red text | A red ghost button that asks first (“Close room KX7-Q2M?”) | DESIGN.md: no text links; remove buttons are red. |
| Health, cards | Six cards | The same six, and a card opens its numbers below the cards, with *View live rooms*, *Retry failed updates*, *Clear old updates* (asks first, red) or *Open device logs*, *Mark as reviewed* | App behaviour: the numbers and the fixes from before 9.4 stay (owner, 21 Dec 2026: measure the board's numbers). |
| Health, Rooms and updates | “room updates waiting to be cleared” | “room updates not sent yet”: updates to connected rooms, to retry and old ones of finished rooms together | App behaviour: one number for all three; the card says which in its numbers. |
| Health, the machine | No card | Free disk, memory and processor load are in *Server*'s numbers, and count for its verdict | App behaviour: a full disk on the Pi must still show. |
| Device logs, lines | One line per event | One line per log (a device's report, or a server error), with its level, who, room and what; a line opens the log underneath | Owner's choice (21 Dec 2026). |
| Device logs, level | ERROR, WARN, INFO | ERROR: a server error or a device's problem; WARN: sent with feedback, or with reconnects (its line says how many); INFO: a finished game | App behaviour: what a log says about itself. |
| Device logs, Who | “Mila · iPhone”, “TV · Chrome” | The same, from the seat's name and the browser line; “Host”, “TV” or “Server” when there is no player | Same words as the feedback list (9.3). |
| Device logs, colours | #DC2626, #D97706 | #C81E1E and #A14A07 (light) | DESIGN.md (contrast): 4.5 : 1 also on an opened line's grey. |
| Storage, total | “used on this server” | The same, and “· 41 GB free of 64 GB on the disk” when the server can read it | App behaviour: the free disk was on this page before 9.4. The comparison's fixture has none. |
| Storage, Clean up | “Old room updates, finished practice rooms and unused uploads older than 30 days. 410 MB can go.” | “Files of rooms that ended over N days ago, unused uploads and old room updates of finished rooms. 410 MB can go.” and that it also runs every 10 minutes; what it removed shows after | Owner's choice (21 Dec 2026): files and old updates, practice rooms stay (their scores are history). |
| Action log, tag | Health reviews tagged Content | Health and Storage lines tagged System (only under *Everything*) | App behaviour: the board's own “Ran the clean-up … System”. |
| Action log, who | A name for every line | “You” for the owner | No data: the owner has no person name. |
| Action log, search | None | None (the old page's search is gone) | The board. |
| Phone | No board | Tables become stacked lines; Health one card a row, the verdict's button under it; Clean up's button full width; buttons 44 high | DESIGN.md §8 (compact phone screens), tokens (`--ui-control-phone`). |

## 37 Steps before and after a scene

| Where | The board | The app | Why |
|---|---|---|---|
| Every step, colour 2 | The boards' gold for first place, the crown and the lightning badge | The same gold `#ffc53d` in every look | Style: a look has one accent colour; the gold is the boards' second colour and stays readable on every built-in look. |
| Background and round graphic | The board's own Birthday drawing (small balloons in the corners) | The app's Birthday round graphic, as on the intro and results screens; small text over it gets a quiet panel | Style: the steps use the scene's own Results (or intro) look and its graphic, the one the author chose. |
| Host phone | The step list on a dark page | The same list in the host's page-16 room (app colours, preview, timer and *More*) | App behaviour: host screens use the app's colours; the list replaces the answers list while a step shows. |
| Kickers and counts | “Round 2 · Music”, “Scene 4 of 12”, “Quiz · Q4” | The game's real round, scene number and count (the count only when the way to the end is certain) | No data: the room shows where the game really is. |
| How it works and Scoreboard after the reveal | The step dots on the phone | Only the shared screen gets the side's step dots over them | They are the existing screens (STv_explain, RTv_scores); the phone keeps its own head. |
| Players and points in the check | 6 players, 3,400 pts, answer times 1.8–4.8 s | The check room's 9 players, flat 10-point answers | No data: the check plays a real round. |
| Editor strip (ST_editor), sample players | Letter circles (S, M, J…) and 6 players, Tom with +8 | The room's own avatars; a sample player with 0 points is not among *Who got it right* | App behaviour: the canvas draws the step as the room does; nobody scored 0 and got it right. |
| Editor strip, Results look | “Results look · Birthday” with its swatch | “Results look” and a neutral swatch; it unfolds in the step's panel (background, colours, graphic; on the After side also the old results texts) | No data: the check game has no Results look of its own; the name of a look is not stored with the scene. Owner, 15 Dec: the Intro and Results screens went, so their look is set here. |
| Editor strip, canvas while a step is chosen | Only *Shared screen / Phone* and *Try from this step* | The same tools; *Position*, grid, *Example* and *Game preview* hide while a step shows. *Try* keeps its name (*Try this question*) | App behaviour: those tools edit the scene, not the step; trying starts the scene, so it is named after it. |
| Editor strip on a phone | Preview, strip, panel | The canvas tools (*Screen / Phone*, *Try it*) stay between the strip and the panel | App behaviour: the phone keeps its way to switch device and try the scene. |
| Editor strip, How it works | “QUIZ · Q4” over a centred *How it works* with the step dots | The scene's Intro screen as the canvas already draws it (its chip line and “1 of 2 ready”) | Reuse: How it works is the existing STv_explain screen. |
| Scene bar (SceneBarBoard, SceneBarOverflow), backdrop | The bar on a dotted card | The bar on the canvas area's own background | The boards' card is a presentation backdrop; `m37bar.json` puts the app's bar on the same dots only to compare. |
| Scene bar, thumbnails | The boards' sample steps | Each step as the canvas draws it, in the scene's own look (its Results graphic after the reveal) | Content: the thumbnails are the real steps of the scene. |
| Scene bar, Reveal | A label in the scene's tile | A button: the canvas shows the scene as the room reveals it (a preview, not editable); only for a round with answers to pick (the only reveal the canvas can draw), else it is greyed out | No data: the canvas has a reveal drawing for choice rounds only. |
| Scene bar, when it switches | Thumbnails, stacks, chips | The same, on the bar's own width (a container query); the switch points are worked out from the number of steps per side, so a very long scene name can be shortened (…) a little before the row switches | App behaviour: a container query cannot measure the row, so the app estimates it from the board's sizes. |
| Scene list roadmap (SceneRoadmap), rows | 56 px rows, 34 px icons, list 320 px wide | The Scene editor's 44 px rows, 28 px icons and 250 px list (as built to ST_editor and page 03), with the dots, count, chevron and roadmap of this board | The list was already matched to ST_editor and page 03; this board only adds the roadmap. Long names are shortened sooner. |
| Scene list roadmap, foot | “● Before ● After” and a history button with a count, right | The legend next to the editor's own History button, bottom left (only while a scene has steps) | App behaviour: History is the editor's existing button. |
| Scene list roadmap, step count | A route icon | Lucide's *route* icon, added to the app's icon set | Same icon. |
| Scene list, narrow window | No board | The list as a strip keeps the dots; the roadmap opens only in the full list | App behaviour: the strip has no room for rows under a scene. |
| Scene list, end screen | No board | The last row, under a line: opens the room's end screen on the canvas with its settings beside it, in the calm panel's form; its awards on a line under it | Owner, 31 Dec 2026: edit the end screen like a normal scene. |

## 38 Guides

| Where | Board | Built | Why |
|---|---|---|---|
| Help dialog, laptop | 860 × 660 at the top of the window (y 92) | 860 × 660, centred like Help's other parts | One Help dialog for all five parts; it does not jump when you switch part. |
| Behind the dialog | The Flow drawn as dots and cards | The real editor, as it is | Help opens over whatever is open. |
| Show me bubble | Its own sentence (“Click here to give this scene its own song”) | The step's own words (“Pick “Its own song”.”) | One text per step to write and translate; the ring already says “here”. |
| Show me, step count | “Getting started · step 2 of 5” on the p. menu | “Step 1 of 6” (the tour's first step) | The tour's steps differ from the board's example. |
| Show me on a cutscene | — | For a Points, Players & time or Deciding tab, or the step bar, Show me first selects the first scene that has it | A cutscene has none of those; the board shows a quiz already selected. |
| Show me where the target is not on screen | — | The bubble at the top: *This isn't on the screen right now.* with the step's hint | The board has no such state. |
| A chapter's page | — (home and topic only) | The chapter's drawing, title, its line and topic rows (icon, title, *n steps · for …*) | Clicking a chapter needs a place to land; built from the topic page's parts. |
| Phone, Help sheet | Status bar, grab handle | The sheet from 50 px under the top, no handle | It is closed with × or Esc, not dragged (as Help's other parts). |
| Phone, search | “Search the guides” | The same; the laptop says “…, e.g. own song” | As the boards. |
| Topic list | One topic shown | 36 topics in 10 chapters, written from docs/guides/using-the-app.md | The board shows one topic as the example. |

## 39 Pick teams

| Where | The board | The app | Why |
|---|---|---|---|
| Host screens (TM_make, TM_setup, TM_final) | A new host layout: the step bar in the top bar, team cards, a side panel with *On the shared screen*, *How teams are made*, *Who sets up*, *Who answers*, *Points go to* | The host's existing team columns and tools in the app's colours, with the boards' controls: *Next: Set up*, *Next: Final teams*, *Name the rest for them*, and the steps as the host's roadmap under the screen (as every scene with steps; owner, 16 Dec 2026) | Owner, 16 Dec: the host screen is ignored except for its controls. The side panel's segments would also need server commands that do not exist (who sets up, who answers and where the points go are scene settings). |
| Shared screen, head row | The scene chip and the step bar 34 high at the very top; the steps 6 apart with 6 at the left end and 16 at the right | The usual 66-high head row of every scene (as in the editor); the step bar 5 at each end, a step without a fill 4 on each side, 4 apart | Owner, 16 Dec 2026: the step bar looked squeezed against the top and its spacing was uneven. |
| Phone, Set up and Final teams | *We're ready* and *Ready* buttons | No ready button; a team counts as ready once its name or colour changed | No data: the server has no ready message (rules and messages stay as they are). The phone and the shared screen work it out from the name and colour at the start of Set up, so a reload of the shared screen starts the count again. |
| Phone, Set up colours | Twelve swatches | The twelve swatches, then an *Own colour* row with the app's colour picker (any solid colour; a colour another team has is not sent) | Owner, 16 Dec: teams may pick a colour of their own. The server now accepts any solid `#rrggbb` from a team, not only the swatches. |
| Phone and shared screen, second accent | Gold kickers, *Your vote* chips, crowns | The game look's accent colour | Game look: the shared screen and phones only use the look's colours; the boards' gold is the Studio look's second accent, which the look does not have. |
| Shared screen, Set up foot | *3 of 4 teams ready* | The same count, worked out as above | See the ready row. |
| Host, Name the rest for them | Gives each team not done its colour's name and moves on | Gives each team not done its colour's name (an own colour keeps the team's name); the host moves on with *Next: Final teams* | App behaviour: moving on stays one deliberate tap. |
| Shared screen, 5–12 teams | Four teams only | From 5 teams each team is a compact tile in its colour: its name, its players' faces side by side (the captain's crown on the face) and its status line; 4 to a row | Owner, 16 Dec: the boards' cards do not fit a second row; the names stay for screen readers. |
| Phone, 7–12 teams to join | Four tiles | The tiles go two by two | Every team stays in reach without a long scroll. |
| Phone, Set up celebration | Six emoji and + | The same; the chosen emoji always shows, + types any other, and *Our celebration* (the sheet) still lists all twelve | Same as the board. |
| Phone, Final teams | The band and the captain line only | The same, under the line (your team's letter in its colour) and the round bar's (i) (who is in the team, the captain) | App behaviour: the details stay one tap away from the final teams on. |
| Other languages | — | *Next: Set up*, *Next: Final teams* and the step names (*Make teams*, *Set up*, *Final teams*) are English until translated | Redesign texts are English first (owner). |

## 40 Host round tools

| Where | The board | The app | Why |
|---|---|---|---|
| Right column | 380 wide (page 16 had 360) | 380 | Page 40 is the newer board; the tools need the room. Page 16's other screens are 380 wide now too. |
| Running order, scene head, screen | The board's game (Friday Night Chaos with nine scenes), *Living Sculpture · Challenge · the host judges* | The game being played; the head and the screen as page 16 and the round's own boards build them | Only the Round tab is this page's; the rest is the host room as built for page 16 and the rounds' own pages. |
| Round tab | A small accent bar under the chosen tab | The tab row of page 16 (the chosen tab lifted on white), plus the dot while the round needs the host | One tab style in the host room. |
| Judging, team faces | Coloured letter circles | The players' own faces; a team's first letter on a grey square | The app's faces everywhere (page 16). |
| Photos, phone sheet | Name switch, a strip of tiles, the places, *Skip this one* | The same, plus *Hide from the room* next to Skip | Otherwise the host's phone could not hide a photo. |
| Photos, points | The places and a short field (—) on the card | The same; typing points and Enter gives them (no Give button on the card) | As the board, which has no Give there. |
| Host phone, bottom | ‹ and *Next photo* | The host phone's dock of page 16 (tabs, time, More, ‹ 4 of 9 ›) with *Next photo* | The dock is page 16's; the sheet sits above it. |
| Checks, rows | *Not correct* / *Count as correct* only | The same, and *Undo* on an answer the host overruled | As the board's Sam row. |

## 16 Your words (6.6)

| Where | The board | The app | Why |
|---|---|---|---|
| Behind the dialog | The board's game (Music Mayhem, question 4 of 8) | The host room of the game being played, as page 16 builds it | Only the dialog is this board's. |
| How it opens | Not shown | A row in **Room settings → Host tools** (*Edit…*) and *Your words…* in the host room's More menu | Owner's choice (21 Dec). |
| Which columns | Hangman and Undercover side by side | Only the columns for the word games the game can play; one column fills the dialog | Owner's choice: the panel shows only for a game with Hangman or Undercover. |
| Hangman hint | “3 to 12 letters. Picked at random, never twice.” | “2 to 30 letters. Each round picks one at random.” | The app's rule is 2–30 letters, and a word may come again. |
| *In use next round* | Always next to the heading | Only once words are saved | Before that the game's own words play. |
| Remove ✕ | Grey | Red | Remove buttons are red (owner rule). |
| *+ Add a pair* | Accent text | A real button with a plus icon | No underlined text buttons. |
| *Clear all* | — | Clears the dialog; *Save* commits it (also an empty list: the game's words again) | One place that changes the room. |
| Phone | — | A bottom sheet, columns stacked | The board shows only the desktop. |

## 26 Arcade home (8.1)

| Where | The board | The app | Why |
|---|---|---|---|
| Join with a code | — | Goes to the join screen for a hosted game's room code | Owner's choice (21 Dec): arcade lobbies have no code of their own. |
| Join, a lobby with a password | Players, leader, game and faces before joining; “Mila set a password…”, “Ask Mila for it.” | *Needs a password*; “The leader set a password…”, “Ask the leader for it.” | Owner's choice (21 Dec): a lobby with a password does not say who is in it until you are. |
| Faces | Coloured letter circles | The players' own faces | The app's faces everywhere (page 16). |
| Best results | 0.182 s | 182 ms (each game's own result format) | The same numbers as everywhere else in the app. |
| Play alone | Drive the bus *Needs teams*; Undercover not shown | Drive the bus can be picked; Undercover *Needs 3 players* | Owner, 12 Dec: Drive the bus can be played alone. Undercover needs three players. |
| Play alone, Brick Rally | Starts like the others | Opens Brick Rally's own solo game (custom maps, lives) | Its solo game already had them; its times are not on the boards (maps are not comparable). |
| Play alone, Head-to-head · free play | 8-ball pool | Not here yet | Free play belongs to the tryout bar (8.5). |
| Sheets on a phone | Grab handle, no line under the head | The shared phone sheet's head (title, ✕, a line), edge to edge | One sheet component in the app; it is closed with ✕ or Esc. |
| Key chip, signed in | A button | A label (the name with a key) | Nothing to do there yet; signing out lives on the start page. |
| Bottom | — | The feedback button at the bottom left | It is on every page. |

## 27 Arcade lobby (8.2)

Compared with `scripts/design/manifests/m27.json` (the lobby from fixtures: leader, in teams, watching, and each sheet). Faces, result formats (210 ms), the status bar, sheets and the feedback button as on page 26.

| Where | The board | The app | Why |
|---|---|---|---|
| *No TV needed* line | Under Tap race | Only under games that use a shared screen | It says the phones show a shared-screen game too; Tap race has no shared screen. |
| Choose a game | 19 minigames in the board's order | The app's order, then *Head-to-head · 5* under them | The leader can also start a duel from the lobby. |
| Scores | The lobby's totals only | The totals, then the full results of the round shown in the history | The round's card shows only the top three and you; everyone's result stays one tap away. |
| Lobby settings, password | *Remove* in the accent | *Remove* in red; typing a new password turns it into *Save* | Remove buttons are red (owner); one field both changes and removes the password. |
| Lobby settings, someone else | — | “Mila runs this lobby…” instead of the lock and password, with *Leave this lobby* and *Done* | Only the leader changes the lobby. |
| Invite, someone else | *Lock* next to the status | The status only | Only the leader locks the lobby. |
| Rounds played | The total under nothing | No lobby total under the +points | The totals are in Scores. |

## 28 Arcade round (8.3)

Compared with `scripts/design/check/arcade-round.mjs` (six phones play Tap race on the check copy; the leader's phone with the menu open and both result pages). Faces as on page 26.

| Where | The board | The app | Why |
|---|---|---|---|
| Round screen under the menu | Tap race as drawn on page 28 | Tap race's own phone screen (the minigame kit) | 8.3 builds the leader's menu and the result; the game screens are the minigames' own (step 5). |
| Leader menu | Three tools | Also *Shuffle the teams* while random teams are made; *End now* only while everyone plays; *Stop the round* asks first | The tools a round needs at that moment; stopping ends everyone's round without points. |
| Show on a TV or laptop | — | Opens the screen link (*Open the screen*, *Copy link*) inside the menu, for every game | Any round can be watched on a screen. |
| Result, lobby bar | Players, *Invite players* and *Lobby settings* buttons | The players' faces and count, without the two buttons | Those belong to the lobby; *Back to the lobby* is one tap away. |
| Result, leader's foot | *Back to the lobby* | *Back to the lobby* and *Play again* | Play again (same game, new values) was already there and stays. |
| Result, a player who did not play | *left the round*, no points | *No result*; a seated player who played 0 taps shows *0 taps* and +0 | The round knows who played, not why someone did not. |
| Which games | Tap race | Games with one result per player played alone; team rounds, duels and games with a reveal of their own (the dots, the coin, Hangman's word) keep their own result | Their result shows more than a number. |

## 30 Minigame tryout (8.5)

Compared with `scripts/design/check/tryout.mjs` (a tryout on the check copy as its owner: Tap race on 4 phones, 8-ball free play on 1).

| Where | The board | The app | Why |
|---|---|---|---|
| Big frame | The shared screen | The shared screen, with a *Shared screen* \| *Host screen* switch above it (remembered) | Owner's choice (21 Dec): the host screen's tools (scores, time, Close answers) stay one click away. |
| Strip, host's step | — | The step a round waits for (*Start the round*, *Start with these teams*) next to Replay, while the shared screen shows | A tryout round still waits for the host to start it; the TV has no buttons. |
| Balls | Arcade, Real, Slow | Also *Custom* | 8-ball's own custom ball values stay; they are set under ⚙ *More 8-ball options*. |
| Start | *Racked* | *Left*, *Right* or *Random* (the side the break is from) | The app's 8-ball start is a side and a starting line; there is no other kind of start. |
| ⚙ More 8-ball options | — | Custom ball values, the starting line and a match time (two phones) | Options the tryout already had, kept out of the strip. |
| Two phones, 8-ball | — | *Free play* next to *Play selected* | Free play on one of two phones was there before. |
| Phone model | *iPhone 15 · 393 × 852* | *iPhone 16 / 15 · 393 × 852* | The app's model list. |
| Shared screen, 8-ball | The pool TV board (players, the room's picks) | 8-ball's own shared screen; its bottom row is cut off in the 16:9 frame | The duel's shared screen belongs to 5.5 (open point). |

## 42 Where in the world? (5.7)

Compared on the check copy's minigame tryout (two phones, iPhone 16) and in the editor, against GG_board and GEO_board; rebuilt on the 5.8 map and compared again in a hosted room with nine phones and a TV (22 December: phone live, dropped, result; the three reveal steps on the globe and the flat map; a country answer). The pins on our pictures are wherever the test phones tapped, so they are not the board's.

| Where | The board | The app | Why |
|---|---|---|---|
| A country as the answer (the Brazil board) | Points halve every 500 km | Every 300 km, the standard of the *Europe* preset | Owner, 23 Dec: keep 300 km; an author can change it per scene. |
| Phone, clue bar | The clock (0:21) in the clue bar | The game kit's phone head keeps the time; the clue bar has the clue only | Every minigame shows its time in the kit's head (page 22); two clocks would disagree for a moment. |
| Phone, result | *Try again* under the result card | No button | In a room a round is played once; trying again belongs to the editor's *Try*. |
| Shared screen, step 1 | The globe turns from over the pins to the answer during step 1 | Step 1 turns slowly past the pins and holds there; the turn to the answer starts step 2 (4.2–5.1 s, as the flag lands) | Held at step 1, the prototype's globe faced the answer and hid every pin far from it. |
| Shared screen, steps | The step buttons on the TV picture | Buttons in the host's preview of the screen (the only part of that preview the host can press, like the graph's Replay); the TV shows the same pills as a status | Nobody presses a TV; the room's step drives every screen. |
| Shared screen, tags | *Queenstown* | The answer's full name (*Queenstown, New Zealand*) | A game saves one name for the answer. |
| Shared screen, step 3 | The camera frames the answer and the closest three | It frames the answer's 1,000 km ring and those of the closest three within 4,000 km | Pins across the globe cannot share one view with the answer. |
| Shared screen, country games' reveal (44/03, 04, 09) | The camera already on the answer | It starts on the whole world, flies in close on the answer country, holds 1.5 s, then widens just enough for the other answers | Owner, 24 Dec 2026: the results should pan to the country and zoom in. |
| Neighbours while playing (44/08) | The country in gold on the map | Only its name and flag; no names and, as the standard, no borders on the map; a tap on the country itself is a wrong tap; it turns gold once every neighbour is found. The shared screen shows the whole globe | Owner, 24 Dec 2026: with the country marked you simply see what borders it. |
| Phone, clue bar, a long question | One line, cut off with … | As many lines as it needs; what sits under it moves down | Owner, 24 Dec 2026: *Where is Uvira, Democratic Republic of the C…* was cut off. |
| Phone in a hosted room | The clue bar at the top, the map under it, the button at the bottom | The line (the game's name, time) and the time bar above the clue bar; the map runs to the bottom, the button above it | map-rounds.md: a hosted phone keeps the room's line; the map fills the space under it. |
| Shared screen, head chip | *Round 4 · Where in the world?* | The room's own chip (*Minigame · Where in the world?* outside a round) and *Results* | The chip comes from the room, as on every minigame screen. |
| Phone, result with a far pin | — (the board's pin is 647 km off) | A pin and answer more than 7,000 km apart: the map looks at the middle of the flight path, whole world in view | No box holds both ends on a globe. |
| Flat map, step 3 | The camera zoomed in so far that the 1,000 km ring runs off the bottom | The ring fits on the screen | The same fly-in rule as on the globe; the prototype's flat camera was set by hand. |
| Editor, answer card | *City · Netherlands · 219 km²* | The kind only (*City*), or the spot's coordinates | A game saves the outline and name, not the country or area. |
| Editor, map | The light map as a globe | A flat light map | Easier to place a flag precisely; players still see the globe or flat map the author picks. |

## 5.8 The map foundation (pages 47 and 48)

Compared on the check copy: Look › Map (47/01) with design:compare; the fifteen style cards (47/05–19) and the border checks (48/21–24) against our own map drawn at the board's camera; the slow-map notice (48/10) by its values. The maps on the boards are pictures; around them the screens match.

| Where | The board | The app | Why |
|---|---|---|---|
| Look › Map, nav | A green *New* label next to *Map* | No label | A note for the owner on the board, not part of the screen. |
| Look › Map, Ocean swatches | Sea #0A2F43, land #27667A, borders a blue-grey | Sea #093147, land #205D71, borders the text colour | The board's own formula (assets/geo/map-colours.js) gives these; the swatches on the board were picked by hand. Borders are drawn see-through on the map, so the text colour shows as a blue-grey there. |
| Look › Map, Studio | — | Studio's map uses the board's hand-set purple globe, not the formula | The board sets it by hand (map-colours.js); the formula would give a darker land. |
| Look, preview | The map round's own scene in the scene picker | The made-up Queenstown round, whatever scene is picked | The Map part always shows a map round, also in a game without one. |
| Style cards | A slightly bigger globe and the round's chip | The same colours, glow and stars; the camera and chips come from the reveal | The cards only show the colours; the reveal's camera is 5.7's. |
| Border checks | Answer areas lit up, gold dashes and labels (*Crimea is Ukraine*…) | Our map with our borders: Crimea, Golan, Abkhazia, South Ossetia, Northern Cyprus and Somaliland inside their country, Kosovo its own, Western Sahara and the Palestinian Territories dashed in the border colour, Taiwan its own area without dashes | The fills and labels mark what the board checks. Gold stays the answer's colour (map-rounds.md), so the dashes are in the border colour; country-rules.json draws Taiwan as its own area, not dashed. |
| Phone, slow map | The notice while zoomed out | The notice once the map tries to show detail (zoom 5 and closer) | Zoomed out, our own map is complete; the outside map is only asked for up close. |
| No WebGL | — | A flat simple map (our shapes as SVG), without a globe | Phones without WebGL still play; a globe needs WebGL. |
| Globe sea | A gradient drawn with the globe | A gradient in a circle behind the transparent globe | MapLibre draws one sea colour; the circle follows the globe as it moves. |

## 5.9 Several places in one scene (pages 43, 44 and 46)

Compared on the check copy with design:compare: the Rules tab (46/02), the Places window (46/05), Points (46/09), and the host's Next place card in a live room.

| Where | The board | The app | Why |
|---|---|---|---|
| Places window, From a pack | Pack, Level and Area only | Also *Draw the places: Now / Live in the room* under them | Page 43's live draw needs a place to choose it; the board does not show one. |
| Places window, pack | — | *Places from GeoNames (CC BY 4.0)* or *Wikidata (CC0)* under the picks | GeoNames asks for credit. |
| Places window, map | A fixed world map with round numbered dots | The game's flat map (street detail up close) with numbered teardrop pins, **+**, **−** and *See the whole world* top right (the photo's *Drop a pin* window, and the players' own *Drop a pin* on their phones in the lobby, have the same map, the pin draggable); the left column scrolls when its options do not fit | The owner asked to zoom down to the streets to put a pin precisely (23 Dec 2026); without the scroll, Surprise me's photo sources ran under the footer. |
| Everywhere | Green *New* chips | No chips | Notes for the owner on the board, not part of the screen. |
| Points | The cards *Points for each place* and *A total, split over the places* | Those two as a choice (shown with several places; the total is split evenly, owner 22 Dec), and the cards *By distance*, *Close enough*, *Sliding scale* | How a place scores and how the points spread over the places are two separate choices. |
| Points, steppers | *1,000* | *1000* | The app's number fields show plain numbers. |
| Host, Next place card | A *Start round N* button in the card | No button in the card | The host's primary button starts the next place, as for every step. |
| Rules, clue tiles | Street view, Fog of war, Players can walk, *Then guess a number* | Not shown | They come with 5.10, 5.12 and 5.13. |
| Phone editor, Places (43/09) | Only the list and *Change* | *Change* opens the pack, level, area, *Draw the places*, the search and the credit above the list (*Done* closes them); hand-picked rows have the red bin in place of the dice | The board does not show what *Change* opens; the phone has no room for the window's map, so places are added by search. |
| Phone editor, Places, back | — | The back arrow keeps the changes | Every page of the phone editor saves as it goes; there is no Cancel on a phone page. |
| Street view, search | Within 50 m of the place | Within 50 m, else within 200 m; a lookup that fails says *Couldn't look this up* with **Try again** | Owner, 24 Dec 2026: a pin tapped on their own street found nothing; Mapillary's photos often lie further from a tapped spot. |
| Street view, Google (43/05, 45) | *Google Street View · Later* in Surprise me; street view from Mapillary | Google Street View (Static API, the owner's key in Admin) asked first for street view and Surprise me, Mapillary where Google has none; a Google street plays as four pictures turned with a swipe or **‹** **›**, without walking | Owner, 24 Dec 2026: Mapillary's coverage is patchy; the Static API only for now (an interactive Google viewer may come later). |
| Places window, size | 1040 px wide, the body 584 px high | Up to 1280 px wide and as high as the screen allows (at least 584 px); the map takes the height the picks leave | Owner, 24 Dec 2026: use the available height; no sideways scroll. |

## 5.10 What players see (pages 43, 44 and 46)

Compared on the check copy with design:compare: Configure minigame › Map (46/07), the Rules' Fog of war (46/02), the phone with coastlines, fog and blind (44/27–29) and the fog lifting on the reveal (44/30). The boards' maps are zoomed in on Europe or New Zealand; the room's phone and screen start on the whole globe, so the maps differ in what they show, not in how.

| Where | The board | The app | Why |
|---|---|---|---|
| Phone, full map (44/26) | A *Full map* chip top right | No chip | Every full-map round played so far keeps its look; the chip only says something when the map is different. |
| Phone, the map's chip | Top right, beside the hint | Under the globe / flat switch (coastlines), or first in the row beside it with the hint under it (fog, blind) | The phone keeps its globe / flat switch and zoom buttons, which the boards leave out; the long fog and blind hints get a row of their own. |
| Phone, blind | North bottom right | North left of the zoom buttons | The zoom buttons stay. |
| Phone, coastlines and blind | — | The country under the pin is not shown | It would give away what these maps leave out. |
| Configure › Map | Kinds, One tap clears, Starts as, switch, Country names | Also *The fog lifts by itself*, *Taps cost points* (with fog) and *Shared screen while guessing* | Page 43's options, kept by the owner on 22 Dec; page 46 does not draw them. |
| Configure › Map, Country names | A switch | Off and greyed out with coastlines only or blind (*Never on this map*) | Names would give the country away. |
| Configure › Map, preview | The phone mid-round with fog | The editor's practice phone (*Start practice*) | The preview is the editor's own, as on the other tabs. |
| Shared screen while guessing, *The same map* | — (not drawn) | The map where the clue's picture goes, the picture small beside the question | No board; it follows the clue screen's layout. |
| Reveal with fog (44/30) | *Fog of war* chip top right, a caption at the bottom, the answer as a star, the camera close on the answer | The room's chip, the explanation in the head only, the answer's flag, the whole globe turned to the answer | The reveal's own chip, flag and globe (5.7); the head already says how the fog lifts. |

## 5.11 When it goes differently (page 48)

Compared on the check copy with design:compare: the host during a place (48/13) and the reveal with players without a pin (48/04). Joining halfway, the team pins, a big group's phone result and no connection were not shot: the check copy cannot join a phone halfway, make teams for this scene or cut a phone's connection; they were checked by tests and their values.

| Where | The board | The app | Why |
|---|---|---|---|
| Host, Places (48/13) | Swap and Skip for the place being played, swap and bin for each place to come | The same; *Swap* only on places from a pack (or drawn live), the bin only on places to come, and a line that Skip gives nobody points | A place picked by hand or from a photo has no pack to draw another from. |
| Host, Places, drawn live | — | This place and the one drawn ahead, and that the rest is drawn live | A live draw knows only the next place. |
| Reveal (48/04, 06) | The chip *Place 5 of 8* or *32 players* above the list | The same, a little lower in the head | The room's reveal head sits lower than the board's (5.7). |
| Reveal, captions (48/04, 06, 09) | A caption at the bottom (*No pin: 0 points…*) | No caption | The captions explain the boards; the list says *no pin* on each row. |
| Reveal, big groups (48/06) | Place names on the circles (*Porto 274 km*) | Circles with their number only | No place name is looked up for a group of pins; the closest group opens as before. |
| Phone, teams (48/08) | Teammates' pins with names, *Hold the map to point at a spot*, a ring | The same; teammates' pins are 80 % of your own size | Your own pin stays the one you drag. |
| Phone, no connection (48/12) | *Locked in on this phone* and the sheet | The same, with the time left when Lock in was pressed | — |
| Editor, Players' photos (43/06) | *Say whose photo it is*, *The answer is* and *Players can add photos from their phone* in the right column | The same choices in the Places window's *Players' photos* tab, with *Photos per player* under the switch | The Places window of page 46 replaced the board's editor look; *Say whose photo it is* and the number only matter with the switch on, so they show under it. |
| Street view, phone (45/03) | A drawn white ▲ on the road | MapillaryJS's own arrows along the street | The viewer draws where you can walk; the board's arrow was a stand-in. |
| Street view, shared screen (45/01, 02) | *Round 5 · Street view* chip and the timer | The room's own chip and timer around the scene | They come from the room's frame, as in every round. |
| Street view, Only the host (45/02) | ▲ ▼ buttons on the screen | The host walks in their own preview; the screens follow | The shared screen has no pointer; the host's preview is where the host drags. |
| Surprise me (43/05) | The settings in the right column | In the Places window's *Surprise me* tab, with the pack choices | The Places window of page 46 replaced the board's editor look. |
| Surprise me (43/05) | *3 billion photos* in the Mapillary hint | *Free · credit shown on screen* | A number that changes; left out. |
| Players' photos, the phone in the lobby | No board | A *Your photos* card under the player's own look, with a drop-a-pin sheet | Page 42 only says phones add photos; the owner chose the lobby (22 Dec). |
| Picker, Maps group (46/01, 10) | Nine map games as nine games | Nine entries that are one game (Where in the world?) with nine starting settings | The seven new games are the map game played another way (same places, reveal and phones); one game with presets keeps their settings shared. |
| Hot & cold, shared screen (44/11) | *5 taps · warm* under a player | *5 taps* only | The brief: the shared screen never shows the warm words (they would help the others). |
| Paint it, reveal (44/13) | *The host flips through them* | The paintings flip by themselves, best first, 4 s each | One timing on every screen without a new host action; the host's flipping can come later. |
| Paint it, phone (44/12) | No zoom buttons | The same; on a computer the wheel zooms and Shift-drag moves | Two fingers move the map on a phone; a mouse has one. |
| Which way?, Game tab (46/14) | *From* and *To* as two drop-downs | *From* as a place search; *To* is the round's places | The places card already chooses the places; city A is one place for every round. |
| Which way?, Game tab (46/14) | *Draw both by chance* | Not offered | A new pair each time needs city A drawn with the place; left for later. |
| Whose flag?, Game tab (46/14) | *Flags* count, *Flags from*, *Names on the map* | The places card (count, pack, area) and the Map tab's *Country names* | The same choices already exist for every map game. |
| Where & how many, reveal (44/32) | The number line on the reveal | The same, in the existing three-step reveal; the number shows with the answer | It is the pin's reveal with the number added. |

## 5.14 Territory (pages 44, 46 and 48)

Compared on 23 Dec on the check copy (a script plays lobbies, a map round, Territory and a country duel; board | app | difference in `test-results/design-compare/49/`). Boards 06, 12–14, 19–21, 24 and 25 were not shot (see OPEN_POINTS).

| Where | The board | The app | Why |
|---|---|---|---|
| Phone screens (48/15–20, 49/19–22) | The map edge to edge under a *Territory* head | Inside the room's results frame (the *RESULTS* pill, the map inset) | Owner, 23 Dec: leave it, the phone's menu is being redesigned. |
| Battle, start (44, 48/15) | *First question in 3* before the first question | The battle opens on its first question | A countdown would add a step for the host for every battle; the question's own timer starts at once. |
| Map, team letters (44, 48) | Team letters drawn in the countries | A layer of letters on top of the map, placed from the map's own projection | Our map draws countries from our own shapes; the letters follow when it moves or zooms. |
| Battle, time up (48/17) | *The team's answer* | The most chosen choice, or the middle of the team's numbers or pins | The board does not say how several players make one answer; the middle is fair and can't be pulled by one wild guess. |
| Editor, settings (46/11) | The map preview full size | A small scaled preview of the step | The Teams panel is narrow; the preview is the step's own sample. |
| Editor, step (46/12) | A *Game settings* button | A hint naming *Game settings › Teams › Territory* | The step panel has no way to open another panel yet. |
| Editor, own questions (46/13) | Own questions of any kind | Numbers and choices only | A pin question needs a spot picked on a map for every country; left for later. |
| End screen (44) | *Round 7 of 10* | *After 7 rounds* | A game's number of team rounds is only known as it plays (steps can be taken out, scenes skipped). |

## 5.15 Map games in the arcade (page 49)

Not compared with `npm run design:compare` yet (no browser run tonight); these are the differences known from building.

| Where | The board | The app | Why |
|---|---|---|---|
| Choose a game (49/01), Play alone (49/15) | *Maps · 10* with Street view | *Maps · 9*: Territory is there, Street view is not | Street view needs the editor's lookups (owner, 23 Dec). |
| Game settings (49/03) | *The clue*: Photo, Name, Street view | *Name* only, with a line why | Pack places have no photo; photos and streets are looked up in the editor only (owner, 23 Dec: name only in the arcade, no lookups while playing). |
| Game settings (49/03) | *Places* chips in one scrolling row | The same chips, only the packs that fit the game; *Where* is left out for the Netherlands pack | A flag round can only draw countries, Paint it only areas. |
| How it works (49/05) | *Places 5 · Time each 30 s · At most 5,000* | The game's own How to play text | The existing explanation card is reused; the three numbers are on the lobby card and the settings row. |
| The photo first (49/06) | The photo fills the phone, then *To the map* | The name clue on top of the map | No photo clue in the arcade yet (see above); with a picture the clue's picture still opens big. |
| The answer (49/09) | *Scores* in the dock | *Scores* in the Menu, as in every round | The line is the room's; the answer card already lists the closest three with totals. |
| Leader's menu (49/10) | *End now and count* shows the result page | It ends the round and counts it; everyone is back in the lobby with the round's results | The arcade's existing end; the lobby shows the last round's top three. |
| Result page (49/11) | *Your 5 places* with a small flag per place | A pin icon per place | The places are drawn cities; a flag would need the place's country on the result. |
| Today's five (49/12–14) | Built as a page | Not built | The owner chose no Today's five (23 Dec). |
| Territory settings (49/17) | Four map chips | All seven Territory maps as chips | Every map Territory has can be played as one game; the chips scroll. |
| Turn question (49/18) | *Turn 4 of 10* above the question | The where-in-the-world question as it is, no turn count | The question screen is the existing round; the count shows on the pick screen (*Turn x of y*). |
| Turn questions, *All kinds* | Flag, pin, shape and direction | Flag, pin and shape | A direction question needs a starting place, which a drawn country does not give. |
| Territory alone (49/16) | Each player's own colour and name | The players as one-person teams, named after them (a second *Mila* reads *Mila 2*) | Territory plays in teams; a player alone is a team of one. At most 6 players alone, more play in teams. |
| Country duel (49/23) | The country outlined with a dashed gold line | A solid gold outline | The map draws outlines solid; a dashed line on small countries breaks up. |
| Covers (49/16, 49/20) | Photo covers | Drawn covers: an icon on the game's colours | The covers come from game-covers.ts like every other game; no photos are shipped. |
| Choose a game (49/01), Play alone (49/15) | Long names (*Where in the world*, *Rock paper scissors*) in smaller type | The name cut off with … | The tiles keep one type size for every game. |
| Play alone (49/15) | Territory greyed out, *Needs two* | Not there | Play alone only lists what can be played alone. |
| Lobby (49/16) | *How many teams* 2, 3, 4 | 2 up to 6 (never more than players) | The lobby's existing team choice. |
| A map round (49/07–10) | The map opens flat on the region; the time in the clue card | The globe first; the time in the head with its bar | The map round's existing phone (page 42); only the arcade is new here. |
| Leader's menu (49/10) | *Show on a TV*, *Another place* with a *New* chip | *Show on a TV or laptop*, no chip | The menu's existing text; no other menu item carries a New chip. |
| Country duel (49/23) | The game's header with ☆ Leader | The room's duel bar (*Duel · Country duel*, *THE DUEL IS ON*), as in every arcade duel; *Give up* under the map | Shared by all head-to-head games in the arcade. |
| Country duel, a choice question | (Board 23 shows a pin question) | The four choices two by two in a slim sheet | So the country stays in view above them. |
| Laptop (49/25) | Players' chips top right | The map full window with the clue card at the top left; no chips | The room has no list of who locked in on a phone; left for later. |

## 7.14 Showing off (page 41)

Compared with `npm run design:compare` on 23 Dec (manifest `.local/design-check/m714.json`, all 13 views; the owner said OK on 23 Dec and chose to match the round chip, the filled pictures, the phone vote's title and the gallery's video lengths; the rooms there play a picture round and a vote on it in the dark default look).

| Where | The board | The app | Why |
|---|---|---|---|
| The wall (41/05) | *Everyone's selfies* | *Everyone's pictures* (drawings, videos, uploads) | **No data**: the app does not know what the pictures are of. |
| Gallery, one picture opened (41/12) | Rounded corners on the picture | Rounded corners only when the picture fills the space | The viewer is for looking closely, so the whole picture is shown, never cut (the big screen fills its card, owner 23 Dec). |
| Phone, while the cards show (41/08–09) and the vote on pictures (41/10) | *4 of 9* or *1 vote* on the room bar's line | On its own line under the room bar | **App behaviour**: the room bar belongs to the room, not to this screen. |
| Phone, while the cards show (41/08) | *The host gave you · 2nd place · +6* | Only when the round gave points | **No data** in rounds without points. |
| Phone gallery (41/13) | No filter chips, no *Download all* | The chips, and *Download all* as an icon button in the head | **App behaviour**: the same page as on a laptop; the button keeps its words for screen readers. |
| Gallery rows (41/11) | *Written answers · Team sounds · Results* as download rows | The same rows; written answers open to read, a team sound plays in its row, the standings are under the *Results* chip | **App behaviour**: listening and reading without downloading. |
| Timed show, a video that won't load | (The board shows a host-led show) | In a timed show the card keeps its time; the room only skips it when the host leads the show | The timed show's clock is shared by every screen, so one card can't be cut short for everyone. |

## 50 Phones in a round: the line (10.1)

Compared with `npm run design:compare` on 23 Dec (manifest `scripts/design/manifests/m50.json`: 02–15 and 18–20 of page 50, option A; sizes, languages and Bigger text in `.local/design-check/m50x.json`). Within 2–7 % of the board: 03, 04, 05, 06, 09, 10, 13, 14, 15, 20. The rest differ by their content (sample players, map zoom, which team you are on) or by bodies that come in later steps (18, 19: 10.4, 10.5).

| Where | The board | The app | Why |
|---|---|---|---|
| Map rounds (50/09) | *Where in the world?* as the line's name | The play preset's name (*Whose flag?*, *Where in the world?*…) | **Game's text**: the name of what is played; a flag round is not called *Where in the world?*. |
| Pass the pencil (50/11) | The drawing a fixed size, the caption under it | The drawing grows into the room the bar left | **App behaviour**: the drawing fits the phone (as on every drawing screen); bigger is easier to draw on. |
| The round's mark (50/04) | A lightning bolt for Speed run | The minigame's own cover icon and colour (a flag for Speed run), or the cover picture the owner uploaded | The same mark as on the minigame's cover everywhere else. |
| React strip (50/14) | Emoji drawn by the board's font | The phone's own emoji | **Style**: emoji come from the phone; the buttons are the board's 42 × 44 at 29 px. |
| React strip on the smallest phones (320 wide) | Six reactions | Five; the sixth is under + | Six, +, × and the margins do not fit in 320 px without making the buttons smaller than a finger. |
| Break in the line (50/15) | A coffee cup | The style's break mark (the cigarette in the standard looks; a game's own mark when it set one) | **Style**: the same mark as on the break screen. |
| Time in the line | Always *0:12* | The style's own clock face where it has one; an author's own timer text (*Hurry! 0:12*) stays | **Style** and **Game's text**. |
| The line in a vote, a plain round, the explain screen | The time or nothing | Also the round bar's chips under it (the vote's count, *0:00*) | Those screens are rebuilt in 10.3 and 10.9. |
| Challenge's line | *No timer* | No time | Nothing to count; the challenge card already says so. |
| The line on the *How to play* and results screens | *How to play* / *Results* in the time's place | No text there | The screen's own heading already says it. |
| Chat when it is off | (Board 07 shows the chat button) | The chat button next to *Ada is choosing…* only when the host allows chat | The room's chat setting. |
| Menu's dot (50/16) | A dot for something new | The dot for a challenge, your move or unread chat | (Unread chat since 10.2.) |
| Host's own phone | (No board) | The same line | One line on every phone in the game. |
| Connection | (Board 50 has none) | The connection dot stays hidden during rounds | Page 53's connection pill comes in 10.5. |

## 51 Phones: one sheet for every menu (10.2)

Compared with `npm run design:compare` on 23 Dec (manifest `scripts/design/manifests/m51.json`: 01–05, 07–10, 14–16, 18, 24, 25; 320 × 568 in `.local/design-check/m51small.json`). The menu (01–05), React (14) and This phone (16) are within 12–20 % of the board, the rest differ mainly by the check room's data (4 players, no points yet, no GIF key).

| Where | The board | The app | Why |
|---|---|---|---|
| Scores (51/07, 08) | *After round 6 of 9* under the list | Nothing there | The app does not know a game's number of rounds while it is played (a game can branch); nothing to show yet. |
| About this round (51/25) | *Question 4 of 9* | *Question* (*Question 2 of 3* in a scene of several parts) and the round's own how-to text | Same: no game-wide round count; the parts of one scene are counted. |
| Side games, Challenges (51/19–22) | Pages of the same sheet | Their own sheets, opened from the menu rows (Challenge someone is the Challenges sheet's next page) | Each opens straight from the menu, the lobby or a player's row; × goes back to where you were. |
| Chat when it is empty | (Board shows messages) | *No messages yet* with how long chat and pictures are kept | The note the old chat showed always, now only when there is nothing yet. |
| GIF button in the chat | Always | Only when the owner added a GIF key (Admin → GIFs) | The GIFs come from KLIPY and need its key. |
| GIFs (51/13) | Search and the grid | Search, *Trending* / *Reactions* tabs, the grid, *Powered by KLIPY* | KLIPY's terms ask for its name; the tabs were there before. |
| Microphone (51/17) | Bars in fixed heights | 15 bars lit by how loud it is, each its own height | The bars show the real level. |
| Players (51/09) | Message and challenge on every row | Message only when chat is on, challenge only when side games and challenges are on and it is not your turn in a round | Room settings. |
| Feedback (51/24) | *Tell us* opened from This phone | The same; the send stays off until the title says something | The feedback form's rule. |
| The lobby's bar | (Page 50 board) | Kept: Menu · Scores · React · Chat · Sounds; *Menu* opens the same menu sheet | Page 50: the bar is the lobby's. |
| Wider screens | (Phone boards only) | The sheet floats 16 px above the bottom with all corners round, at most 560 px wide | A sheet the full width of a laptop is hard to read. |

## 53 Phones: your answer is in (10.3)

Compared with `npm run design:compare` on 23 Dec (manifest `scripts/design/manifests/m53.json`: 02, 03, 05, 08, 12, 13, 14; 320 × 568 and *Bigger text* in `.local/design-check/m53x.json`). 02, 03, 05, 12 and 13 are within 3–10 % of the board; what is left is the data (other faces, the time) and 14's top (below).

| Where | The board | The app | Why |
|---|---|---|---|
| The flash (53/02) | *Your answer is in!* | The game's own text for it (*Your vote is in!*, *Your answer is in for the team!*, or what the maker wrote) | **Game's text**: a maker's own words stay; a drawing says the game's answer text, not *Your drawing is in*. |
| A drawing (53/08) | The drawing, then the row | *Add a caption* stays between them | Captions on drawings are newer than the board and stay. |
| Too late (53/13) | Only after the clock ran out | The same row while the round still takes late drawings and once it is closed; a round that is not a question (a party choice) keeps its *Time's up* button | One row for every question round; a party choice is not answered on the row. |
| The line's mark (53/05, 08, 09) | A mark per kind of round | A list for an order, a brush for a drawing, a heart for a vote, a pencil for writing, sliders for a guess; a question, an upload, a zoom-out and a scene of several parts keep their words | Those have no mark on the board; a team's or a minigame's own mark goes first. |
| Many players | (Six on the board) | Five faces and *+N* above six; on narrow rows (320 wide, *Bigger text*) the faces overlap a little | All six places still fit next to the count. |
| A minigame (53/11) | Your time big, the target in a chip, the time left in the line | The same for Stop the clock (done in 10.4); other games keep the kit's tick and *Done! …*; Stop the clock's line shows no time left | Only Stop the clock has a board; it never shows how much time is left, so its time can't be guessed from the clock. |
| No connection (53/14) | *Reconnecting* pill at the top | The room's own connection bar | The pill comes in 10.5. |
| Captain (53/12) | Chat button | Only when the host allows chat | The room's chat setting. |
| How to play | (No board) | *Ready* uses the same row, with who is ready | One row for “you are done, waiting for the others”. |
| Screen readers | *Your answer is in, 4 of 6 answered* | The game's text, *Locked.* or *No connection, trying again.* when so, then *4 of 6 answered* (and *you can still change it* while it can) | The row is one status message. |

## 53 Phones: your result (10.4)

Compared with `npm run design:compare` on 23 Dec (manifest `scripts/design/manifests/m53r.json`: 11, 15–20, 22, 24–28). 11, 15, 16, 17, 20, 24 and 28's layout are within 4–11 % of the board; what is left is the data (other faces, points and places). 21 (vote) and 23 (pick a player) have no manifest entry yet: their result is the same layout as 20 and 22.

| Where | The board | The app | Why |
|---|---|---|---|
| Points (all) | Shown with the result | Nothing at 0 (never “+0”), minus points in red | A 0 says nothing; a correction can be minus. |
| Poll (53/18) | Faces under every bar | Faces only when each player answered alone (the server sends who picked what then, after the reveal) | A team or a captain answers for others: no face is right then. |
| Drawing or photo (53/22) | Points as a sticker | The same; a drawing round without points shows *No points this time* and no sticker | No points in the data. |
| Minigame (53/24) | A medal with your place | The same for a place of 1–3 (gold, silver, bronze, as everywhere) and a plain disc after them; a game with a picture of its own (the dial, the graph, the circle) keeps it under smaller medal and points | Other places and games have no board. |
| Minigame (53/24) | Chips for the target and yours | Stop the clock only; other games keep their facts as cards | Only Stop the clock has a board. |
| Minigame (53/24) | — | No *Look at the screen for everyone's places* | The board has none; the places are on the screen and behind Scores. |
| Heads or Tails (53/25) | The coin still | The same when a shared screen flips it; with no screen the phone still plays the flip itself, then the pick | The flip is the reveal when nothing else shows it. |
| Scores (53/27) | Arrow for who moved | The same; how many places is said to screen readers | The board shows only the arrow. |
| Scores (53/27) | The line says *Scores* | The scoreboard scene's own name (its *Standings* unless the maker wrote another) with the trophy | **Game's text**: a maker's own words stay. |
| The end (53/28) | Photos and Awards | The same; *Leave room* is no longer under it (it is in the menu); Awards shows the awards on the phone and is pressed while open (tap it again for your result) | The board has no second state for Awards. |
| The end (53/28) | *Nice game, Mila* | The same, a new text without the full stop | The old sentence had one. |
| The end, no awards | — | Photos alone | Nothing to show behind Awards. |
| Place card | Pinned at the foot | Not in the arcade (it has its own place bar) | Page 49 has its own. |

## 53 Phones: while you answer and in between (10.5)

Compared with `npm run design:compare` on 24 Dec (manifest `scripts/design/manifests/m53w.json`): 29 put in order 10.6 %, 30 number 7.1 %, 31 writing 13.9 %, 32 vote 12.1 %, 34 how to play 7.9 %, 35 get ready 4.3 %, 38 paused 3.5 %, 39 break 8.5 %, 40 lobby 14.4 %, 41 connection 15.7 %; what is left is the data (other faces, codes, times, the order the server shuffled).

| Where | The board | The app | Why |
|---|---|---|---|
| Put in order (53/29) | No arrow buttons | The same; the grip is a button that moves its row with the up and down arrow keys | Keyboard and switch users need a way without dragging. |
| Writing (53/31) | The count of characters left | The same; screen readers hear *111 characters left* | The bare number says nothing read out. |
| Writing (53/31) | — | No ring around the card while typing | The board has none; the caret shows where you type. |
| Answer button (53/29–31) | *Save*, *Send* | The same, unless the maker changed *Save answer* in Look › Texts: then the maker's text | **Game's text**: a maker's own words stay. |
| Vote (53/32) | A time | No time when the vote has none | The board's vote is timed; most are not. |
| How to play (53/34) | Steps for Stop the clock | Three steps for every minigame (English only for now); a maker's own explanation, or a changed *how to play* text, shows as written with the cover and name, as before | **Game's text**; functional change 7. |
| How to play (53/34) | The faces of who is ready | The same; *2 of 6 ready · starts by itself in 10 s* is read out, not shown | The board shows no line. |
| How to play (53/34) | — | A team round adds how the team scores as a third chip | It moved here from the team card (page 50). |
| Get ready (53/35) | The line has only the game's name | The line keeps the round's mark and its time | It is the round's own line (page 50), the same all through the round. |
| Eyes up and Listen (53/36, 37) | — | Not compared: the app has no question whose answers wait for the clip yet | That is 10.9 part 5; the screens a phone shows now (a video or song with nothing to answer, a scene that shows nothing on phones, a zoom-out picture) have the board's eye, arrow and bars. |
| Break (53/39) | *Break* and a countdown (4:12) | The game's break title (*Smoke break!* unless the maker wrote another) and how long the break has lasted, counting up | **Game's text**; a break has no set length to count down from. |
| Break (53/39) | A plain cigarette | The game's own break picture or mark, else the drawn cigarette with its ember and smoke (page 21) | The game's own picture stays. |
| Lobby (53/40) | *Chat* in the bar | Only when chat is on in the room | The room's setting. |
| Lobby (53/40) | Your name | A maker's own lobby title (Look › Texts) in its place | **Game's text**. |
| Connection (53/41) | — | *Saved*: a dash until the phone has sent something | Nothing was saved yet. |

## 52 Phones: side games on your own (10.6)

| Where | Board | Built | Why |
|---|---|---|---|
| The list (51/19) | ‹ back in the sheet's title row | × only | The list is its own sheet (from the menu or the lobby's *All*); × goes back to where you were. |
| The list, Leaderboard tile (51/19) | *You're 3rd* | *Who won the most* | The place needs the leaderboard, which loads only when it opens. |
| Against someone (51/20) | Brick Rally | The country duel | Brick Rally is not a head-to-head game here; the country duel is (page 49). |
| A game's (i) (52) | The odds or the rules | Slot machine: the odds; blackjack: its rules; the others: your chips and how to earn them, as before | Those pages have no board of their own for (i). |
| The odds (52/03) | — | With chips off the middle column is *Times your bet* (×10) | Nothing is bet then. |
| Your collection (52/17) | A page of its own | A sheet over the pack page | The page bar stays the game's (‹ goes back to the list); same content. |
| Opened pack (52/16) | *Two new, one epic!* | *2 new, one epic!* | Numbers in digits, as in every other count. |
| Roulette's bets (52/13) | Its own table | The table of the hosted round, unchanged | The hosted round's phone is one of the minigames (10.9); one table everywhere. |
| Roulette spinning (52/14) | — | *No more bets* until the answer is in | The wheel only turns once the server has drawn the number. |
| Leaderboard (52/18) | Faces | No faces | The leaderboard rows carry no look; names, best win and the one number are as on the board. |
| Blackjack, dealer's turn | *Dealer's turn* while the dealer draws | The result at once | The server plays the dealer's cards in one go. |
| A vote's result on a phone (53) | Your own result only | Under it, *What everyone sent*: the entries with whose they were and their votes (open without a shared screen, folded with one) | Whose entry was whose is the point of the reveal; without a screen nothing else shows it. |

Compared with `npm run design:compare` on 24 Dec (manifest `scripts/design/manifests/m52.json`): 51/19 23 %, 51/20 24 %, 01 slots 17 %, 03 the odds 13 %, 04 heads or tails 6 %, 06 blackjack 5 %, 12 how it works 12 %, 13 roulette 51 % (its table, above), 15 a pack 28 %, 17 collection 86 % (a sheet, above), 18 leaderboard 19 %; what is left is the data (other numbers, items found, names). The dealt and played states (02, 05, 07–11, 14, 16) are not in the manifest: the server shuffles them.

## 52 Phones: against someone (10.7)

| Where | Board | Built | Why |
|---|---|---|---|
| Challenges (51/21) | ‹ in the title row | × only | As the side games list: its own sheet. |
| Challenges, a challenge for you (51/21, 51/06) | Only the row | The game's settings under the row (pool, Brick Rally, *First to*) | You see what you accept before Play. |
| Challenges, a declined or taken-back one | — | Under *Finished*: *Noor said no*, *You took it back* | The list keeps them until the room's clean-up. |
| Challenges | — | *Games and replays are only kept while the room is on.* under the list | As before. |
| Challenge someone (51/22) | No how-to-play text | The chosen game's rules in one small line | Players see what they challenge to. |
| Challenge someone, the country duel and creature duel | — | Map, *First to* and team size as before | Each game's own settings stay (phone.md). |
| A challenge comes in (51/06) | Play accepts it | Play opens the challenges, where the row's Play accepts | The settings and the chips needed are on the list's row. |
| Match line, 8-ball pool (52/25) | *Breaks*, *Waits* under the names | Nothing under the names | Pool's own head says whose shot it is. |
| 8-ball pool (52/25) | Upright table, power left, fine aim right, potted balls above, Assist/Swap/Rotate in ⋯ | The pool board as before (sideways table, Rotate table for upright) inside the new frame | The pool board is shared with room duels and the shared screen; turning it upright is its own piece of work (OPEN_POINTS). |
| Creature duel (52/24) | The creature as a big picture beside a health card | The cards as before, the moves side by side at the bottom | Kept for now (OPEN_POINTS). |
| Brick Rally (52/26) | *Slide here to move* pad under the board | Steer on the board itself (or the arrow keys), as before | Same controls as now (phone.md). |
| Brick Rally, the end | Replay card | Both times, no replay | Brick Rally keeps no replay yet (OPEN_POINTS). |
| Chess (52/22–23) | Nothing above the board | *Joris took: –* and *You took: –* above it, the last move under it | Taken pieces and the last move (phone.md). |
| Tic-tac-toe (52/21) | No line under the board | *You are ✕ · three in a row wins* | The same board serves duels in a round, which have no ⋯. |
| The end (52/28) | *Joris wins* | *Joris wins!* | The text all duels use. |
| Give up? (52/30) | *Joris wins, and gets the 25 chips.* | *Joris wins the match and the 25 chips. You can't undo this.* | The text duels use. |
| ⋯ (52/29) | Chat with Joris always | Only when the room has chat | Room settings. |
| A duel in a round | — | No match line or ⋯; *Offer a draw* and *Give up* stay at the bottom, Give up asks on the same sheet | The round's own screen names the players. |

Compared with `npm run design:compare` on 24 Dec (manifest `scripts/design/manifests/m52c.json`): 51/21 39 % (one challenge where the board has four), 51/22 19 %, 19 rock paper scissors 15 %, 20 both at once 14 %, 21 tic-tac-toe 20 %, 22 chess 27 %, 23 chess waiting 35 %, 24 creature duel 37 %, 25 pool 58 % (above), 26 Brick Rally 45 %, 27 you win 28 %, 28 you lose 28 %, 29 ⋯ 25 %, 30 give up 28 %. The other phone in the script plays its own moves, so some boards show a different move.

## 52 Phones: your look (10.8)

| Where | Board | Built | Why |
|---|---|---|---|
| Draw (52/35) | 14 colours, 7 a row | The 16 drawing colours, 8 a row | The drawing palette the rounds use. |
| Character (52/31) | — | *Character* under the face when a photo or drawing is in use | The way back to the character from a picture. |
| The host changing a player's look | — | *Cancel · Save* on top, *Surprise me* under the face, as before | The host's screens stay as they are. |
| With *Players confirm their look* on | Done | *Save my look* | The room waits for it. |

Compared with `npm run design:compare` on 24 Dec (manifest `scripts/design/manifests/m52look.json`): 31 character 27 %, 32 colour 30 %, 33 hats 30 %, 34 photo 17 %, 35 draw 28 % (before the accent tabs; the script's character is a random one, the board's purple).

## 53 Phones: the other rounds (10.9)

No boards: built by the rules of page 53 (pick, answer in, result) and shown to the owner as pictures (manifests `scripts/design/manifests/m109a.json` to `m109e.json`).

| Where | Board | Built | Why |
|---|---|---|---|
| Most likely to… | 53/10, 33, 23 | Rebuilt to these boards with the other card rounds | It shares the pick-a-player tiles with Who wrote this?. |
| 8-ball pool, sideways | — | The match frame keeps the sideways table | The upright table (52/25) is an open point. |
| Duels with stakes | — | The stake chips stay above the pick | Players need to see what they bet with. |
| Territory | — | Unchanged | Its own phone was built in 5.14 and has its own boards. |
| Song and video rounds | 53/36, 37 | The answer is open while the clip plays, with a speaker or screen mark in the top line | There is no setting to open answers after the clip. |

## 55 Dropdowns: the part itself (11.1, part 1)

Compared on 23 Dec with `npm run design:compare` and side by side at full size: 55/06, 07 and 14 on `?components=dropdowns&view=06` (07, 14; 06 and 07 with `--dark`), 15–18 on `view=15`…`18`, and the phone sheet (55/09, 10) on `?components` at 390 × 844. The places in 55/01–05 and 08–13 are part 2.

| Where | The board | The app | Why |
|---|---|---|---|
| Hints under the names (06, 14) | Break after “The last row” and “nothing” | Fit on one line | The app's Inter sets a little narrower than the board's; same size and weight. |
| Or no dropdown (06) | Track 40 px, 13 px labels | The app's `Segmented`, 34 px | That part has its own board (page 00, UiSeg) and is used across the app; not changed here. |
| Game styles (15–18) | Inter in Party, Pub quiz and Bright & playful | The style's own font (Pub quiz serif, Bright & playful rounded) and text size | **Style**: fonts and text size belong to the game's style. |
| Bright & playful (18) | Tick and chosen icon in a darker orange (`#C2410C`) | The style's accent | **Style**: a style has one accent; the app has no darker text colour of it to use. |
| Corners in a style | Party and Bright & playful 14 / 20, Clean 14 / 16, Neon 6, Pub quiz 10 | The same, worked out from the style's corner (field at most 14 px, list at most 20 px) | **Style**: a style with other corners gets its own, capped the same way. |
| Mouse over, keyboard, open (07) | Drawn still | Real states; the picture shows them with a class on the components page | A still picture can't hover or focus. |
| Phone sheet | Closes with × or a tap outside | Also follows Esc; it does not follow a finger dragging it down | Dragging the menu sheets (10.2) is not part of the dropdown yet. |

## 55 Dropdowns: Places (11.1, part 2)

Compared on 23 Dec with `npm run design:compare` on the check copy, at full size: 55/01–05 (1440 × 900, dark, the Places window on *From a pack*) and 55/08–13 (390 × 844, dark, the phone page). Their manifests were made for this check (`.local/design-check/m55.json`, `m55ph.json`). Left out of the table: the map and the eight places behind the window, which the board says stay as a picture (“The map and the eight places behind it don't change”), and the board's chosen values (Japan, Hard), which are fixture.

| Where | The board | The app | Why |
|---|---|---|---|
| Country list (01, 08) | Afghanistan, Albania, Algeria… | Also Åland after Afghanistan | Åland is one of the app's answer countries (its own place in the pack), and sorts by the language's own order. The board's list misses it. |
| Numbers in yellow (08–12) | Yellow under 8 while the scene wants 1 | Yellow only under the places the scene wants | The board's numbers were made for 8 places on every view; the rule is “a number below the places you want”. |
| First result while typing (02, 09) | No row marked | The first row is marked | Enter chooses that row; the mark shows which one (the keyboard rule of the part itself). |
| Fields on a phone (10–13) | 40 px | 44 px | The spec and DESIGN.md: 44 on phones, the smallest place to tap. |
| Tabs on a phone (13) | One line; *Players' photos* cut off | A long name takes two short lines | The spec's small mistake: the four tabs do not fit on one line of 12 px at 390 px; this way every tab shows all of its name. |
| Source line with Landmarks (03) | *Places from GeoNames (CC BY 4.0)* | *Places from Wikidata (CC0)* | The landmarks come from Wikidata; the app names the pack's real source. |
| *Now* / *Live in the room* under the picks (01–05) | Shown down to 160 px above the bottom | Cut 18 px higher | The Places window's own space at the bottom (page 43), not part of this step. |
| Flags | Oman, Saint Barthélemy: a plain box; North Korea too | Oman and Saint Barthélemy a plain box; North Korea has its flag | North Korea's file was renamed on Wikimedia Commons (“Flag of North Korea (2026–present).svg”, public domain); `npm run geo:flags` now follows renames, so it is back, also in Whose flag?. Oman's file is not public domain, Saint Barthélemy's is CC BY 2.5. |

## 55 Dropdowns: the other lists (11.1, part 3)

The 27 browser lists in 18 files are the app's dropdown now, each as the kind the board's table “Where they go” names. Compared with 55/06 (the kinds) after the change; the lists themselves have no board in place.

| Where | The board | The app | Why |
|---|---|---|---|
| Compact fields (Music & sounds page, mixer, step bar, song bar) | Field 40 px | 28–30 px, as the row they sit in | Those rows were drawn on their own boards (MU_mixer, the step bar) at that height; the list that opens is the board's. |
| Mixer: when the song starts and stops | Name with a line | The time goes in the line (*Scene opens* · 0:12); the field shows the name only | The field used to read “Scene opens · 0:12”; the time is the line under the name now. |
| Moment sounds in the room | “Same as the game, Off, Soft percussion…” in groups, *Upload a sound* | The same, plus *Library…* as the last choice, and ▶ next to the field stays | The room could already pick from the library; nothing is taken away. The footer says the app's existing *Upload audio…*. |
| Mixer's *Change* menu | — | Restyled only: the same rows, chosen colour and ▶ as the dropdown; still a menu | The spec: the existing sound picker keeps its behaviour and gets the look. |
| Who starts in Pool | “A short list” (table) and two buttons (Or no dropdown) | A short list | The board shows it both ways; the table (“Where they go”) puts it under short list, so that was followed. |
| What to count, Also ask | Icons | Icons from the app's own set (Lucide 0.469.0) | The set has no thermometer, bike or traffic light: sun, route and a dot stand in. |

## Difficulty and names on the map (owner, 24 Dec 2026)

The owner asked to check whether the games are too easy, and for a difficulty setting where settings are picked. No board shows it.

| Where | The board | The app | Why |
|---|---|---|---|
| Game tab's Rules, Configure minigame, the arcade's Game settings | No difficulty | *Difficulty*: Easy, Normal, Hard on top, for the games where it means something | The owner's request; it fills in the settings under it. |
| Arcade map games: *How hard* (page 49, board 03) | *How hard* · Easy, Medium, Hard | *The places are* · Easy, Medium, Hard | *Difficulty* now sits above it; this row is only about how well known the places are. |
| The pin's phone map with a name as the clue (page 44) | Town and country names after zooming in | Country names only; no names when a country is asked | Zooming in showed the asked name itself. |

## Draw the border (owner, 24 Dec 2026)

A tenth map game the owner asked for after the boards were made; no board shows it. It uses page 44's phone, shared screen and reveal.

| Where | The boards | The app | Why |
|---|---|---|---|
| Picker's Maps group, arcade's Choose a game (46/01, 49/01) | No such game | *Draw the border*, after Paint it | The owner's request. |
| Reveal (44/13) | One painting at a time | Everyone's lines at once, then the real border in gold | Lines do not cover each other as paintings do. |

## 54 Draw together (11.2)

Compared on 25 Dec 2026 next to the boards on `?components=together` (view=…), in the editor and in real rooms with four phones.

| Where | The board | The app | Why |
|---|---|---|---|
| Letters, faces, team colours | Inter, the board's characters | The style's own font, the app's players and the team's own colour | As on every screen. |
| The step line of the host | Ticks only | The current step also has the app's pin mark; *How it works* is in it only when this screen showed it | The step line of every other round. |
| *New ideas for Jets*, *Play it again* | On the board's own places | New ideas under *More*; Play it again next to the clock while a drawing is up | The host's bar has one main button; the rest goes where it goes in other rounds. |
| *Will you draw her part too?* | her | *that part* | The app doesn't know what someone wants to be called. |
| The + after your third picture | Stays | Goes away | Three is the most; a button that does nothing is worse. |
| The clock | One per step | The round's own timer, set again at each step | Pause, *+30 s* and *Set…* then work as in every round. *Timer* is gone from *Text & timing*: the times are under Settings. |
| Team bars on the phone | — | The game's standings plus what this round has given so far | Otherwise the bars would only move after the round. |
| A team of more than eight | — | Two papers per turn, so nobody's part gets too small (with one scene: smaller parts) | Not on a board; a part must stay big enough for a finger. |
| Joining halfway | — | Into the smallest team, with a part from the next scene on | Not on a board. |
| Empty parts, empty drawings | — | A part nobody drew stays white; a team that drew nothing is skipped | Nothing to guess. |
| Three or more teams | — | The team that drew earns once, for the best guess | Otherwise drawing pays more the more teams there are. |
| A tie in a team's vote | — | The captain's choice, otherwise the first | Not on a board. |
| Without a host (arcade) | — | It goes on by itself and the team that drew decides | Nobody else can. |
| A phone with the host controls | — | It can go on, but not judge | It is also a player's phone, and would see the ideas. |
| *Your words*, *Pick teams* and other tabs in it (24) | Three tabs | Tabs only when the game has Draw together, and only the lists it can play | Other games keep the two columns they had. |
| Drawing ideas in the editor (28) | No language | A choice of language under the ready-made ideas | Hangman and Undercover have it in the same place. |
| Badge with few ideas | — | *4 · ready-made ones fill up*, or in amber *4 · 6 needed for 2 teams* when that is off | The board only shows enough. |
| Game gallery | — | Each scene is a tile; opened it moves, with everyone who drew it. The download is the first picture as PNG | The spec asks for the gallery; no board shows it. |

## 56 Getting ready (11.3)

Compared on 25 Dec 2026 with `npm run design:compare` on `?components=ready` (screen=phone, sheet, tv, host; kind=…) and in a real room.

| Where | The board | The app | Why |
|---|---|---|---|
| Letters | Inter | The style’s own font (the computer’s) | The app loads no Inter; every screen looks like this. |
| The map round comes too soon | A ring with 3, the pin and *Where in the world?*, *With a simpler map* under it | The countdown of every minigame (*Get ready… 3*), with *With a simpler map* in place of its usual line | That countdown is the game kit’s; only the line belongs to this step. |
| The note after Start | White, in the middle | The app’s own toast at the bottom right, with the ring | The spec: use the toasts that exist. |
| A phone that cannot draw the detailed map at all | — | *Simpler map* in the sheet, without *Try again* | Trying again would never help there. |
| A page opened during a map round | — | The round’s first map waits up to 3 seconds for the files, then the simpler one | Otherwise every reload in a round would give the simpler map. |
| What the ring counts | — | The library, its worker and the country shapes, by their size unpacked | The browser does not say how much of a packed file is in. The street detail comes from outside while playing and is not counted. |

## 58 How it works (11.4)

| Where | The board | The app | Why |
|---|---|---|---|
| Letters in Studio | Inter | The style's own font (the computer's) | The app loads no Inter; every Studio screen looks like this. A name can break over fewer lines (*Rock paper scissors* in two). |
| Phone, top line | Name and time only | Menu before the name and React after it; the name gets smaller when it does not fit between them | Page 50's line is on every round; without Menu nobody could leave or change anything here. |
| Phone, the faces | Four | At most six, who is ready first | One line, also on a narrow phone. |
| Points at stake switched on for a minigame, without words | — | The poster and steps, with the points chip next to the time | Only a maker's own words replace the poster. |
| Paused on the shared screen | — | Everything stands still where it is | The spec asks for a pause that freezes; no board shows it. |
| Words in the pictures (*Wait*, *TAP*, *Germany*…) | English | In the app's language, in smaller letters when the word is longer | They are part of the explanation. |
| A maker's own explanation as a step before a question | No chip at the top | *Before the question* with its dots stays at the top right | Page 37's step chips, which these scenes had already. |
| Host: +15 s and Set… | Normal | Grey while players read | The time can't be changed until the round starts. |
| Host: the step line | Always, *How it works* with a tick | Only when the scene has steps of its own; the current step has the app's pin mark | The step line of every other round. |
| Host: the text to read | Two short sentences | The game's whole how to play | It is the long text that left the shared screen; nothing of it may get lost. |
| Host: the main button | *Start now* | *Start now*; *Start the round* for a maker's own explanation | A maker can change that button's words in Look › Texts. |
| Territory when every team takes a turn | Three steps | Two: *Win a round* is left out | Nobody has to win a round there, so that step would be wrong. |
| Undoing *Next* back to a Territory explanation | — | It shows again | The host went back to it. |

## 60 Results (11.5)

| Where | The board | The app | Why |
|---|---|---|---|
| Letters | Inter | The style's own font | The app loads no Inter, as on every screen. |
| Names in a title | “the Jets draw best” | The team's name as it is, without “the” | A maker or player picks the name; “the Red” or a name in another language would be wrong. Countries in a country duel the same. |
| The small line at the top left | The question or the game's name | In a round it starts with the round: *Round 1 · Trivia · …* | The owner's rule of 13 Dec 2026: the shared screen says which round it is on every scene. A round can still leave it out. |
| A tie | A tie of two | Two winners side by side; more: how many share first place; everyone the same: *{count} share first place* | One screen for every size of tie. |
| Undercover, the impostors win or nobody does | The civilians win | The impostors' side lights up; a round stopped early says so | Owner's OK (25 Dec 2026). |
| Undercover, the second word | A word per side | *The other word* stands on the impostors' side | Mr. White has no word. |
| Draw the Graph, 4th line | A fourth colour | Grey | Page 60's own rule: the top 3 have a colour. |
| Draw the Graph | No source | The source of the numbers in one small line at the bottom | Data such as Our World in Data's asks to be named. |
| Challenge with categories | An icon per category | A trophy on each | Categories are the maker's own words and have no icon. |
| Challenge with points the host gives | — | Bars | No board; owner's OK. |
| Drawings, photos and writing without a vote | With votes | Side by side, nobody crowned | No board; owner's OK. |
| Number or order without a right answer | — | Everyone on the line; the order most people chose. No winner | No board; owner's OK. |
| Put in order, the items | Small pictures of planets | Number and words | Items have no picture. |
| Guess the number, the line | A fixed range | The line fits the guesses and the answer | Guesses close together would stand on one spot. |
| Quiz with many right answers | Three large and small faces | The same, from the number that no longer fits with names | Names stay as long as there is room. |
| Quiz in a style whose accent is the answer's colour (Birthday, ASCII Terminal) | — | The points on the right answer in the tile's own colours, turned round | The pill would disappear. |
| An answer round whose names come later | — | *Your answers are in*, with *You will see them later* | Those rounds hide their answers until another scene; no old screen may show. |
| Duel the host decides, and every draw | A game's position in the middle | Both players large, the winner with a crown (a draw: both the same) | No board; owner's OK. |
| Duel, the loser | No points | Their own pill when second place earns points | A duel can pay the runner-up. |
| Chess | A corner of the board | The part around the king; the whole board when the pieces are far apart | It is the real position. |
| Duel, the last move | — | The last move stays about 1.6 seconds before the result (a pool shot rolls out) | Nobody would see how it was won. |
| Match the Angle, an angle past 180° | Half a circle | A whole circle, with everyone's name beside it | Every angle can be asked; half a circle ran off the screen. |
| Speed run and Hangman, who was not done | Not drawn | *No finish* and *Not found*, without points | Everybody who played stands on the result. |
| Reaction, ten players or more | Points beside the time | Points under it | They lay over the next player's time. |
| Phone, small (up to 700 high) | Not drawn | Medal and points beside each other, three facts in one row | The bottom fell off the screen. |
| Teams with a combined score | — | Bars for the teams; elsewhere a team tile in place of a face | No board per game; owner's OK. |
| Too few teams | Not enough players | The same screen, with teams | One screen for both. |
| Scoreboard, players and teams together | — | The teams' bars with the players' small faces and totals under them; the scores also show while they are all 0 | No board; the owner missed the scores (31 Dec 2026). |
| Scoreboard with pictures or text boxes of the maker, or *Points this round* | — | The list as it was | The maker placed things around that list; saved games may not change. |
| Scoreboard in the editor | — | Its heading is changed in the panel, not on the canvas | The heading is now the small line at the top left. |
| Map games | The answer as title | Who was closest once the places show, the answer under it | Owner's OK. |
| Draw together | The team that did best | *You drew it together* | Owner's OK; the points are the teams' own. |
| Pass the pencil, waiting for the host | Between the teams and the drawing | Only when the round does not start by itself | With *How it works* before it the drawing starts right after everyone is ready. |
| Phone without a shared screen | Not drawn | The title, the first three and the others in piles with who had the same (one pile when nearly all differ, at most 40 faces) | The spec asks for one column without a sideways scroll. |
| Arcade, after the round | — | The arcade's own result page stays | It has its own board (Arc_result) and counts the lobby's total. |

## After playing a real game (25 Dec 2026, the owner's requests)

| Where | Board | App | Why |
| --- | --- | --- | --- |
| Draw together and Pass the pencil, phone | Colours and sizes in rows under the paper | One row of tools; the colours open from one button | The paper was too small on an iPhone 15; it is now at least 260 pixels. |
| Map games, phone and shared screen | Country names on the map and under the pin | Both off unless the maker switches them on | They gave the answer away. |
| Map results, host | The steps only over the preview | Also under the host's controls; the big button goes through them | *Next* skipped them unnoticed. |
| Map results, host | — | The host turns the globe with the mouse and the shared screen follows | Asked for. |
| Paint it and Draw the border, phone | One finger draws, two move the map | A button switches between drawing and moving | Clearer than two fingers. |
| Maps in a game | “© OpenStreetMap” | No credit; only on the editor's maps | It lay in the middle of the game. |

## 62 Paper, light and dark (step 11.6 A)

| Where | Board | App | Why |
| --- | --- | --- | --- |
| Letters | Roboto Slab and Inter | The style's own slab and sans fonts | The app has no Inter or Roboto Slab; the spec names these fonts for the style. |
| Bars in a result with a tie | — | Everyone who shares first place has the accent | The tie rule of page 60. |
| Medal numbers on light Paper (podium, scoreboard, arcade) | — | Darker gold, silver and bronze | The usual medal colours are too pale on white. Other styles keep theirs. |
| Real map | The map drawing of *Where in the world?* | The same blue for sea and land on the real map | Paper's accent would have made the map red. |
| Colour changed by hand | — | The switch goes away | Asked for in the spec: from then on it is a style like any other. |

## 62 The app without purple (step 11.6 B)

| Where | Board | App | Why |
| --- | --- | --- | --- |
| Text on a filled delete button | Dark on pink-red, white on the light one | The same, as a token of its own (`--ui-on-danger`) | The table has no name for it. |
| `--ui-accent-soft` in the dark | #3F2519 | #3F2519 everywhere | Nothing shines through it in the app any more, so the see-through version is not needed. |
| Steps before a scene (dots, scene bar) | — | The accent, pink for the steps after | They were purple. |
| Selection on the editor's canvas | — | The accent with a thin line in the other tone around it | It lies on every style. |
| Tab colour, app icon | — | — | The app has none. |
| Still purple | — | Styles, answer colours, covers, group colours, categories (admin, mixer, routes), pack rarity, editors' cursors, places on the map, the drawing pen's ring | Content, or part of a game's look. |

## 63 Before the results (step 11.6 C)

| Where | Board | App | Why |
| --- | --- | --- | --- |
| When the result comes | By itself after 3 seconds | When the host presses *Reveal results*; new games keep *Automatically reveal results* off | The owner's decision (25 Dec 2026): the question stays until the host shows the result. |
| The line at the bottom, *Wait* and *Go on* | Always | Only with *Automatically reveal results* on | Without it there is nothing to count or to stop. |
| Letters | Roboto Slab and Inter | The style's own fonts | As in 62 Paper; the titles stand a few pixels lower because of it. |
| Heads or Tails that lands when the guesses close, and Roulette | The question first | The result at once, as before | The server flips and spins as it closes; the coin's moment is the maker's own setting. A coin the host flips has the question. |
| Name at the top left | The game or the map game | The maker's own question when there is one | The result has the same line, so it does not change on the way. |
| How long the stamp stays | About a second | 2.5 seconds; with an automatic result within 4 seconds there is only the stamp | The owner's decision (31 Dec 2026): it was gone before it was read. |
| Stamp | The game behind it at 30 percent | The same; a game whose screen goes empty when it closes has only its title behind the stamp | The game's own screen stays, nothing is drawn for it. |
| Photos, order items, challenge prizes | Own icons and pictures | The real photos; words only; a trophy on each | As on page 60: items have no picture, prizes no icon. |
| Map games | A flag and a name on every map | The real flag, shape or country of the round, otherwise the drawing of *How it works* | Only what the players already saw may show. |
| Challenge without named prizes | — | One card with a trophy | No board. |
| Duel | The drawing of each game | Only for a duel the host decides, with a large question mark | A duel played in the app was seen by everybody (the spec's rule). |
| Teams of more than five or six | — | A few faces and *+11* | They would become too small; a result does the same. |
| Pass the pencil | Faces and team name in one line | The team name under the faces | It fits with large teams and long names. |
| Territory, Making teams, Draw together | A screen | None | They have no wait between the end and the result. |
| Type the answer | A question with a right answer | Writing: *Whose is the best?* | The app has no typed answer that is right or wrong. |
| Choose the route, tied or decided by the host | — | Its own screen, as before | The host still has to choose there. |
| Heads or Tails, the coin | A side of the coin | A question mark | With reduced motion it stands still, and a side would look like the answer. |

## 64 While people play (step 11.7 A)

| Where | Board | App | Why |
| --- | --- | --- | --- |
| Letters | Roboto Slab and Inter | The style's own fonts | As in 62 Paper. |
| Name at the top left | The game or the kind of round | A minigame has the maker's own question when there is one; a round starts with the round (*Round 1 · Trivia · …*) | Page 63 and the result have the same line, so it does not change on the way. |
| How a round scores, and *captains answer* | — | A small line at the bottom, where the maker did not place it | The owner's rule of 16 Dec 2026: always on the screen. |
| Slides laid out by hand, and pictures or videos the maker moved or resized | — | As before, without this screen | What a maker placed stays exactly where it is. |
| Pictures and videos | A picture that fills a square | The whole picture, with space around it; a video has a wider box | A cut-off picture can hide what the question is about. |
| Put in order, Choose the route | Planets, a wave and footprints | Words only; the answer's mark | Items and routes have no picture. |
| Draw the Graph, Pass the pencil | *Finish the line*, *Draw a holiday…* | The maker's own question or subject | The game cannot be played without it. |
| Reaction duel | *Wait…* | *Wait for it…* | The game text a maker can change in Look & feel › Texts. |
| Clap the beat | One circle after the other, as an example | The real beats, lit at the moment the phones have them | Everybody claps to the same ones. |
| Hangman | Eight letters | As many as the word has | Every phone shows that too. |
| Drive the bus with one bus for everybody; the votes of Pass the pencil; choosing, guessing and the answer in Draw together | — | As before | Their cards and drawings are the game itself. |
| Who wrote this? | A tick on who is done | Only the count | The writer cannot answer, so the one without a tick would be the writer. |
| About a player | The player is at the top too | Not at the top | They do not answer; they are big beside the question. |
| Undercover | — | A tick on who had their turn; in the vote everybody large, with a tick who voted | No board for the vote. |
| Map games, colours (boards 64-real-maps) | A blue sea, brown land, a blue glow and dark borders | The colours of the game's style, or of Look > Map: in Paper dark a grey-blue sea, grey land and a glow in the accent | A built-in style may not change its look; the spec leaves the colours as they are. |
| Where in the world?, the globe | — | Turns slowly, always from the same spot; it stands still with reduced motion, on the simple map, and on a screen that cannot draw it smoothly | It may not start at or stop on the answer. The time and the players come first on a slow screen. |
| Country count | Zoomed to the country, in colour, with its name | The turning globe, without a mark | Players also drop a pin on that country: the board shows the answer. |
| Paint the map | Zoomed to the area | The whole world, flat | Finding the area is the game, and the server keeps its place secret until the result. |
| Neighbours | Zoomed to the country, in colour, with every border | The turning globe with only the name and flag of the country; no mark and, as the standard, no borders | Owner, 24 Dec 2026 (44/08) and again 26 Dec 2026: finding the country is part of the game. |
| Which way? | The city left of the middle, the arrow in one direction | The city always in the middle, the arrow keeps turning | Where the city stands, or an arrow at rest, would look like a hint. |
| Hot and cold | Only the scale | Also everybody's face where they tapped last, without a word or a colour for how warm; whoever found it is off the map | Owner, 26 Dec 2026. The server does not send the tap that found the place. |
| Draw the border, a country as large as Russia | Both countries whole | The part around the smaller one | The other would be a speck. |
| Photo | Fills the screen | A very tall or wide photo is shown whole, over itself out of focus | What is cut off could be the clue. |
| Flag | 600 × 400 | As large as fits there, in the flag's own proportions | Flags are not all 3 : 2. |
| Territory | — | Also the letter of each team and, in gold, the countries it may take | As on the rest of Territory's screens: colour is never the only sign. |
| The question before the result, map games | A card with a drawing | The same map over the whole screen, everybody at the right of it | Point 5 of the spec: nothing jumps. The result of Where in the world? starts from there too; the results of the other map games are flat, so a globe becomes a flat map there. |
| Names of map games, the compass question | *Flags*, *Compass*, *Which way is Rome from Paris?* | *Whose flag?*, *Which way?*, *From Paris, which way is Rome, and how far?* | The names used everywhere in the app; the distance counts as well. |
| Draw together | *Draw your part of the house* | *Draw your part* | The idea is secret. |
| Territory | — | Only while a team picks its country; the question for a country and the end as before | The board has only that moment. |
| Duels | A drawing of each game | The live board; the moves of chess and the picks in pool are gone. Creature duel says whose turn it is, not the round | Votes stay secret until the end; the server does not send a round. |
| Country duel | The country's shape | The country's name and the question | The shared screen gets no shape. |
| Bets on a duel, and duels the host decides | — | Both large with crossed swords, *Who wins?* | No board. |
| Many players | Rows of twelve | Rows of the same length | They stay in the middle whatever the number. |
| Teams | Two teams | Up to eight; without room for faces a pill has the team's letter and name | They would become too small. |
| The host's screen | — | *Next speaker* in Undercover and the routes stay as small buttons at the bottom | They are nowhere else on the host's screen. |
| Answers in Neon night | Filled colours, a shape | An outline in each colour, a letter | The style's own answer tiles; a style keeps its look. |
| Lucky doors | Four doors | As many as the game has | The maker sets the number. |

## 65 Small moments (step 11.7 B)

| Where | Board | App | Why |
| --- | --- | --- | --- |
| Letters | Roboto Slab and Inter | The style's own fonts | As in 62 Paper; titles are a little wider. |
| The last round | *Double points* | The round's own name | The app has no double points. |
| New round | Rays and a large number on every round | On the short round card; a Round scene keeps the round graphic its maker chose, also the standard Beams | No saved game may change its round graphic. |
| A team in front | *The Jets are in front!* | *Jets in front!* | Teams are called *Red* and *Blue* by default; "The Red are" is wrong. |
| Points | The pill is gone once it reached the score | A copy flies into the score, the pill stays | What everybody got stays readable. |
| Who got it right, without answer times | — | The points under the faces | There is no time to show. |
| Who got it right in a minigame or challenge | *knew it* | *did it* | Nobody knew anything there. |
| Who got it right, seven or more | Rows from nine | Rows from seven | Eight in a row became too small. |
| Title card | *Question 4 of 10* with ten dots | *Scene 6 of 14* where questions are not counted; a line from 13 scenes; nothing when the end is not certain | The board has only ten questions. |
| Points with three teams or more | The team name beside the faces | Under the faces | It was cut off. |
| Leader with a round graphic behind it | Rays | No rays | The maker's graphic stays as it is. |
| Title card | Goes on after 2 seconds (note on the canvas) | Waits for the host | The host starts everything. |

## 66 To the next scene (step 11.7 C)

| Where | Board | App | Why |
| --- | --- | --- | --- |
| Letters | Roboto Slab and Inter | The style's own fonts | As in 62 Paper. |
| Players | Always on the screen | They fade in and out | The scenes before and after have their own faces. |
| Soft, halfway | The old scene is dimmed too | The next scene fades in over the old one | Dimming both makes the screen dip to dark. |
| Dive in, the end | The tile is part of the next scene | It fades out | Real scenes have no such tile. |
| Choices in Look › Animations | Twelve pictures | Also *As before* (a scene: *As the game*) and a line of explanation; two columns in the sidebar | Existing games have no choice, and must be able to go back to that. |
| Pictures of the choices | Players | Sample characters | The editor has no room; in a room only real players show. |
| A new round | Three animations in the table | The four big ones, Paint too | The text says "the big ones"; the table and the text differ. |
| A round with the standard Beams | — | An animation first, then the beams | It is not a graphic the maker chose. |
| *Next up* | On every result | Not when the coming scene has a fixed animation; a question shows its kind, not its text | Nothing is left to choose; the question stays a surprise. |
| The clock | Starts after the animation | 0.8 second later, up to 1 second more when the scene has a picture | Every screen gets the time to hear of it and to load the picture. |
| Old screen with an embedded video or a live 3D map | — | That part can be empty while it leaves | A browser cannot copy it. |
| Close-up | Closes on the leader | On somebody at random when scores are secret or shared | Who leads stays secret. |
| Stripes and Shapes | The same colours in the same order | The order moves on each time | Asked for: another colour each time (26 Dec 2026). |

## 67 Choose and set up a minigame (step 11.8 B)

Compared on 26 Dec 2026 with `npm run design:compare` on `?components=set-up` (all 35 views).

| Where | The board | The app | Why |
|---|---|---|---|
| Phone model | Not on the board | The *Phone model* picker, top left of the screens | AGENTS.md: every phone preview has it. |
| The phone | A new look | The look players see now | Page 68 (part C) changes the phone; the window shows the real phone, so it follows by itself. |
| Letters | Inter | The app's own font | As on every screen. |
| Pictures on the wall | Drawn for the board | The moving pictures of *How it works* | The spec: the same pictures. |
| *They see*, *Looking around*: the choices | Small pictures | Icons, or a row of words | The choices of the settings as they are. |
| Names and questions | *Flags*, *Compass*, *Paint the map*, *Country count*, “Draw your part of the house” | *Whose flag?*, *Which way?*, *Paint it*, *Where and how many*, *Draw your part* | The names used everywhere in the app; the idea is secret. |
| Maps on both screens | A blue sea, brown land; the asked country, the area or the place in colour | The style's own colours, and nothing marked | As in 64: a style keeps its look, and a board that shows more than the server gives away is wrong. |
| Every new map game | 5 cities, Lisbon, Colombia | What the game starts with | The boards show a game somebody already filled in. |
| Street view | A drawn street | The still picture of the chosen street; without one the map, and *Places* is red with *Choose streets* | The live street costs a paid request each time. A new Street view has no street yet. |
| Settings that are in no button of the table | — | At the bottom of the button they belong to, behind *Time*, *Points* or *More* | The spec keeps every setting. Folded, the little window stays as small as on the board. |
| Which way?, *Distance* | A button, on or off | No button | That setting does not exist; the distance always counts. |
| Which way?, *From* | “Paris” in the search field | The city above an empty search field | The field searches; it is empty until you type. |
| Points | A podium, and *1st, 2nd, 3rd* or *Everybody the same* | The podium above the points settings of the Points tab | The spec: one part used twice. The tab has more choices than the board. |
| Match the Angle, *Who gets points* | Three tiles | The three choices of the Points tab in a row, with their settings | The same part. |
| Left or right, *Points* | One number | The points settings of every minigame | A team round uses the other places too. |
| Draw the Graph, *Graph* | Bitcoin, Temperature, Ice cream | *Import graph data*, and *Use my own graph* with its table | There are no ready-made graphs in the app; the standard one is the example. |
| Draw the border, *Borders* | *Drawn live* or *I choose* | The Places card, which opens *Choose places* | That window holds the same choice, and more. |
| Speed run, *Course* | Three tiles | A switch for a new maze every round and the card of the course | The settings as they are; a maze and an own course can both be kept. |
| Cut the Line and Count the Dots | *Surprise* or *My own*, with a slider | *Random*, *Exact* and *Random range*, with number fields | The three choices that exist. |
| Brick Rally, *Lives* | Eight hearts | Ten hearts and *Unlimited* | The limits of the setting; unlimited is the standard. |
| Undercover, Drive the bus, Pass the pencil, Neighbours | A second setting in the same little window | Only the setting of that button; the other has its own button beside it | The table gives each its own button; the same setting twice is confusing. |
| Hangman, *Words* | *Ready-made* or *My own* | The field for own words; empty is ready-made | That is how the setting works. |
| Draw together, *Text* | No button | The question is at the bottom of *Ideas* | The table has no *Text* there, and the setting stays. |
| A scene that is just added | — | The set-up opens by itself; *Cancel* keeps the scene as it was added | Choosing goes straight to setting up. The scene itself is undone with Undo. |
| A *Minigame draw*, and the arcade | — | A draw keeps its own window *Configure minigame*; the arcade keeps its own way to choose | The spec is about one minigame in a scene. |

## 68 The phone while playing (step 11.8 C)

Compared on 26 Dec 2026 with `npm run design:compare` on `?components=phone-playing` (all 30 views).

| Where | The board | The app | Why |
|---|---|---|---|
| The line at the top | The name and a round clock | The line of page 50, as it was; its time grows in the last 5 seconds | The spec keeps that line. |
| Letters | Inter | The app's own font | As on every screen. |
| Neighbours | Germany in colour and zoomed in | The whole globe, nothing marked; gold when every neighbour is found | Finding the country is part of the game (owner, 26 Dec 2026). |
| Paint it | Zoomed in on the area | The whole globe | The same. |
| Where and how many | The country in colour and zoomed in | The whole globe; the number comes after the pin | The same. |
| Which way? | The arrow almost the right way | A direction by chance, at least 60 degrees from the right one, the same on every phone. It is no answer until it is moved | The same. The server draws it: a phone does not know the right way. |
| Flags, Country shapes | Zoomed in; the country coloured | The whole globe, nothing marked | A board that shows more than the server gives away is wrong. |
| Draw the border | Two countries in two colours | The two as one shape in one colour, without the line between them; it opens close to the border, as before | The line is the answer. |
| Maps | A blue sea, brown land | The style's own colours | As in 64. |
| Maps | Plus and minus | Also the whole globe, globe or flat, *Move the map*, the direction in words, the names tapped | These exist; nothing is lost. |
| Hot and cold | *Warm* | The word and how far, when the scene tells it | As it was. |
| Country shapes | *Lock in* | The country's name, as with flags | One way in both games; *Lock in* where the map has no names. |
| Draw the border | *Again* | An undo arrow | It takes back one line; a new line starts over by itself. |
| Street view | *To the map* | *Go to the map*, the compass, and a way back from the map | The two tabs are gone: the big button and the small picture do the same. |
| Lucky doors, Left or right, Heads or Tails | *Door 2* at the bottom | A tap sends it at once | The controls do not change. |
| Lucky doors | Two rows of two | Up to three doors beside each other, more in rows of two | The maker sets the number. |
| Clap the beat | — | *Use microphone* under the pad | It stays. |
| Tap race | Only the count | Your place and the gap under it; the others' bars only for screen readers | It says something about this moment. |
| Speed run | A maze of lines | The real course in tiles, and *Up* and the others fade when you cannot go there | The course is what is played. |
| Brick Rally | Twenty bricks, a tall field | The scene's own bricks in the field's own shape; no hearts with unlimited lives | The game is worked out on that shape. |
| Match the Angle | Half a circle | A whole circle with 0° marked | Every angle can be asked. |
| Perfect circle, Pass the pencil | A tall paper | A square one, as large as it goes | Every drawing is square. |
| Pass the pencil | Six colours and undo | All sixteen colours, the sizes, the eraser, undo and clear; on a low phone the colours open from a button | Nothing is lost. |
| Draw together | One part of the paper, six colours | The paper and row of page 54, with *Done* over the whole width | The colours, sizes, pictures and magnifier stay. |
| Count the Dots | — | The dots above the question on a phone without a shared screen | As it was. |
| Roulette | Five chips, the numbers, red, 0 and black | Also *Free*, your own chip, dozens, columns, halves, odd and even, undo, your points and the stake | Nothing is lost. The side game has the same table. |
| Drive the bus | One card | Every card so far, the four steps, what a wrong guess costs | It says something about this moment. |
| Hangman | — | How many are wrong | The same. |
| Undercover | The word is open | Hidden until you tap it | Somebody may look along. |
| Left or right | — | How many have picked | It says something about this moment. |
| Small phones (320 wide) | — | Roulette's squares are 46 × 37 and Hangman's letters 41 wide | The whole table and alphabet have to fit; between two letters the nearest one counts. |
| Try this scene (the editor) | — | The same phone as in a room, with *Restart* under the game | It still had a small phone of its own. |
| A title of your own on a low phone | — | Small above the game; Roulette's squares get 33 to 38 high | So nothing scrolls. |
| Neon night | Filled colours | An outline in each colour | The style's own tiles. |

## 69 Lines to help in the fog of war (step 11.9)

Compared on 26 Dec 2026 with the nine views, side by side.

| Where | The board | The app | Why |
|---|---|---|---|
| The fog | Light brown | The style's own fog colour | The real app is right. The clouds and lines are readable on each. |
| The globe | Smaller, its glow in brown | The size and glow every map round has | As in 64 and 68. |
| Lines off | A globe of fog | The whole screen under fog, no globe | Off is how it was, and that is what the app had. |
| Phone | Menu, clock, + and - | Also *Fog of war*, globe or flat, the whole globe | They exist; nothing is lost. |
| Blind | Dashed lines and a dot | The grid it has, with the names and the scale | The spec: the same names on the grid it already has. |
| Which way? with *No map, only a compass* | — | No names | They would say how far north the start is. |
| 60° S | No name | Its name where it fits | The rule is the same for every line. |
| Paper, light: the scale's words | Inter | The app's own font | As on every screen. |
| The fog lifts by itself | — | The lines go with the last of the fog | There is nothing left to help with. |
| A phone on its side | — | The names and the scale stand beside the question | It lies at the left there. |
| The switch | Only a name | Also a line that says what it shows | As the other switches there. |

## 70 Quiz board, part 2: the shared screen, the phones and the host (step 11.10)

Compared on 26 Dec 2026 with the views of this part, side by side, and played through in real browsers.

| Where | The board | The app | Why |
|---|---|---|---|
| The host's phone | The game's look and *You host* at the top | The app's own colours, light or dark, and the host's own bar | Every host screen is like that; pause and settings stay in reach. |
| The host's phone, under the first screen | — | The small shared screen, the tabs and *More* | They exist; nothing is lost. The buttons fill the first screen. |
| The phone's top line | Name and points | Also the button for reactions | It is on every phone screen. |
| Somebody answers, Nobody knows (host) | Two buttons, or *More time* | Also *Back to the board* and *More time* next to each other | The spec asks for both at any time. |
| Buzzers open, time not up (host) | Only *Nobody?* | *The buzzers are open* first, *Nobody?* when the time is up | Before that somebody may still know it. |
| The answer is shown (host) | — | *To the board*, the last decision with *Make it wrong* or *Make it right*, and *Undo this question* | The spec's tools. *Undo* because it takes the points back, unlike *To the board*. |
| Nobody knew it, somebody else was right | — | The answer without points; on a phone who was right | The boards do not draw these. |
| The host on a computer | — | The same buttons, smaller, in the *Round* tab; the big button does the next step, 1 is Wrong and 2 is Right | The boards only draw the phone. |
| No shared screen connected | — | The answer is covered; the host holds the eye to read it | Players may look along on that screen. |
| The result | — | The result every challenge has, with the points won or lost | The boards do not draw one. |
| 8 and more players, 40 letters in a category | — | Faces with points and *+3 more*; the name gets a little smaller, then goes over more lines; never cut off | Everything has to fit on one screen. |

## 70 Quiz board, part 3: the editor (step 11.10)

Compared on 27 Dec 2026 with the editor views, side by side, and used in a real browser.

| Where | The board | The app | Why |
|---|---|---|---|
| Top bar, scene list, scene picker, the row under the canvas, tabs | Drawn a little differently | As they are for every scene | The spec: around the scene, the app is right. |
| Canvas, an empty square | Its amount, as any other | Its amount faded, with a dashed edge and a plus | It does not show in the game, so the maker sees which are left. |
| Panel | — | *Name on the screen*, and notes such as *2 questions have no answer yet* | The name is the scene's own text; the spec asks for the note. |
| Panel, *Only you see the answer* | *Only you* | *Only the host sees the answer* | Who makes the game is not always the host. |
| Big window, rows and categories | Only a plus | Also a bin: in a category's head while its name is changed, and behind each row | Otherwise a row could not be removed. A filled one asks first. |
| Big window, typing | In the squares | In the window next to the square, which opens ready to type; the square shows it at once | The answer needs a place too, and one way of typing is enough. |
| Paste questions | Every line found, with a tick | Also a box to tick for a question that is there already, lines it could not read, and the form in one line | The spec: it replaces only what the maker agrees to. |
| A phone | — | One category at a time, a square's fields from below | The spec asks for it; the boards do not draw it. |

## 70 Quiz board, part 4: pictures, sound, video, everybody answers and the last question (step 11.10)

Compared on 27 Dec 2026 with the views of this part, side by side, and played through in real browsers.

| Where | The board | The app | Why |
|---|---|---|---|
| Square, *Everybody answers* | Four choices on the screen, but no place to type them | Three fields *Wrong answers* under the answer; left empty, players type | The spec has both ways of answering; the choices have to come from somewhere. |
| A picture with choices | — | The picture left, the choices next to it | The boards do not draw the two together. |
| Everybody answers, the answer | — | The answer, the faces of who had it, and the points; more than six faces become *+3* | The boards stop at the host's list. |
| Everybody answers, a phone without an answer in time | — | A chosen answer is sent just before the time is up | Choosing and forgetting to lock it in should count. |
| A phone while something shows or plays | — | *Look at the big screen*, *Listen*, or the words of the question | A picture on a small phone gives nothing extra; the sound comes from one place. |
| The host | The big button and the list | Also *Back to the board*, *More time* and, while the answer shows, *Change the points* | The host must be able to correct everything. |
| Last question, more than six players | Six cards | The card that opens and those around it | Everything has to fit on one screen. |
| Last question in the editor | Only the button | Its window: on or off, the category, and the same fields as a square | The boards do not draw it. |
| Video in a square of the big window | — | A play mark and a camera | Only pictures and sounds are drawn. |

## 70 Quiz board, part 5: power-ups (step 11.10)

Compared on 27 Dec 2026 with the views of this part, side by side, and played through in real browsers.

| Where | The board | The app | Why |
|---|---|---|---|
| Question with a power-up | The question alone | The power-up's icon and name beside the amount; on a phone a line above the question | It shows for two seconds only; afterwards everybody must still know that wrong costs three times as much. |
| Steal, Swap, Freeze after *Right* | Straight to *Sam steals from…* | First the answer and the points, a good two seconds | Otherwise nobody sees what the right answer was. |
| Swap, Freeze, Robin Hood, what happened | Only Steal | The same screen: with Swap the change of both scores, with Freeze the two names | The boards draw one of the four. |
| Phone, *Steal from who?* | One already chosen | None chosen; also *Random* on top of the list (only Steal) and *Skip* under the button | A quick tap would take points from whoever is on top; the spec lets them skip; the owner asked for Random. |
| Phone, the others | — | Who is betting or choosing, and *Sam stole from you* with the points | The boards only draw whoever it is about. |
| Phone, *You got a shield!* | At once | After the points | They want to know what they won first. |
| All in without a bet | — | The host can go on; it is then about the square's own amount | A phone that is gone must not stop the game. |
| Host | — | The power-up and what it does at the question, and the list to choose for somebody | The spec asks for it; the boards do not draw it. |
| Shield, frozen | A small shield at the face | The same, and a snowflake at who sits this one out | The others see why somebody is missing. |
| Editor, *Surprise me* on | — | A square says so instead of the ten tiles | Its own power-up would not be used. |
| Editor, *Your own* | One tile | Under it the name and what to do | They have to be typed somewhere. |

## 73 The calm scene screen (step 11.11)

Compared on 27 Dec 2026 with every view of the page, side by side, in dark and light, on a computer and a phone.

| Where | The board | The app | Why |
|---|---|---|---|
| Scene list | Rows only | The same rows, with the steps of a scene as dots that unfold, the badge for teams, routes, folding and the narrow list | The owner keeps it (27 Dec 2026). |
| New scenes | *Everybody votes* chosen, categories in a challenge, teams by chance | What the app has always started with: *Nobody* in a round, points per player up to 10 in a challenge, *Players choose* for teams | No standard changes. The boards show samples. |
| Cutscene, *It goes on* | *By itself* | *After a clock*, with a line that the game waits at 0 | Only a Round scene goes on by itself. |
| Minigame, *Time* | *No limit* | Not there | A minigame always has a time. |
| Wheel, *After a spin* | Three choices | A fourth: *Don't keep showing it* | The app has it. |
| Duel | A picture of the game | An icon | Duels have no pictures of their own. |
| Draw in one scene, *It draws* | A choice | Only says that the host draws, or that it starts by itself after a while | There is nothing to choose in one scene. |
| Quiz, *Points* | Only the points | Under them *No right answer* | The setting had to go somewhere. |
| Everybody votes | The name | Under it *The Vote scene comes right after it* | It adds a scene, so it says so. |
| More | Eight lines | Also *Wheel*, *What comes next* and *Add a part*; per kind what the boards leave out: the longest answer, strokes, steps and unit of a number, points for the next closest, rules of a duel, team sizes, what teams choose, words on the screen | Nothing may disappear. |
| Minigames | A setting per line | The setting that matters most open, a map game's main ones as lines, all others behind More; *All settings* opens the big window | The same buttons as the window of page 67. |
| Rows to type in | No × at the answers | The × shows when you point at a row; on a touch screen always, with arrows to move the row | Taking away and ordering must be possible without a mouse. |
| Phone | Back, name, play and More on top | The same, under the editor's own bar and the row to go to another scene; *Screen / Phone* under the line | Undo, the menu and the next scene have to stay in reach. |

## 72 The line under the scene (step 11.11)

Compared on 27 Dec 2026 with every view of the page, side by side, in dark and light, and with the `phone-*` views of page 73.

| Where | The board | The app | Why |
|---|---|---|---|
| Quiz board | *Board* and *Result* | *Board*, *Question* and *Answer* | The three screens the editor can show and edit. |
| Pick teams | *Captains* | *Set up* | On that screen teams also pick their name and colour. It is pale when there is nothing to pick. |
| Who wrote this?, Quiz about a player, Most likely to… | A second stop like the others | The same stop, pale, that does nothing | The editor has never had a sample of those results. |
| Row of pictures, order | *Your own slide* last | Before *How it works* | The order in which they always play. |
| Territory | Not there | A sixth picture when Territory is on | The app has it. |
| The picture that drops | The row stays open under it | The row closes at the same time | Nothing waits for an animation. |
| Canvas | A step that is pointed at was shown on the canvas before | It no longer is | The small picture shows it, in its place. |
| Map game with places | Nothing | *Place 1 of 8* over the canvas, beside *View* | It stood in the old bar. |
| A chosen step's panel | Not drawn | Its icon and name, its settings, *Add your own*, *Look*, *Use in other scenes* and *Remove* | A panel of page 73, as the plan says. |

## 71 Setting up a scene step by step (step 11.11)

Compared on 27 Dec 2026 with the views of the page, side by side.

| Where | The board | The app | Why |
|---|---|---|---|
| Picture | *Find a GIF* | *YouTube* | The editor cannot search GIFs: the GIF search is for the chat in the room and may not be stored. A GIF you upload is a picture in the library; YouTube clips are in the app already. |
| A new scene | Empty, with dashed boxes on the screen; *Everybody votes* chosen | The standard words, selected so that typing replaces them, and *Nobody* chosen | Only pressing Next gives the same scene as adding one always did. |
| First step | Only the field | Under it *Always go through the steps*; also in the editor's menu | It has to be found where the window is in the way. |
| Who plays | In a challenge | Also in the other rounds when the game has teams | Then it matters. *Who gets the points* stands under it, also on the calm screen. |
| Drawing | One of three | Boxes to tick | *Blind* and *Finish a doodle* go together. |
| Writing | *A joke, A caption, An excuse* | The names the app has: *Finish the joke*, *Caption this*, *Best excuse* | The real editor is right. |
| You give the points | One step | Two more, *Judging* and *Points*, as in a challenge | Otherwise it could not be set there. |
| Or share one amount | Three buttons | Also *Together*, the amount; the boxes show what each place gets | Typing in a box makes the points your own again. |
| Time | Four choices | A fifth, *Other*, only when the time is another one | A time that was typed must show. |
| Six steps | Not drawn | Smaller names | So that they fit. |
| A new minigame or map game | Starts with *Game* | Starts with the step after it; *Game* is ticked and one tap back | The game was just chosen where scenes are added. |
| Settings of a minigame | A drawn one per game | The real fields of the set-up window (page 67), with *All settings* under them; its time has no *No limit* | The real editor is right, and every minigame has a time. |
| *Who wrote this?*, *About a player* | *From a file* is a choice | Under *Answers from before the game* | The file holds those answers. Rounds a vote already uses are not offered, as before. |
| A scene that needs an earlier round | Always has one | Without one: *Add a writing round before it* | Otherwise the step had nothing to choose. |
| *Most likely to…* | 5, 10, 20 points | 3, 5, 10 | 3 is what a new scene gives. |
| Minigame draw | *Games* and *Start* | *Games* only; a draw with routes has both | A draw in one scene has no other start to choose. |
| Wheel | Only slices | Also *Which wheel*, and *Don't keep showing it* | The real editor is right. |
| Quiz board | Ends at *Done* | *Done* opens the board to fill it in | That is what comes next. |
| Party choice | *New scene* in the list | It asks which kind; that scene's own steps come after these | It needs a kind. |
| Cutscene | *By itself* | *After a clock* | Only a Round goes on by itself. |
| Round | Nine entrances | All the app has | The real editor is right. |
| Phone: a list with a tick per row | No × | × on the row you are in | A row must be possible to remove. |
| The end | *Add another question* | Also *round* and *challenge*; kinds one uses once say *Your scene is ready!* | A second introduction is rare. |
| The screen | A sample in large letters | The real screen of this scene in its own style | The rule for every preview. |

## 74 The last old screens, part 1: small fixes (27 Dec 2026)

| Where | Asked | Built | Why |
| --- | --- | --- | --- |
| Draw the border, phone | Both countries whole | Of a very large country (Russia, Canada) only the part around the border | Whole, the border itself would be too small to draw. |
| Where and how many | Both screens the same question at the same moment | The number is asked halfway through the time; without a clock each phone goes on by itself and the shared screen follows the first answer | A phone cannot wait for the others without a clock. |
| Neighbours, a phone on its side | *a wrong tap costs 2 s* on one line | On two lines beside the map | The question has a third of the width there; smaller letters would not be readable. |
| Draw the border, phone: the small map in the corner | Find it | Not seen again (drawing over the start, a frame that is hidden, turned or resized, the graphics dropping out); the map now follows every change of its place | It could not be made to happen, so the cause is not proven. |

## 74 The last old screens, part 2: the pin games' results (27 Dec 2026)

Where in the world, Street view, Which way and Where and how many.

| Where | On the board | Built | Why |
| --- | --- | --- | --- |
| The map | Blue sea, brown land | The colours of the game's style | Asked: styles may not change. |
| The row, two to four players, a long name | Name and points on one line | Name on the first line, points and distance on the second | A name such as *Alexandra* does not fit beside the points. |
| Step 2, the answer | The same place on the map as step 3 | A little further out, and step 3 comes closer | The scene has a switch for flying to the answer; it must keep doing something. |
| Pins very far apart | Not drawn | The whole globe, small, so every face that can be seen at once is on it | A globe never shows its other side: a face there is left off the map and keeps its card. |
| Which way | Straight lines | The shortest way over the earth, so a long one bends a little | The arrow the player dragged on the phone is drawn the same way. |
| Where and how many, more than six players | Not drawn | The best five with their number, everybody else small under the line, and the real number only in the title | There is no room for more numbers under one line. |
| Where and how many, a question of your own | *390,000 people live there* | *The answer is 390,000* | The app cannot turn a question into a sentence. |
| Where and how many, the source of the number | Not drawn | Left out | The board has no line for it. |
| Phone, two or more players | The bottom line has your place and total | Also the race with the player before or after you | It is shown there now and had to stay. |
| Phone, on its side or very small | Not drawn | On its side the title and the card stand beside the map | The map would be a strip otherwise. |
| The map in the arcade | Not drawn | Its old layout, with the players' faces instead of letters | It shows the answer, the ranking and the next place in one moment. |

## 74 The last old screens, part 3: the other map games' results (27 Dec 2026)

Whose flag, Whose shape, Neighbours, Draw the border, Hot and cold and Paint it.

| Where | On the board | Built | Why |
| --- | --- | --- | --- |
| The map | Blue sea, brown land | The colours of the game's style | Asked: styles may not change. |
| Several faces on one country, or in the hidden city | Placed by hand | In rows beside each other on that spot, the best on top; in a big crowd smaller | They tapped the same place, and nobody's face may cover another's. |
| A tie | A crown for one | A crown for everybody who shares the first place | The rule for every result. |
| Neighbours, a neighbour that nobody can see whole (Russia next to Poland) | Not drawn | Only the part around the country, its number on the part that is seen | Whole, the country itself would be a speck. |
| Neighbours, phone, not all found | Not drawn | The missed ones grey; the title says how many there are (*Germany: 9 neighbours*) | The card already says how many you found. |
| Hot and cold | A globe wider than the screen | As large as the best one's taps and everybody's last tap allow | Nothing may lie under the title or the row. |
| Paint it, how much was right | *86% right* for 860 points | The part that was right less what was painted outside it | It is what the points count; the share alone could put a lower number above a higher one. |
| Draw the border, phone | *So close!* | That when the line scores about 60% or more, else *This is the border* | It is not true for every line. |
| No answer, one neighbour only, nobody found it | Not drawn | *Nobody tapped a country*, *Mila found it*, *Nobody found Nairobi* | One fact, like the other results. |

## 74 The last old screens, part 4: the vote, Draw together, one bus and Count the Dots (27 Dec 2026)

| Where | On the board | Built | Why |
| --- | --- | --- | --- |
| Every drawing | Wide | On a wide white sheet, the drawing itself square in the middle | Phones draw on a square paper; stretching or cutting would change the drawing. |
| Under the vote, one bus and the picking | Up to the bottom | A little shorter when the round shows its points note there | The note may not lie over a team. |
| One bus, the title | *Between them, or outside?* | *Inside or outside?* | Asked: the same question as the other version of the bus. |
| One bus, a phone that is done | Not drawn | Its small cards and sips, as in the other version of the bus | Asked: the phone stays the same as the other version. |
| Draw together, who guesses | Moving faces | Also a tick on who sent a guess | The other games do this too. |
| Draw together, who decides | *The Jets decide* | *It’s up to Jets* | It must also be right for a team called Blue. |
| Draw together, the drawing on phones | Wide and low | Higher when the phone has room | The square drawing is larger that way. |
| Draw together, the medal and place on a phone's answer | One player's | The team's place in this round, and its place with these points counted | The points of this round are added to the scores only at the end. |
| Draw together, phone: your part, the next scene and drawing | Not drawn | As they were | They are not on the board. |
| Draw together, the end screen | As it is | The scene's own title moved to the small line at the top | It pushed the drawings over the title. |
| The vote, a phone with more drawings than fit | Not drawn | They scroll, the button stays | |
| A slide the maker laid out (text boxes, moved pictures) | Not drawn | These rounds use the new screens there too | The old ones also filled the whole screen; a clock the maker placed stays where it is. |

## 75 Filled in by the room (27 Dec 2026)

| Where | On the board | Built | Why |
| --- | --- | --- | --- |
| Names, teams, faces, the round | Mila, Sam, Jets, Sharks, Music Mayhem | Bo, Cleo, Red, Blue, Music | The made-up room that *Example* already uses, as the build spec asks. |
| `{pl` | Four rows | The same four first, then *First place*, *Last place* and those for teams | Their names have the letters too; the spec searches in the words. |
| A row for teams in that list | Not drawn | *Team* in grey behind the name | *First place* is there twice. |
| − at 1, + at the most a list has | As strong as + | Fainter | It does nothing there. |
| Custom, *And…* | One filter | Each next filter is a block of its own, *And*, with × to take it away | The board does not draw a second one. |
| Custom, a list of the game | Not drawn | *Everything* and *Word* instead of the filters for people | A word has no team or points. |
| Custom, what comes out | Two faces | Faces up to three; more people are names only | They would not fit beside the names. |
| Custom, a chain it cannot show | Not drawn | *Written by hand*, its code in a box, and *Insert* | The build spec asks for only the code. |
| The one being changed, in a field of a panel | Not drawn | No ring | Those fields draw no chips. |
| A text that is full | Not drawn | *No room left in this text*, and nothing is put in | Half a placeholder would be ordinary text. |
| In the text | A chip with space around the letters | The soft chip as it was | The letters may not move while you write. |
