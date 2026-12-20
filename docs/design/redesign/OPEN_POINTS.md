# Open points (redesign)

The one list of what is still open: decisions, things not built, tests that fail, housekeeping. What is built is in BUILD_PLAN.md (the step tables); where a built screen differs from its board on purpose is in [DIFFERENCES.md](DIFFERENCES.md). When a point is done, delete it here (no strike-through, no “done”).

Cleaned up 9 December 2026 (the per-board working list was merged in here). The comparison scripts are in `scripts/design/` (see BUILD_PLAN.md, *Match the board*); what they write goes to `.local/design-check/` (not in git).

## 1. Decisions for the owner

None open. The owner answered all 19 on 11 December 2026; the lasting rules are in BUILD_PLAN.md (*Owner's decisions*), the work they started is in the sections below.

**To build from the 11 December answers**
- **Studio games of 8–9 December: publish them.** The migration `20261211120000_studio_boards_look` (11 Dec) moves their drafts to flat tiles, the boards' marks and the boards' green and red; published versions stay as they were, so each such game shows *unpublished changes* until the owner publishes it. Run `migrate deploy` on the hosted database with the next upgrade (the dev database had no such games).
- **KLIPY GIFs: check with a real key.** Built on 11 Dec (Admin → GIFs (KLIPY) for the keys, the GIF button and picker on phones). KLIPY's docs do not print the response fields, the media host or what a rate-limited key answers; the phone reads `data.data[].file.{size}.{format}.{url,width,height}` and `data.has_next`, takes media only from `https://*.klipy.com`, and moves to the next key on any failed answer. The sticker paths (`/stickers/search`, `/stickers/trending`) and the share call are as KLIPY's sidebar names them. Once the owner adds a key: open the picker on a phone, check GIFs, Stickers and Trending fill, and that a sent GIF shows on another phone.
- **Any minigame alone or as a challenge** (decision 6): with step 5, after the game kit frame.
- **Your own awards** (decision 7): an optional award kind in the game file with a default; AI instructions and the text import updated.
- **Foundation details** (decision 8, board 00): done on 11 Dec: Undo pie, no ✕ on a warning toast with its own action (the app closes it; an error toast keeps its ✕), locked switch in full accent, list rows 52 px with a grey icon square, face colours by position, phone sheet tabs wrap, key chip 26 px, hex captions on `/?components`. Still to compare: the switch rows' spacing, the ••• button and the cover corner icon.

**Feature requests of 4 December 2026 (planned 12 Dec)**, built in this order; each new authoring option also goes into the guide, the AI instructions and the text import. None has a board: new screens follow DESIGN.md.
- *Phase 5:* (13) a room language for everyone (host's Room settings), the shared screen included.
- *Postponed (owner, 12 Dec):* translating with an AI provider, and a grandma/grandpa mode (the Simple editor exists; whether authors switch it on themselves or a lighter full editor comes later).

## 2. Not built yet

- *Gallery of a finished game (built 20 Dec, owner's choices: everyone gets everything, a gallery page, also from My games, names shown):* no board. The page (`/?gallery=`), *Played games* in My games, the host's *Open gallery* row under the screen and the phones' *Photos, drawings & more* on the end screen follow DESIGN.md (app tokens on the page and in the host's controls; the phone button in the game's look, as *Auto-play* beside it). Open:
  - Not seen in a browser yet: *Download all* on a real phone (iOS Safari saves a ZIP through its own sheet; a game with many videos makes a large ZIP in the phone's memory), and the page on the 15 built-in styles' end screens.
  - The in-app Guides (`apps/web/src/editor/guides/`, not in git yet) have no topic for the gallery.
  - Texts are English only (the language pass).
  - Chat photos sent before 20 Dec, and photos that were already taken out of the chat, are not in any gallery.
- *Admin sidebar (9.1, built 20 Dec; owner's choices: GIF keys under Content, Ctrl/⌘ K quick jump, phone sheet):* compared with `scripts/design/manifests/m31.json` (kept differences in DIFFERENCES.md §31–33). Open:
  - The other pages' header buttons (*Refresh*…) and content come with 9.3–9.4; *Minigames* (covers) joins the sidebar with 9.3.
  - Counts refresh on every page change, every 30 s and at once after a change on the People pages; Feedback and Live rooms get that with 9.4.
  - The phone sheet is not checked on a real phone yet.
  - Texts are English only (the language pass).
- *People (9.2, built 20 Dec; owner's choices: the board's list with last seen and a chip per role, a small QR in the key dialog, **More numbers** on the person page and leaderboard, quiet bulk buttons on groups):* compared with `scripts/design/manifests/m31.json` (kept differences in DIFFERENCES.md §31 People). Open:
  - Not checked by the owner yet; not seen on a real phone.
  - The leaderboard was compared with a fixed reply (`scripts/design/manifests/fixtures/leaderboard.json`), not with real finished games.
  - Texts are English only (the language pass).
- *Guides (page 38, BUILD_PLAN 7.10, built 20 Dec)*: the in-app manual in Help & shortcuts with Show me; compared with `scripts/design/manifests/m38.json` (kept differences in DIFFERENCES.md §38). Open:
  - Not checked by the owner yet; the 36 topics are a first set written from the user guide. New features need their topic (and Show me target, a `data-guide` name) added in `apps/web/src/editor/guides/guide-book.ts`; `apps/web/test/editor/guides.test.ts` catches lost words and renamed targets.
  - Texts are English only (the language pass).
  - Hosting a room and On the phones have no Show me: the editor can't open a room's screens.
- *Owner's review, 16 Dec (evening), still open:*
  - Pick teams bar (built 16 Dec: Make teams › Set up › Final teams with Before/After steps; Set up skipped when there is nothing to set up): not checked in a real room with the owner yet. Owner, 16 Dec: elected captains stay voted for while the teams are made (as the page-39 boards). Open: the Make teams and Set up headings become editable per scene, on the shared screen and the phone (owner's choice, not built yet).
  - *Your own slide* (built 16 Dec: up to 6 a side, *Your own slide 2*…): not checked in a real room with the owner yet.
  - Step texts (built 16 Dec): the phone canvas shows a step's preview only (its texts are edited on the shared screen's canvas); the boxes on Scoreboard after the reveal sit over the room's scoreboard, not checked in a real room yet; step texts have no translations yet.
  - A text box dragged one notch bigger jumped to a much smaller text: a box whose text was already too big now grows to hold it at its size (a question shrunk to its one line still resizes freely). Not reproduced with the owner's game; check on it.
  - Look & feel › Fonts (BUILD_PLAN 7.11, built 16 Dec; owner: the kinds of text change everything): Small text now also dresses chips, labels and timers. Open: questions follow Body text (their size), not Headings as on the board; moving them to Headings would change every game's questions, so it waits for the owner. Guides (page 38) built 20 Dec, see below.

**Owner's review of 17 December 2026** (screenshots in the chat). Built 17 Dec: a team round's results on the shared screen list the team points only; a phone stops showing *Eyes on the screen* once a challenge's results show its points; the standing wheel shrinks to the room left under the title; result cards slide like a slideshow; a team's card shows its team's points, big, next to the picture; no captains line on a challenge; the Chips tab is a library (*On this scene* with a red remove, *Add a chip*) with a new `teams` chip, and the points chip has a bin on the canvas. Still open:
- None of it checked in a real room or on the owner's TV yet, and not compared with a board (no board has the chips library or the team points in columns: they follow DESIGN.md).
- Built that evening (owner: “it needs to be 1 on 1”): a placed chip, captains line or clock now measures from the whole screen in the room as on the canvas (it measured from the card inside the screen's margins); the shared screen is always a 16:9 picture, centred, the game's background around it (`screen-letterbox.tsx`); the editor's top line in a team round spreads out as the room's. `placed-chip-parity.spec` checks the editor, the host's preview, a 16:9 TV and a 1600 × 1057 window. The Get ready and offline screens size by the picture too.
- Built later the same day: every chip is selectable on the canvas with a red bin; a team round's points in columns (12 teams fit a 1600 × 845 screen, `team-results-fit.spec`); 7+ team chips on centred lines of at most 6; `editor-room-parity.spec` passes again (3 of 3).

**Owner's review of 16 December 2026** (screenshots in the chat). Built 16 Dec. Still open:
- *Empty space around the canvas:* the canvas keeps the screen's 16:9 shape, so on a wide window it is limited by the height left above the step strip; only the step preview was widened to the canvas. Using the side space would need a smaller strip or a narrower panel (owner to decide).
- *Page 37 in the Scene editor* (built 16 Dec, waiting for the owner's OK on the side-by-sides from `m37bar.json` and `m37road.json`): the scene bar (SceneBarBoard, SceneBarOverflow) and the scene list's roadmap (SceneRoadmap).
- *Your own slide* (custom step): edited on the shared screen's canvas only; on the phone canvas it shows its preview (phones show its first text). Its texts have no translations yet.

**Owner's review of 15 December 2026** (38 screenshots in the chat; answers the same night). Order (owner): all fixes first, then the tests, then fix what the tests find. Being built 15–16 Dec; each point is deleted here once built.
- *Owner's answers:* Music & sounds ▶ plays in the row only (no big player card); Music & sounds gets tabs Songs · Moment sounds · Sound sets; the Play · Intro · Results screens and *Intro & results screens* go: existing intro texts become a *How it works* step before the scene, results texts a step after it; the scene panel's tabs are icons with the open tab's name, wrapping to a second row when there are more; team scoring (a new Teams tab on a scene): *Captain answers* (as now) or *Everyone answers* (each right player gets their points, the team gets the sum); team formation in three steps (create teams → each captain sets name and colour on the phone, the host sees it live and can change it → the final teams shown again → next scene); picture and drawing results as a gallery (picture, name under it), *one by one* or *all at once* set per scene with a host override in the room; Game settings' short sounds become the switch plus a link to the Moment sounds tab.
- *Built differently (16 Dec):* results texts of the removed Results screen stay editable in the After step panel (*Results texts*), since no free-text after step exists; *No limit* reactions still stop at 25 a second for the whole room (a guard for the server); text types are heading, body and small only; the three-step team making applies to *Pick teams* scenes (a scene that only follows earlier teams has no making step).
- *Results without a board* (owner, 16 Dec 2026: the old results card is gone everywhere; every result without a board uses an interim layout built from RTv_points and RPhone_right, DIFFERENCES.md §20). Boards still to design: shared screen — challenge, ordering, writing (what people wrote is not shown yet: the reveal does not send it), vote without cards, duel result, guess the number's reveal, the upload and drawing gallery (all at once), nobody uploaded or drew, a minigame's list (bus game and other non-podium games); phone — challenge, ordering, writing, drawing (your own drawing is not shown yet), vote, poll, guess the number, duel, upload (built on RPhone_right).
- *Browser specs failing before this work (16 Dec, also on the last commit):* `hosting.spec` (the test bench's *Manage Player 1* row shows no *Display name* field) and `host-notes-and-preview.spec` on android-chrome (a game row has two `time` elements, so *Today* is ambiguous).

**Owner's review of 14 December 2026** (27 screenshots in the chat; owner's answers the same night). Order (owner): bugs first, then sounds and the Music page and media library, then the three screens and the end screen, then animations and restyling. Nothing is committed (owner commits). Built 14–15 Dec: the bugs, the music jump (a blocked song now says so and waits), Game preview, the moment sounds, sound sets (library folders), the Music & sounds page, the media library (several files at once, folders, tags, sort, ▶ on a tile), no standard songs, the mixer in place of *Advanced mix*, the faces bobbing, the end screen (always last on the Flow; title, confetti and picture in *End screen & awards*), ties sharing a podium step, the three screens, the phone per scene, the moment sounds as a mixer track, sound sets for every placed song or sound (moment sounds, scene songs and their clips, sound clips, playlist entries), the music screens after the host's Music tab (the scene's own song, the mixer's library picker, the media library's song tiles), the *Show waveform* alignment, the round graphics' gentle motion (also on the canvas) and the break screen (a drawn mug, or the game's own picture or GIF). Still open:
- *Music screens in Claude Design* (owner, later): the prompt is ready in [prompts/music-screens.md](prompts/music-screens.md); paste it into Claude Design with the screenshots it lists. The scene's Music tab is built to MU_scene (`scripts/design/manifests/m36scene.json`, 15 Dec; *Random from a folder* checked by eye, the check game has no scene playing a folder). Owner, 15 Dec: the moment sounds on Music & sounds become the mixer's compact line (the sound's name, *Change*, ▶; built by the steps-strip session together with the mixer's Sounds tab), not MU_page's list. Music & sounds is built to its board MU_page (`scripts/design/manifests/m36page.json`, 15 Dec; the empty sound sets and a file that fails to load were checked by eye, the check copy's library has folders and loads). The library picker is built to its board MU_picker (`scripts/design/manifests/m36pick.json`, 15 Dec). The media library is built to its board MU_library (page 36, 15 Dec; side-by-sides from `npm run design:compare -- scripts/design/manifests/m36lib.json`); the empty state was checked by eye against the board, not by the manifest.
- *Editor preview = live screen* (owner: the quiz answers were bigger and wider live). Found 15 Dec at 1280 × 720: the answers had the same size but sat lower in the editor, pushed down by the dashed *Add an image* place, which now takes no room; `editor-room-parity.spec` now also compares a quiz's answers (size and place). Not checked: a shared screen that is not 16:9 (a 16:10 laptop or an ultrawide), where the room's answers grow with the screen and the editor's 16:9 canvas cannot show that.
- *Three screens per scene* (built 15 Dec: `screens` on a scene, Play · Intro · Results over the canvas, *Intro & results screens* in the scene's first tab; `scene-screens.spec` checks them in the editor and a room). The canvas draws the intro as the room's intro board and a choice round's results as the room's revealed tiles, with sample players; a screen's text boxes are translated in Translations (15 Dec). Not yet: the results of other rounds (writing, drawing, upload, a vote, a number, a challenge…) still show the scene itself on the canvas under the screen's own texts.
- *Before and After a scene* (owner, 15 Dec; built 15 Dec: `before` and `after` on a scene, the Scene editor's strip of steps (board ST_editor, built 15 Dec; checked with `m37.json`) in place of *Show an intro before the round*, the room's steps with Next; `scene-steps.integration.test`, `scene-steps.spec`). Every scene people play has *Before the question* (title card, scoreboard first, How it works) and *After the reveal* (who got it right, points this round, scoreboard, leader), all off by default; the steps after the reveal show in the Results screen's look and graphic. Still open:
  - The room's step screens are built to page 37 (boards ST_before, ST_right, ST_points, ST_leader; checked with `scripts/design/manifests/m37.json`), with the host's step list and *Skip steps*, answer times, ties and team leaders, and each phone's own result card.
  - Who got it right means the players this scene gave points; a team round that gives points to teams is not checked yet (it may show nobody). A step only counts once per scene and the order is fixed, as page 37 says (“Steps always play in this order”).
  - A minigame draw with steps before it: the host can draw during the steps, and its 20 s draw timer does not run (the host draws).
- *Phone per scene* (built 15 Dec: the scene's *Phone* group, `phone` on a scene; button texts are the scene's look texts). Not yet: the phone's title and text have no translations; the editor's phone preview of a vote and a scoreboard does not show the phone's own text line.

**Minigame draw (5.2, 14 Dec)**
- The editor's scene preview (scene-preview.tsx, being changed by another session) shows a draw with routes as plain cards: it does not look up each route's minigame for its cover yet. A draw in one scene shows the covers.
- While the cards wait, the host cannot change the 20 s after which the timer draws; the time box is hidden then.

**Tests that fail**
- `page-access.spec` (*a temporary admin failure…*: no *Retry*; *the start page shows only links…*: no *Edit games* link) and `round-edit.spec` (the round graphic's *Size* shows “%” without a number): fail on the commit of 17 Dec too (seen 17 Dec, desktop-chrome).
- `drawing.spec.ts` (*players draw blind…*) and `drawing-tools.spec.ts` (*every drawing has the full toolbox…*): the minigame steps (Perfect circle, Pass the pencil) do not appear (seen 13 Dec). Most likely the minigame *Ready* moment (step 5.1, built alongside); not checked.
- `team-colors.spec.ts` › *the author renames teams in the editor…*: Team 1's field in the editor's *Team names* has no `Red` placeholder (seen 13 Dec, desktop-chrome; the editor's team fields were not changed by the team work).
- `editors.integration.test.ts` › *work on games…*: `/api/host/access` now also answers the person's `name`, which the test does not expect (seen 13 Dec; not from the team work).
- `network.spec.ts` › *the join form keeps the code readable…*: once in a full run (desktop-chrome) the click on the second code box typed into the first; it passed 3 of 3 alone (11 Dec). Flaky, cause not found.

**Game kit (5.1, built 13 Dec)**
- The team boards of page 22 (team banner MgPhoneTeam, team race MgTvTeamPlay, team podium MgTvTeamResult / MgPhoneTeamResult) come with 5.3 (owner's decision, 13 Dec 2026); team games keep their current screens until then.
- Step 5.3 so far has the phone play of every minigame and the TV boards of Count the dots, Heads or Tails, Hangman, Left or right, Drive the bus, Undercover and Pass the pencil (BUILD_PLAN row 5.3). Still to come: the step games' phone results and waiting screens, the page-22 team boards.

**Steps not started**: 5.2–5.5 minigames · 6.6 *Your words* as its own panel (Rm_words) · 8.1–8.3 arcade · 8.5 tryout bar · 9.3–9.5 admin pages, patch notes, feedback.

**Owner's review of 13 December 2026** (screenshots in the chat)
- Music tab: *Play now* only while the game playlist plays (during a scene's own song the playlist waits for it).
- Phones in a party choice and a minigame (Reactieduel) do not look like their boards (party choice results, the minigame card: step 5 for minigames).
- Test bench: phones cut off on the left at a wide window. The phone column now never overflows to the left and counts a thin scroll bar; seen in the browser tests (whose scroll bars take no room), not yet on the owner's screen.

**Owner's review of 13 December 2026, second round** (screenshots in the chat). **Owner's answers (13 Dec 2026):** a minigame after Pick teams uses the picked teams and asks only when there are none; the Round graphic is edited in place on the canvas (title, name, text, number moved and sized; extra text boxes sit over the graphic in its style) and *Make it my own* turns it into normal text boxes; the wheel note stays until the host taps *Clear*, with a wheel-scene default (*Show once*, *Until the next round*, *Until the host clears it*); four new round graphics: Spotlight & curtain, Number slam, Neon sign, Film countdown.
- *Team screens* (built 13 Dec): a round with its own teams split into a number of teams plays in the picked teams (owner, 13 Dec: a split by exact sizes, such as one against the rest, is still made) (no second pick, no second *These are the teams*; the teams no longer change between scenes, which was that second pick). In captain rounds *who answered* lists the captains only (shared screen seats, host line). The team boxes over the scene are now the board's team chips (QTv_team), in the head line on the shared screen and as one slim row elsewhere; *These are the teams* uses the STv_teams cards, the phone the SPhone_teams card. Not yet seen in a real room or compared with `design:compare`. Drive the bus's team rows and the team podium come with 5.3; the end screen below.
- *answer-verdicts.spec fails on colour contrast* (found 13 Dec): axe flags the host's answer ticks (“✓ right”, “✓ counted as correct by you”, `.answer-checks`) as too low in contrast. Not caused by the Game preview work; the room's results are also being changed by the minigame session.
- *Editor = game* (owner, 13 Dec: one shared drawing, scene type by scene type, each with a check). First slice built 13 Dec: `tests/e2e/editor-room-parity.spec.ts` opens a cutscene, a challenge and a drawing round in the editor and in a room and fails when the main text differs in place or size, or a phone shows or hides something the editor's phone does not (`PARITY_SHOTS=<folder>` saves editor | room pictures). Fixed for those three: the cutscene is the clean slide on the shared screen (no room bar, card or *No time limit*), the challenge has the head chip, the author's text at its own size and slim chips at the bottom (no microphone), also once answers are closed, in the editor and the game; the editor's phone follows *Phones show: Nothing* and shows the text boxes in rounds with answers; the drawing square is measured inside its own phone (the editor's phone and the test bench scale it). **Game preview** built 13 Dec (owner: “or maybe add a button with a game preview”): a button above the canvas swaps it for the real game, a practice room of the draft at the selected scene, its real shared screen or a bench phone in frames; picking a scene jumps there, Refresh makes a new room with the latest changes (`tests/e2e/editor-game-preview.spec.ts`). Room sockets now open their own connection (`forceNew`, use-room.ts): sharing the editor's live-editing connection, made before the room's cookie, was refused. The host's next step is under the preview (the room's own `hostPrimaryStep`, now in room/host/primary-step.ts and used by the host screen too), with Play this scene again; Next moves the editor to the room's new scene. Built 14 Dec (owner's choices): Pause, +time, No limit, Skip and Points under the preview (Skip follows the host screen's rule, now shared: `canSkip` in room/host/primary-step.ts); the preview starts silent with a Sound button (remembered in this browser): its frames hold their media elements, audio contexts and YouTube frames (presentation/preview-sound.ts, only in a frame opened with `previewSound`). Scene types in the check, built 14 Dec: also quiz, writing, upload, vote, Pick teams, minigame and scoreboard, all passing. Vote, scoreboard, Pick teams and minigame are drawn with the room's own components and sample players (editor/scene/vote-preview.tsx, scores-preview.tsx, teams-preview.tsx, minigame-ready.tsx); the room's ballot, scoreboard and team sizes are shared with the canvas. Owner decisions (14 Dec): Pick teams shows the scene's title in place of *These are the teams* on the shared screen (the phone keeps *You're on team*); a minigame's canvas is the room's Ready screen, its title edited in the panel. The wheel scene is in the check since 15 Dec (the standing wheel's size and place; the editor's wheel now has the room's labels and hub). Not yet in the check: duels, party choices, Show answers, Who wrote this?, Most likely to…, Quiz about a player. The drawing square's size is not compared: the editor's phone keeps the model's notch and home bar, the test's phone has none. In the owner's screenshots the room may have played the published version while the editor showed the draft (the editor said *Draft*).
- *Clipping* (Cocktail ronde, fixed 14 Dec): on the shared screen an author's text (a challenge) now wraps to the screen's width and shrinks to fit the room between the head line and the chips (`tests/e2e/challenge-fit.spec.ts`, a long team challenge with categories, open and closed). Before, a second paragraph ran off both sides on one line and a long text pushed the chips off the screen. Not yet: a text with a picture next to or under it keeps the old layout (it still grows instead of shrinking); the owner's own game is not in the local database, so it was rebuilt in the test; the editor's canvas for such a long text was not compared.

**Test bench (8.4)**
- Not checked on a real phone yet. On a small laptop (1280 × 720) the host screen covered phone 1 because the stage was measured before the room loaded; fixed 11 Dec and seen in the browser tests, not on a real laptop.

**Players and the room (steps 2–3)**
- Chat: photos and GIFs go to the whole room only. The host's chat keeps the old list.
- *About this round* in minigames and duels: still the (i) popover (their own head lines come with step 5).

**Editor (step 7)**
- Music tab: *Volume in this scene* and *Edit the game playlist…* (board MinigameMusic) are not there yet; the tab has *Mixer…* for both (*Advanced mix* is gone, owner 14 Dec), *Moment sounds* and *Crossfade with the playlist*.

**Mixer (6.5, 7.8, built 14 Dec)**
- Restyled to MU_mixer (15 Dec, `scripts/design/manifests/m36mix.json`, six frames; differences in DIFFERENCES § 16).
- Compared: Mixer_desk, Mixer_phone, Mixer_phoneSounds (`scripts/design/manifests/m16x.json`; only sample content differs, see DIFFERENCES). Not compared: Mixer_deskMuted and Mixer_phoneTiming (the editor): the check copy's editor fixture did not open on 14 Dec (lands on the join page; MinigameMusic too).
- Not yet: more than one clip added to a sound track from the library (split makes more); a scene song cut by its end moment is not shaded past that moment; the room's sound clips start on each screen's own clock from when it saw the scene open (a screen that joins late starts them where they would be).
- Browser tests drive only the editor's mixer timing and its Sounds tab (scene-media.spec › *in the editor, a song goes…*); the model has unit tests in apps/web/test/mixer, the room's mix a database test.

**Everywhere**
- Board icons spot by spot: not yet compared in Game settings parts, Look parts, host and room screens and the phone dock (the boards' `data-i` emoji each stand for a Lucide icon; style.md says how). Emoji still used as UI icons in admin (leaderboard titles, with 9.x), game symbols, a few editor spots and the minigames' own marks (undercover's speaker, the bus game's drinks, with step 5); the room, side games, teams, media and drawing ones were replaced on 11 Dec.
- Language pass, in `apps/web/src/i18n/texts.json` (since 11 Dec every app text is in that one file): texts from step 3.7 on are English only (nl/de/ro hold the English words; `npm run texts:missing nl` lists them, about 1,700 per language); steps 2.1–3.6 have real translations to review. Game settings part names are English in every language.

## 3. Not compared with their boards yet

KeySignIn, PatchDesktop, PatchPhone, LookChar, FbPanel; JoinPhoneTaken, …Asking, …Linked; LobbyTv30 / 120, LobbyHost30, LobbyHostPhonePlayers, LobbyPhoneClean, LobbyPhoneGames; HostClose, HostBar, HostPhoneGame, HostPhoneImport; DockChat, DockGifs, DockPicture, DockMic, DockLanguage, Rm_break*; SPhone_duelist (the phone of a duelist), SPhone_route and SPhone_teams saved states, the vote with a choice made; RTv_cards with a drawing or upload or as a timed show; SceneCanvasPicture, MinigameGraph, GraphLibraryEdit, MinigameSpec; DlgWheelTest, DlgVersionsBack, DlgTeamsAdd; challenges in their states.

Not checked at all: a real phone; the team game, minigames, drawing and picture games of the 15 built-in styles as before | after sheets (they ran, nobody looked).

## 4. Tests

**Failing**
- `editor.spec` › *scenes can be duplicated…*: dragging the question's corner up makes it taller instead of shorter (354 high, expected under 90). Fails the same on the last commit (checked 16 Dec), so it is older than the captains line and media-box work.
- `host-controls.spec` › *Undo takes back…* and *a step the server…*: the host's *Answers closed* / *Not confirmed yet…* toasts are not found (host screens, not the canvas or the phones).
- `step-games.spec` › *Bar games…*: on the phone the head line repeats the round's title (“Minigame · Left or right? No talking!”) next to the heading. `minigame-draw.spec`: the practice room's draw cards are not found. `team-colors.spec` › *the author renames teams…*: *Team 1* matches three fields in the editor. (Seen 13 Dec; not from the team screens.)
- `timer-clock.spec` › *the timer can…*: after time is up the host has *Reveal results*, not *Next*, so the test waits for *Next*.
- `remaining-feedback.spec` › *editor practice plays a draft minigame* on android-chrome: the editor's phone layout shows a scene switcher, so the *Minigame Pick a prize* button is not found. (Seen 14 Dec, after the game kit; all other minigame specs touched by 5.1 pass.)
- `scene-media.spec` › *background playlist advances…*: once (14 Dec) the next song had not started within 10 s after *Restart track*; it passed 2 of 2 right after. Flaky.
- `languages.spec` › *the editor's frame in Dutch*: the Help dialog's tabs and headings are English only since it was rebuilt (the test expects “Sneltoetsen”): with the language pass.

**Not run since the latest changes**: the other minigame files, roles; the phone project ran only question-stage, round-extras and connection-states (10 Dec).

## 5. Checks on real devices and loose ends from before the redesign

Moved here on 11 December 2026 from the old tester-feedback, device-logs and network-checkpoint pages (removed; their history is in git).

**Real phones and networking**
- Confirmed on Android Chrome: joining over 5G with Wi-Fi off, and keeping a saved answer after a refresh. Still open: switching between Wi-Fi and mobile data (and a short airplane-mode break), locking the phone for a minute and coming back, saving during a dropped connection (pending vs. Saved, no double points), `npm run network:restart` with the room paused and resumed, a display tab that cannot command, revoking a player, and a second phone that must not see the first one's answers. Record OS/browser version, connection types and any errors.
- QR joining: scan the host screen's QR with a real phone camera.

**Real phone and TV checklist** (no recorded results yet)
- Chess board on iOS (Firefox and Safari): even squares.
- "Point at something" in the feedback panel: tapping picks the element, nothing gets pressed.
- Join screen: typing a code with the dash, the error messages, "More options".
- Round strip and floating messages: nothing jumps while saving.
- Phone results fit one screen in a busy round (many players, pictures).
- Menu button, challenge banner (Open / Later / "After this round").
- Team columns on a small phone, host drag and drop on a laptop.
- Back to lobby with several phones and the shared screen.
- Time running out in a drawing round on a slow connection (a late drawing needs two requests within 3 seconds).
- Room chips, the (i) panel and the explanation screen.
- Scene pictures, video and audio on real phones and the shared display; event sounds and music fades on a real TV.
- Real YouTube playback: autoplay limits, blocked embeds, fullscreen (browser tests use a stubbed player).
- Moving backgrounds: smoothness and legibility on a phone and the Pi display.
- Firefox: the scene panel scrollbar and the wheel test window (where R7 and R12 were reported).

**Pi and load**
- Pi capacity run (Y1): the Mac passed 10 rooms × 20 phones; no Pi result is recorded. Also time People stats with a long game history on the Pi.

**Tests still missing**
- Browser tests for the owner's **Chips & packs** admin (X6); unit and database tests exist.

**Device logs (Admin → Device logs)**
- A per-game summary over all devices (slowest phone, number of failures), once there are enough game-over logs.
- Not checked: real phones on a real network, Safari/iOS, a long game's full log, load on the Pi.

**Known limits**
- The Android *hosting* browser test can miss its 20-second question on a slow PC; *routes* on Android was flaky once.
- Back to lobby gives the room a new code; guests' chips belong to one room, so they start over (people keep theirs).
