# Open points (redesign)

> Boards, sources and check manifests named below for finished pages (`scripts/design/manifests/…`) were removed from the working tree on 22 December 2026; they are in git under the tag `redesign-boards`.

The one list of what is still open: decisions, things not built, tests that fail, housekeeping. What is built is in BUILD_PLAN.md (the step tables); where a built screen differs from its board on purpose is in [DIFFERENCES.md](DIFFERENCES.md). When a point is done, delete it here (no strike-through, no “done”).

Cleaned up 9 December 2026 (the per-board working list was merged in here). The comparison scripts are in `scripts/design/` (see BUILD_PLAN.md, *Match the board*); what they write goes to `.local/design-check/` (not in git).

## 1. Decisions for the owner

None open. The owner answered all 19 on 11 December 2026 and the duel tie on 21 December; the lasting rules are in BUILD_PLAN.md (*Owner's decisions*), the work they started is in the sections below.

**To build from the 11 December answers**
- **Studio games of 8–9 December: publish them.** The migration `20261211120000_studio_boards_look` (11 Dec) moves their drafts to flat tiles, the boards' marks and the boards' green and red; published versions stay as they were, so each such game shows *unpublished changes* until the owner publishes it. Run `migrate deploy` on the hosted database with the next upgrade (the dev database had no such games).
- **KLIPY GIFs: check with a real key.** Built on 11 Dec (Admin → GIFs (KLIPY) for the keys, the GIF button and picker on phones). KLIPY's docs do not print the response fields, the media host or what a rate-limited key answers; the phone reads `data.data[].file.{size}.{format}.{url,width,height}` and `data.has_next`, takes media only from `https://*.klipy.com`, and moves to the next key on any failed answer. The sticker paths (`/stickers/search`, `/stickers/trending`) and the share call are as KLIPY's sidebar names them. Once the owner adds a key: open the picker on a phone, check GIFs, Stickers and Trending fill, and that a sent GIF shows on another phone.
- **Any minigame alone** (decision 6): *Play alone* comes with the arcade (8.1); any minigame as a challenge is built (3.8).
- **Foundation details** (decision 8, board 00): still to compare the switch rows' spacing, the ••• button and the cover corner icon.

**Feature requests of 4 December 2026 (planned 12 Dec)**, built in this order; each new authoring option also goes into the guide, the AI instructions and the text import. None has a board: new screens follow DESIGN.md.
- *Phase 5:* (13) a room language for everyone (host's Room settings), the shared screen included.
- *Postponed (owner, 12 Dec):* translating with an AI provider, and a grandma/grandpa mode (the Simple editor exists; whether authors switch it on themselves or a lighter full editor comes later).

- *Open, 23 Dec (5.15):* the arcade's map rounds show the place's name as the clue. Photos (Mapillary, Commons) and street view would need the server to look places up when an arcade round starts, while the owner decided (5.12) that lookups happen only in the editor. Options: (a) keep the name only; (b) let arcade rounds look up a photo when each place is drawn, with the name when none is found; (c) keep a ready set of looked-up places for the arcade, refreshed by a script.

## 2. Not built yet

- *Gallery of a finished game (built 20 Dec, owner's choices: everyone gets everything, a gallery page, also from My games, names shown; redrawn to page 41 with 7.14):* the page (`/?gallery=`) now follows the page-41 boards (filter chips, rounds, lightbox, rows, *Download all* with its progress). *Played games* in My games, the host's *Open gallery* row under the screen and the phones' *Photos, drawings & more* on the end screen follow DESIGN.md. Open:
  - Not seen in a browser yet: *Download all* on a real phone (iOS Safari saves a ZIP through its own sheet; a game with many videos makes a large ZIP in the phone's memory), and the page on the 15 built-in styles' end screens.
  - The in-app Guides (`apps/web/src/editor/guides/guide-book.ts`) have no topic for the gallery.
  - Texts are English only (the language pass).
  - Chat photos sent before 20 Dec, and photos that were already taken out of the chat, are not in any gallery.
- *Showing off (7.14, page 41, built 23 Dec; owner's choices: an optional caption of up to 80 characters, a revealed vote on pictures opens on its winner, a video that won't play is skipped after 8 s, a video card lasts as long as the video, at most 60 s):* compared with `.local/design-check/m714.json` (all 13 views; kept differences in DIFFERENCES.md §7.14). Open:
  - Not checked by the owner yet; not seen on a real phone or TV (autoplay with sound on a TV browser, a video's length measured on iOS Safari).
  - A timed show (cards every n seconds) with a video was not compared with a board (there is none); its length rule is covered by `apps/web/test/room/showcase.test.ts`.
  - The in-app Guides have no topic for captions or the picture vote yet.
  - Texts are English only (the language pass).
- *Admin sidebar (9.1, built 20 Dec; owner's choices: GIF keys under Content, Ctrl/⌘ K quick jump, phone sheet):* compared with `scripts/design/manifests/m31.json` (kept differences in DIFFERENCES.md §31–33). Open:
  - The phone sheet is not checked on a real phone yet.
  - Texts are English only (the language pass).
- *People (9.2, built 20 Dec; owner's choices: the board's list with last seen and a chip per role, a small QR in the key dialog, **More numbers** on the person page and leaderboard, quiet bulk buttons on groups):* compared with `scripts/design/manifests/m31.json` (kept differences in DIFFERENCES.md §31 People). Open:
  - Not checked by the owner yet; not seen on a real phone.
  - The leaderboard was compared with a fixed reply (`scripts/design/manifests/fixtures/leaderboard.json`), not with real finished games.
  - Texts are English only (the language pass).
- *Content (9.3, built 20–21 Dec; owner's choices: the board's feedback with the extras kept, the board's chips & packs with the server's rules, the board's join form with More style options, covers as FEATURES.md says):* compared with `scripts/design/manifests/m31.json` (kept differences in DIFFERENCES.md §32). Open:
  - Not checked by the owner yet; not seen on a real phone.
  - Covers show where `GameCover` is used today (game pickers, the minigame draw, round headers, the shared-screen intro); the arcade's open lobbies get them with 8.1–8.2.
  - A phone sends its last two minutes with a feedback report only from 21 Dec on; older reports say “None sent”.
  - Texts are English only (the language pass).
- *Patch notes and Feedback (9.5, built 21 Dec; owner's choices: parts written and guessed, the optional name kept, up to five pointed things, the button at the bottom left):* patch notes compared with `scripts/design/manifests/m09.json`; feedback checked by eye (kept differences in DIFFERENCES.md §09–10). Open:
  - Not checked by the owner yet; not seen on a real phone (the sheet, the picker with a finger).
  - Feedback has no manifest: its boards are drawn over a host room, which the check copy can't show with the panel open yet.
  - The patch notes' last visit is kept per browser, not per person.
  - Texts are English only (the language pass); the notes themselves stay English.
- *System (9.4, built 21 Dec; owner's choices: the board's six Health numbers measured (answers and reconnects over the last hour, uptime from a new `server_runs` table), one device-log line per log, Clean up also clears old room updates (practice rooms stay), the action log kept 90 days):* compared with `scripts/design/manifests/m31.json` and fixed replies (kept differences in DIFFERENCES.md §33). Open:
  - Not checked by the owner yet; not seen on a real phone.
  - Run `migrate deploy` with the next upgrade (`20261221120000_server_runs`); uptime counts from the first start after it, and a server stopped before 21 Dec shows its history only from then.
  - Reconnects are counted from the room connections since the server's start (a page reload counts as one); there is no history across restarts.
  - Health's numbers under each card (`facts`) are written by the server in English.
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
  - Look & feel › Fonts (BUILD_PLAN 7.11, built 16 Dec; owner: the kinds of text change everything): Small text now also dresses chips, labels and timers. Open: questions follow Body text (their size), not Headings as on the board; moving them to Headings would change every game's questions, so it waits for the owner.

**Owner's review of 17 December 2026** (screenshots in the chat): team points on the shared screen, *Eyes on the screen*, the standing wheel, sliding result cards, the Chips library and placed chips measured from the whole screen (`screen-letterbox.tsx`). Still open:
- None of it checked in a real room or on the owner's TV yet, and not compared with a board (no board has the chips library or the team points in columns: they follow DESIGN.md).

**Owner's review of 16 December 2026** (screenshots in the chat). Built 16 Dec. Still open:
- *Empty space around the canvas:* the canvas keeps the screen's 16:9 shape, so on a wide window it is limited by the height left above the step strip; only the step preview was widened to the canvas. Using the side space would need a smaller strip or a narrower panel (owner to decide).
- *Page 37 in the Scene editor* (built 16 Dec, waiting for the owner's OK on the side-by-sides from `m37bar.json` and `m37road.json`): the scene bar (SceneBarBoard, SceneBarOverflow) and the scene list's roadmap (SceneRoadmap).
- *Your own slide* (custom step): edited on the shared screen's canvas only; on the phone canvas it shows its preview (phones show its first text). Its texts have no translations yet.

**Owner's review of 15 December 2026** (38 screenshots in the chat). Built 15–16 Dec; what is still open:
- *Built differently from the owner's answers (16 Dec):* results texts of the removed Results screen stay editable in the After step panel (*Results texts*), since no free-text after step exists; *No limit* reactions still stop at 25 a second for the whole room (a guard for the server). Not checked by the owner yet.
- *Results without a board* (owner, 16 Dec 2026: the old results card is gone everywhere; every result without a board uses an interim layout built from RTv_points and RPhone_right, DIFFERENCES.md §20). Boards still to design: shared screen — challenge, ordering, writing (what people wrote is not shown yet: the reveal does not send it), vote without cards, duel result, guess the number's reveal, the upload and drawing gallery (all at once), nobody uploaded or drew, a minigame's list (bus game and other non-podium games); phone — challenge, ordering, writing, drawing (your own drawing is not shown yet), vote, poll, guess the number, duel, upload (built on RPhone_right).
- *Browser specs failing before this work (16 Dec, also on the last commit):* `hosting.spec` (the test bench's *Manage Player 1* row shows no *Display name* field) and `host-notes-and-preview.spec` on android-chrome (a game row has two `time` elements, so *Today* is ambiguous).

**Owner's review of 14 December 2026** (27 screenshots in the chat). Built 14–15 Dec (bugs, sounds, the Music & sounds page, media library, mixer, end screen, phone per scene). Still open:
- *Music screens in Claude Design* (owner, later): the prompt is ready in [prompts/music-screens.md](prompts/music-screens.md); paste it into Claude Design with the screenshots it lists. Not compared by manifest: the scene's *Random from a folder* (the check game has no scene playing a folder) and the media library's empty state (checked by eye).
- *Editor preview = live screen* (owner: the quiz answers were bigger and wider live). Found 15 Dec at 1280 × 720: the answers had the same size but sat lower in the editor, pushed down by the dashed *Add an image* place, which now takes no room; `editor-room-parity.spec` now also compares a quiz's answers (size and place). Not checked: a shared screen that is not 16:9 (a 16:10 laptop or an ultrawide), where the room's answers grow with the screen and the editor's 16:9 canvas cannot show that.
- *Three screens per scene* (built 15 Dec: `screens` on a scene, Play · Intro · Results over the canvas, *Intro & results screens* in the scene's first tab; `scene-screens.spec` checks them in the editor and a room). The canvas draws the intro as the room's intro board and a choice round's results as the room's revealed tiles, with sample players; a screen's text boxes are translated in Translations (15 Dec). Not yet: the results of other rounds (writing, drawing, upload, a vote, a number, a challenge…) still show the scene itself on the canvas under the screen's own texts.
- *Before and After a scene* (owner, 15 Dec; built 15 Dec: `before` and `after` on a scene, the Scene editor's strip of steps (board ST_editor, built 15 Dec; checked with `m37.json`) in place of *Show an intro before the round*, the room's steps with Next; `scene-steps.integration.test`, `scene-steps.spec`). Every scene people play has *Before the question* (title card, scoreboard first, How it works) and *After the reveal* (who got it right, points this round, scoreboard, leader), all off by default; the steps after the reveal show in the Results screen's look and graphic. Still open:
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
- `network.spec.ts` › *the join form keeps the code readable…*: once in a full run (desktop-chrome) the click on the second code box typed into the first; it passed 3 of 3 alone (11 Dec). Flaky, cause not found.

**Game kit (5.1, built 13 Dec)**
- The team boards of page 22 (MgPhoneTeam, MgPhoneTeamResult, MgTvTeamPlay, MgTvTeamResult) were built 21 Dec and compared with `scripts/design/manifests/m22.json` (kept differences in DIFFERENCES.md §22). Not seen in a real room or on a real phone yet; the server's view of a team round now sends `teamResult` (no database test of it yet: the team integration tests were being changed by another session).
- Step games (Drive the bus, Lucky doors, Left or right, Hangman, Speed run) use the kit's Done moment since 21 Dec (board MgPhoneWait, the side's board under it; *Time's up* when the host closes first). Their phone results have no board of their own: they keep the kit's result without a place where the game has none (Lucky doors, an unsolved Hangman).

**Head-to-head (5.5, built 21 Dec)**
- Pool's upright table with a power bar and spin button (H2H_pool) is not built: the pool game keeps its own controls (DIFFERENCES §24). Redoing them is its own piece.
- Not seen on a real phone or TV yet; the room duel has no Rematch (a duel is a round of the room).

**Arcade home (8.1, built 21 Dec)**
- The leader's big round buttons (*Start (2 of 3 ready)*, *Show the results*, *Play again*, the wait line on games that keep their own result) are still written in arcade-round.tsx, in English. The leader menu and the result page use texts.json.
- A Play alone lobby stays open (locked, unlisted) for 15 quiet minutes like any lobby and counts toward the 40 open lobbies.

**Map rounds, several places (5.9, built 22 Dec)**
- Not seen on a real phone, TV or the Pi; photo upload not tried with photos straight from an iPhone: only JPEG and PNG are accepted (HEIC, WebP and GIF are refused because their location cannot be removed yet), and whether Safari turns HEIC into JPEG with its location kept is unchecked.
- The pack files are built from GeoNames and Wikidata once (`npm run geo:packs`); there is no reminder to rebuild them.
- 5.12 decisions (owner, 22 Dec): the Mapillary token goes in Admin (Keys, in the database; street view and Mapillary photos stay off without it); phones look around with MapillaryJS, loaded only for street view rounds; Google Street View comes later, not in 5.12.
- 5.12 live draws (owner, 23 Dec): street view and Surprise me look places up only in the editor (by hand or *Draw now*); *Live in the room* is not offered with these clues yet, and the host's Swap takes spare places found in the editor.
- 5.13–5.15 decisions (owner, 23 Dec): build all seven map games (flag, shape, which way, neighbours, hot & cold, paint it, where & how many), in that order. Where & how many uses Wikidata facts, OpenStreetMap counts (both fetched when the packs are built) and the live feeds (Open-Meteo, local time, GBFS bike share, fetched when the round starts and frozen), plus the author's own question. Flags: a script downloads the public-domain SVGs from Wikimedia Commons once, committed. Paint it: Natural Earth regions (deserts, ranges, seas) and countries or groups of countries. Territory: battle questions in en, nl, de and ro; maps for every continent and the world, each with its regions. Today's five: not now. Build 5.12 to 5.15 straight through overnight, no commits.

**Map games in the arcade (5.15, built 23 Dec)**
- Built: the eight map games in Choose a game and Play alone, their settings, rounds that move on by themselves (the answer as soon as everyone is in, the next place 8 s later, the leader's Next and Another place), the answer on every phone, the result page with every place, the laptop layout; **Territory as one game** (turn questions that move on by themselves, picking in turn, the same teams all game, players alone as teams of one, up to 6) and the **country duel** (a head-to-head game in the arcade, phone challenges and the editor's duel scene).
- Owner decisions (23 Dec): a tie at the end of Territory is settled by **one number question** about a country on the map, the closest team wins (no answer never wins; equal answers go to the team that locked first). The country duel plays **one country** for the whole duel, drawn by chance from the chosen map. The country duel is playable **everywhere** a duel is. **Taking turns** (`"picks": "turns"`) is also a Territory setting in hosted games.
- Compared with page 49 on 23 Dec (see DIFFERENCES). Fixed then: the game settings sheet (long rows of choices pushed the steppers off the screen; now chips under their name, scrolling sideways), *One turn* as its own card, the map games' own cover colours, head-to-head before the minigames, *Territory* in the turn question's head, the team tile stretched in Territory's top cards, and the country duel filling the phone (the country fitted in view, choices two by two).
- *Open:* Territory's screens on a phone (pick, battle, tie question, end) sit inside the room's results frame (the *RESULTS* pill, the map inset), in hosted rooms and the arcade alike; boards 49/19–22 (and 48/15–20) draw the map edge to edge under a *Territory* head. Changing it touches the room's result layout for every game: proposal, a Territory-only full-screen layout like the country duel's.
- *Open:* boards 19–21 (picking, a battle, the other teams guessing) were not shot: the scripted game reached the tie question without a battle. The tie question showed *Level at the top: one question* correctly.
- *Open:* a battle choice offered *Sector 3* (a district of Bucharest) as a city in Bulgaria; the cities pack's districts should not be drawn as choices.
- No borders (owner, 23 Dec): the tap games (Whose flag?, Whose shape?, Neighbours, Hot and cold, Paint it) get *The full map* or *No borders* (`"map": { "see": "coast" }`), in the arcade and the editor; borders and names are hidden on phones and the shared screen while playing, the tapped country lights up without its name, the reveal shows the full map. Seen in an arcade flag round on the check copy; not seen in the editor's Map tab or on a real phone.
- Not played in a real lobby or tested against the database: the rules are tested by `apps/server/test/arcade/results.test.ts` (settings, results, the Territory definition and when its steps move on), `test/game/territory.test.ts` (taking turns, the tie question) and `test/head-to-head/country-duel.test.ts`, not the one-second mover (`rounds.moveOn`) for Territory, seating players alone (`seatAlone`), Territory's results read from the database (`territoryResults`) or the result page's places. Not seen on a real phone, laptop or the Pi, and not compared with page 49 by `npm run design:compare`.
- The country duel needs a country with at least eight battle questions, one a number; small countries without capitals or facts are never drawn. It ends after two misses in a row, at the score when the questions run out, or first to 1–5.
- Map rounds give no best results for the leaderboards: drawn places differ per round. The brief says “best results count only when played alone with the standard settings”; that needs the same places for everyone (like Today's five).
- The countdown to the next place uses the server's time when the answer arrived; a phone that reloads during the answer counts from then.

**Territory (5.14, built 23 Dec)**
- Not played through in a real room: the rules are tested by their own tests (contracts and server, pure rules), not by a database-backed room test, and not seen on a real phone, TV or the Pi, nor compared with boards 44, 46/11–13 and 48/15–20 by `npm run design:compare`.
- The battle questions come from our own country data and the place packs (`npm run geo:battles`): a country without a capital in the packs (Israel, Vatican City) gets no capital questions, and countries with several capitals (China, Spain, France, Italy, Norway) leave the capital choice out. The numbers are as good as the packs' Wikidata and GeoNames facts.
- Territory cannot be undone: its commands (a pick, *{team} wins*, *Skip*, *Another question*) and a Next inside its step offer no *Undo* (the country and the points stay).
- The battle questions' texts are in en, nl, de and ro; a game in another language shows English.

**The other map games (5.13, built 23 Dec)**
- Not seen on a real phone, TV or the Pi, and not compared with boards 44/01–13, 31, 32 and 46/01, 10, 14 by `npm run design:compare` (no browser run tonight). Paint it's two-finger move and zoom is our own (MapLibre's own gestures are off while painting); on a real phone it may feel stiffer than the map elsewhere.
- Not tried against the real Open-Meteo and bike-share feeds during a round (tested with their documented replies). The OpenStreetMap counts (`npm run geo:counts`) ask the public Overpass service slowly, one city at a time: tonight's run had counted only part of the World cities pack; a city without counts gets no OSM number (only the map counts). Rerun it to fill the rest; it keeps what it has.
- Neighbours: the right answers are the country's neighbours on our map, which are public (the phone colours right taps green as they come), so a player could look them up; the country itself is the question anyway.
- Flags: four countries have no flag we may use (Saint Barthélemy, Western Sahara, Oman, North Korea); Whose flag? never draws them. The flags folder is 3.4 MB in the repo.
- The Paint it reveal flips through the paintings by itself (4 s each, the same on every screen) instead of the host flipping (board 13).
- Which way? *From* is a place search plus the round's places as *To*; *Draw both by chance* (`pair`) is in the rules schema but not offered yet.
- Hot & cold: the server checks every tap's word; the taps sent with the answer are scored again by the server, but a phone could send taps it never asked about (it would only cost it taps).

**What players see (5.10, built 22 Dec)**
- *Taps cost points* counts the taps the phone sends with its pin: the fog is drawn on the phone, so the server cannot see taps that are not sent. In a team round the taps cost nothing yet (the team's points come from its combined result).
- The fog lifting on the reveal was checked by its values: a headless browser draws the globe too slowly to catch it halfway. Not seen on a real TV, phone or the Pi; the fog is a full-screen canvas drawn once a frame while the map moves.

**When it goes differently (5.11, built 22 Dec)**
- Players' photos from the lobby (built 22 Dec, the owner's choice: in the lobby): the photo's owner sits their own place out (my choice: they know where it is). Only the owner can drop a pin for a photo without a location; board 43/07 shows the host doing it in the editor, the host does not get a list of the phones' photos in the room. A photo the room played is not in the gallery yet. The phone's *Your photos* card has no board.
- A pin sent late counts by the moment the phone says Lock in was pressed (before time was up, within ten minutes, before the reveal); a phone could claim an earlier moment, which gains it only extra time while the host waits.
- Skip and Swap of the place being played cannot be undone; teammates' pins move when they settle (about half a second), the pointing ring is passed on live.
- Not seen on a real phone, TV or the Pi; joining halfway, team pins, a big group's phone result and no connection checked by tests only.

**Street view and Surprise me (5.12, built 23 Dec)**
- Not tried against the real Mapillary and Wikimedia services (no token here): the lookups are tested with their documented replies, MapillaryJS was built but never seen running a street. Check with a real token: a street loads on a phone, walking, the shared screen following the host, and the 5-second fallback.
- *Live in the room* is not offered with street view or Surprise me (owner, 23 Dec: lookups only in the editor); Swap takes from three spares found in the editor, so a fourth swap has none.
- Following the host (Only the host) is sent as the picture and where in it the host looks, ten times a second at most; not measured on a slow TV.
- Board 45/02's own ▲ ▼ buttons are MapillaryJS's arrows on the street; the Google key stays *Later*.
- MapillaryJS 4.1.2 is the last stable release (Nov 2023) and brings an old three.js; `npm audit` shows nothing for either.
- No credits page yet (see Everywhere); Mapillary and Wikimedia Commons are credited on each picture.

**Minigame tryout (8.5, built 22 Dec)**
- 8-ball's shared screen does not fit a 16:9 frame (1440 × 810): its bottom row (Side A, Side B) is cut off. Seen in the tryout; the editor's game preview uses the same size.
- The bench's own texts (Test bench, Host screen, Back to host menu…) are still written in test-bench.tsx, in English; the tryout's strip and frame use texts.json.

**Owner's review of 13 December 2026** (screenshots in the chat)
- Music tab: *Play now* only while the game playlist plays (during a scene's own song the playlist waits for it).
- Phones in a party choice and a minigame (Reactieduel) do not look like their boards (party choice results, the minigame card: step 5 for minigames).
- Test bench: phones cut off on the left at a wide window. The phone column now never overflows to the left and counts a thin scroll bar; seen in the browser tests (whose scroll bars take no room), not yet on the owner's screen.

**Owner's review of 13 December 2026, second round** (screenshots in the chat). **Owner's answers (13 Dec 2026):** a minigame after Pick teams uses the picked teams and asks only when there are none; the Round graphic is edited in place on the canvas (title, name, text, number moved and sized; extra text boxes sit over the graphic in its style) and *Make it my own* turns it into normal text boxes; the wheel note stays until the host taps *Clear*, with a wheel-scene default (*Show once*, *Until the next round*, *Until the host clears it*); four new round graphics: Spotlight & curtain, Number slam, Neon sign, Film countdown.
- *Team screens* (built 13 Dec): not yet seen in a real room or compared with `design:compare`. Drive the bus's team rows and the team podium come with 5.3.
- *answer-verdicts.spec fails on colour contrast* (found 13 Dec): axe flags the host's answer ticks (“✓ right”, “✓ counted as correct by you”, `.answer-checks`) as too low in contrast. Not caused by the Game preview work; the room's results are also being changed by the minigame session.
- *Editor = game* (owner, 13 Dec: one shared drawing, scene type by scene type, each with a check in `tests/e2e/editor-room-parity.spec.ts`). Not yet in the check: duels, party choices, Show answers, Who wrote this?, Most likely to…, Quiz about a player. The drawing square's size is not compared (the editor's phone keeps the model's notch and home bar, the test's phone has none).
- *Clipping* (fixed 14 Dec, `challenge-fit.spec.ts`). Not yet: a text with a picture next to or under it keeps the old layout (it still grows instead of shrinking); the owner's own game is not in the local database (rebuilt in the test); the editor's canvas for such a long text was not compared.

**Test bench (8.4)**
- Not checked on a real phone yet. On a small laptop (1280 × 720) the host screen covered phone 1 because the stage was measured before the room loaded; fixed 11 Dec and seen in the browser tests, not on a real laptop.

**Players and the room (steps 2–3)**
- Chat: photos and GIFs go to the whole room only. The host's chat keeps the old list.
- *About this round* in minigames and duels: still the (i) popover (their own head lines come with step 5).

**Editor (step 7)**
- Music tab: *Volume in this scene* and *Edit the game playlist…* (board MinigameMusic) are not there yet; the tab has *Mixer…* for both (*Advanced mix* is gone, owner 14 Dec), *Moment sounds* and *Crossfade with the playlist*.

**Mixer (6.5, 7.8, built 14 Dec)**
- Not compared: Mixer_deskMuted and Mixer_phoneTiming (the editor): the check copy's editor fixture did not open on 14 Dec (lands on the join page; MinigameMusic too).
- Not yet: more than one clip added to a sound track from the library (split makes more); a scene song cut by its end moment is not shaded past that moment; the room's sound clips start on each screen's own clock from when it saw the scene open (a screen that joins late starts them where they would be).
- Browser tests drive only the editor's mixer timing and its Sounds tab (scene-media.spec › *in the editor, a song goes…*); the model has unit tests in apps/web/test/mixer, the room's mix a database test.

**Everywhere**
- Board icons spot by spot: not yet compared in Game settings parts, Look parts, host and room screens and the phone dock (the boards' `data-i` emoji each stand for a Lucide icon; style.md says how). Emoji still used as UI icons in admin (leaderboard titles, with 9.x), game symbols, a few editor spots and the minigames' own marks (undercover's speaker, the bus game's drinks, with step 5).
- Language pass, in `apps/web/src/i18n/texts.json` (since 11 Dec every app text is in that one file): texts from step 3.7 on are English only (nl/de/ro hold the English words; `npm run texts:missing nl` lists them, about 1,700 per language); steps 2.1–3.6 have real translations to review. Game settings part names are English in every language.

- *Where in the world? (5.7, built 22 Dec):* kept differences in DIFFERENCES.md (42).
  - The place search needs an Overture import (docs/guides/where-in-the-world-places.md); only small test files have been imported. Run a full export once and measure its time and table size on the Pi.
  - The Brazil board (country answer) shows points halving every 500 km; a country answer's standard is 300 km (the *Europe* preset). Owner to confirm.
  - Map tiles come from OpenFreeMap (`MAP_TILES_URL`); self-hosted Protomaps tiles are for later.
  - Not tried on real phones yet: pinch and drag on the globe, dragging the pin, the reveal's frame rate on a TV browser.
  - Texts are English only (the language pass).

- *Map foundation (5.8, built 22 Dec, waiting for the owner's OK):* kept differences in DIFFERENCES.md (5.8). Open:
  - Territories and Antarctica: Greenland, Aruba and the like are drawn and named as part of their country (`kind: territory`); whether they can be a flag, shape or neighbour answer is decided with the rounds that use them (5.9 on). Antarctica and Bir Tawil are never an answer.
  - The outside map is shown once its first tile arrives and hidden after 4 failed tiles; a single missing tile up close shows as land until the next one loads.
  - Credits: Natural Earth (public domain), Wikidata names (CC0) and OpenStreetMap (shown on the map from zoom 5) have no credits page in the app yet.
  - Phones download both shape sets (144 kB gzipped); the far-out set alone would be about 32 kB, if the Pi or slow phones need it.
  - Not tried yet: real phones (pinch on the globe, the simple map without WebGL), TV browsers, the Pi (MapLibre's 500 kB worker, the globe's frame rate). The pictures here came from Chromium's software WebGL.
  - Board 48/10 (slow map) is checked by its values only: a room on the check copy cannot be made with a map round yet.

## 3. Not compared with their boards yet

KeySignIn, LookChar, FbPanel; JoinPhoneTaken, …Asking, …Linked; LobbyTv30 / 120, LobbyHost30, LobbyHostPhonePlayers, LobbyPhoneClean, LobbyPhoneGames; HostClose, HostBar, HostPhoneGame, HostPhoneImport; DockChat, DockGifs, DockPicture, DockMic, DockLanguage, Rm_break*; SPhone_duelist (the phone of a duelist), SPhone_route and SPhone_teams saved states, the vote with a choice made; RTv_cards as a timed show; SceneCanvasPicture, MinigameGraph, GraphLibraryEdit, MinigameSpec; DlgWheelTest, DlgVersionsBack, DlgTeamsAdd; challenges in their states.

Not checked at all: a real phone; the team game, minigames, drawing and picture games of the 15 built-in styles as before | after sheets (they ran, nobody looked).

## 4. Tests

**Failing**
- `editor.spec` › *scenes can be duplicated…*: dragging the question's corner up makes it taller instead of shorter (354 high, expected under 90). Fails the same on the last commit (checked 16 Dec), so it is older than the captains line and media-box work.
- `host-controls.spec` › *Undo takes back…* and *a step the server…*: the host's *Answers closed* / *Not confirmed yet…* toasts are not found (host screens, not the canvas or the phones).
- `minigame-draw.spec`: the practice room's draw cards are not found. `team-colors.spec` › *the author renames teams…*: *Team 1* matches three fields in the editor. (Seen 13 Dec; not from the team screens.)
- `timer-clock.spec` › *the timer can…*: after time is up the host has *Reveal results*, not *Next*, so the test waits for *Next*.
- `remaining-feedback.spec` › *editor practice plays a draft minigame* on android-chrome: the editor's phone layout shows a scene switcher, so the *Minigame Pick a prize* button is not found. (Seen 14 Dec, after the game kit; all other minigame specs touched by 5.1 pass.)
- `scene-media.spec` › *background playlist advances…*: once (14 Dec) the next song had not started within 10 s after *Restart track*; it passed 2 of 2 right after. Flaky.
- `criteria.spec` › *the host gives each judging criterion…*: at the end, Ada's phone has no *Judging categories* list in view (it sits folded under her own points). Fails the same on the last commit (checked 21 Dec); the host's part (page 40's categories tool) passes.
- `teams.spec` › *the host adjusts proposed teams…*: axe finds the host's step names (`hr-step-name`, #808082 on white) under 4.5:1, caught mid colour transition. Fails the same on the last commit (checked 21 Dec).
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
