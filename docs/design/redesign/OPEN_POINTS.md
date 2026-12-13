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

**Tests that fail**
- `scene-media.spec.ts` › *in the editor, a song goes on the game’s playlist…*: dragging the second clip in front of the first in *Advanced mix › Arrange tracks on a timeline* leaves the order unchanged (desktop-chrome). It fails the same way on the last commit (checked 11 Dec), so it is older than this round of work.
- `network.spec.ts` › *the join form keeps the code readable…*: once in a full run (desktop-chrome) the click on the second code box typed into the first; it passed 3 of 3 alone (11 Dec). Flaky, cause not found.

**Steps not started**: 5.1–5.5 minigames · 6.5 mixer and 7.8 mixer in the editor · 6.6 *Your words* as its own panel (Rm_words) · 8.1–8.3 arcade · 8.5 tryout bar · 9.x admin, patch notes, feedback, and the owner bar.

**Owner's review of 13 December 2026** (screenshots in the chat)
- Music tab: *Play now* only while the game playlist plays (during a scene's own song the playlist waits for it); the board's *Mixer…* row comes with 6.5.
- Phones in a party choice and a minigame (Reactieduel) do not look like their boards (party choice results, the minigame card: step 5 for minigames).
- Drive the bus looks cluttered on the shared screen and phones (owner, 13 Dec). Boards: MgTv_bus, Mg_bus1–4 (step 5.3), on the minigame frame of 5.1 (MgTv*, MgPhone*), neither started. The TV board shows one row of cards for all teams, but every team is dealt its own four cards. **Owner's decision (13 Dec 2026): a row of cards per team** (the rules stay), in the board's style; built with 5.3.
- Test bench: phones cut off on the left at a wide window. The phone column now never overflows to the left and counts a thin scroll bar; seen in the browser tests (whose scroll bars take no room), not yet on the owner's screen.

**Test bench (8.4)**
- Not checked on a real phone yet. On a small laptop (1280 × 720) the host screen covered phone 1 because the stage was measured before the room loaded; fixed 11 Dec and seen in the browser tests, not on a real laptop.

**Players and the room (steps 2–3)**
- Chat: photos and GIFs go to the whole room only. The host's chat keeps the old list.
- *About this round* in minigames and duels: still the (i) popover (their own head lines come with step 5).

**Editor (step 7)**
- Music tab: *Volume in this scene* and *Edit the game playlist…* come with the mixer (6.5, 7.8); *Advanced mix* stays until then.

**Everywhere**
- Board icons spot by spot: not yet compared in Game settings parts, Look parts, host and room screens and the phone dock (the boards' `data-i` emoji each stand for a Lucide icon; style.md says how). Emoji still used as UI icons in admin (leaderboard titles, with 9.x), game symbols, a few editor spots and the minigames' own marks (undercover's speaker, the bus game's drinks, with step 5); the room, side games, teams, media and drawing ones were replaced on 11 Dec.
- Language pass, in `apps/web/src/i18n/texts.json` (since 11 Dec every app text is in that one file): texts from step 3.7 on are English only (nl/de/ro hold the English words; `npm run texts:missing nl` lists them, about 1,700 per language); steps 2.1–3.6 have real translations to review. Game settings part names are English in every language.

## 3. Not compared with their boards yet

KeySignIn, PatchDesktop, PatchPhone, LookChar, FbPanel; JoinPhoneTaken, …Asking, …Linked; LobbyTv30 / 120, LobbyHost30, LobbyHostPhonePlayers, LobbyPhoneClean, LobbyPhoneGames; HostClose, HostBar, HostPhoneGame, HostPhoneImport; DockChat, DockGifs, DockPicture, DockMic, DockLanguage, Rm_break*; SPhone_duelist (the phone of a duelist), SPhone_route and SPhone_teams saved states, the vote with a choice made; RTv_cards with a drawing or upload or as a timed show; SceneCanvasPicture, MinigameGraph, GraphLibraryEdit, MinigameSpec; DlgWheelTest, DlgVersionsBack, DlgTeamsAdd; challenges in their states.

Not checked at all: a real phone; the team game, minigames, drawing and picture games of the 15 built-in styles as before | after sheets (they ran, nobody looked).

## 4. Tests

**Failing**
- `scene-media.spec` › *a song goes on the game's playlist…* (“Advanced mix” order): settle with the mixer (6.5).
- `host-controls.spec` › *Undo takes back…* and *a step the server…*: the host's *Answers closed* / *Not confirmed yet…* toasts are not found (host screens, not the canvas or the phones).
- `step-games.spec` › *Bar games…*: on the phone the head line repeats the round's title (“Minigame · Left or right? No talking!”) next to the heading. `minigame-draw.spec`: the practice room's draw cards are not found. `team-colors.spec` › *the author renames teams…*: *Team 1* matches three fields in the editor. (Seen 13 Dec; not from the team screens.)
- `show.spec` › *a wheel of fortune picks…*: the editor's test spin no longer shows *Boost!* on a second click, and the host's *Spin again* is not found after a spin (failing before the 13 Dec changes; the award part has its own test now).
- `timer-clock.spec` › *the timer can…*: after time is up the host has *Reveal results*, not *Next*, so the test waits for *Next*.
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
- Owner question: may hosts see the logs of their own rooms?
- Keep logs 7 days (proposed), unless the owner wants another period.
- A per-game summary over all devices (slowest phone, number of failures), once there are enough game-over logs.
- Not checked: real phones on a real network, Safari/iOS, a long game's full log, load on the Pi.

**Reviews**
- The owner's own review of H1–H3, I1, S, T, U, W, X1–X5 and X8–X12 is not confirmed.
- Admin → Feedback: fixed reports of groups A–G and P still showed **New** when last checked.
- German and Romanian wording: review with native speakers (with the language pass).

**Known limits**
- The Android *hosting* browser test can miss its 20-second question on a slow PC; *routes* on Android was flaky once.
- Back to lobby gives the room a new code; guests' chips belong to one room, so they start over (people keep theirs).
