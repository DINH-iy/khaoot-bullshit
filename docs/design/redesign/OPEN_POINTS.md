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

## 2. Not built yet

**Tests that fail**
- `scene-media.spec.ts` › *in the editor, a song goes on the game’s playlist…*: dragging the second clip in front of the first in *Advanced mix › Arrange tracks on a timeline* leaves the order unchanged (desktop-chrome). It fails the same way on the last commit (checked 11 Dec), so it is older than this round of work.
- `network.spec.ts` › *the join form keeps the code readable…*: once in a full run (desktop-chrome) the click on the second code box typed into the first; it passed 3 of 3 alone (11 Dec). Flaky, cause not found.

**Steps not started**: 5.1–5.5 minigames · 6.5 mixer and 7.8 mixer in the editor · 6.6 *Your words* as its own panel (Rm_words) · 8.1–8.3 arcade · 8.5 tryout bar · 9.x admin, patch notes, feedback, and the owner bar.

**Test bench (8.4)**
- Not checked on a real phone yet. On a small laptop (1280 × 720) the host screen covered phone 1 because the stage was measured before the room loaded; fixed 11 Dec and seen in the browser tests, not on a real laptop.

**Players and the room (steps 2–3)**
- Chat: photos and GIFs go to the whole room only. The host's chat keeps the old list.
- *About this round* in minigames and duels: still the (i) popover (their own head lines come with step 5).

**Editor (step 7)**
- Music tab: *Volume in this scene* and *Edit the game playlist…* come with the mixer (6.5, 7.8); *Advanced mix* stays until then.

**Everywhere**
- Board icons spot by spot: not yet compared in Game settings parts, Look parts, host and room screens and the phone dock (the boards' `data-i` emoji each stand for a Lucide icon; style.md says how). Emoji still used as UI icons in admin (leaderboard titles, with 9.x), game symbols, a few editor spots and the minigames' own marks (undercover's speaker, the bus game's drinks, with step 5); the room, side games, teams, media and drawing ones were replaced on 11 Dec.
- Language pass, in `apps/web/src/i18n/texts.json` (since 11 Dec every app text is in that one file): texts from step 3.7 on are English only (nl/de/ro hold the English words; `npm run texts:missing nl` lists them, about 1,700 per language); steps 2.1–3.6 have real translations to review. Game settings part names are English in every language. The 132 texts no code uses are listed in `apps/web/test/i18n/known-unused.ts` (`codeCopied`, `copyCodeLabel`, most old arcade and shell texts); they and the old `.app-logo-*` / `.app-navigation*` rules go with the clean-up.

## 3. Not compared with their boards yet

KeySignIn, PatchDesktop, PatchPhone, LookChar, FbPanel; JoinPhoneTaken, …Asking, …Linked; LobbyTv30 / 120, LobbyHost30, LobbyHostPhonePlayers, LobbyPhoneClean, LobbyPhoneGames; HostClose, HostBar, HostPhoneGame, HostPhoneImport; DockChat, DockGifs, DockPicture, DockMic, DockLanguage, Rm_break*; SPhone_duelist (the phone of a duelist), SPhone_route and SPhone_teams saved states, the vote with a choice made; RTv_cards with a drawing or upload or as a timed show; SceneCanvasPicture, MinigameGraph, GraphLibraryEdit, MinigameSpec; DlgWheelTest, DlgVersionsBack, DlgTeamsAdd; challenges in their states.

Not checked at all: a real phone; the team game, minigames, drawing and picture games of the 15 built-in styles as before | after sheets (they ran, nobody looked).

## 4. Tests

**Failing**
- `scene-media.spec` › *a song goes on the game's playlist…* (“Advanced mix” order): settle with the mixer (6.5).
- `host-controls.spec` › *Undo takes back…* and *a step the server…*: the host's *Answers closed* / *Not confirmed yet…* toasts are not found (host screens, not the canvas or the phones).
- `timer-clock.spec` › *the timer can…*: after time is up the host has *Reveal results*, not *Next*, so the test waits for *Next*.
- `scene-text.spec` › *slide text, blank lines and selected letters…*: a challenge's text is weight 700 on the editor's canvas and 800 in the room (the room draws a challenge in the board layout, the canvas does not yet). It used to stop earlier, where the question ran over the text box under it (fixed 11 Dec).
- `languages.spec` › *the editor's frame in Dutch*: the Help dialog's tabs and headings are English only since it was rebuilt (the test expects “Sneltoetsen”): with the language pass.

**Not run since the latest changes**: the other minigame files, roles; the phone project ran only question-stage, round-extras and connection-states (10 Dec).
