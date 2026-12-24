# Claude Design prompt: getting the game ready (the lobby download)

The owner asked (23 December 2026) for a prompt to design how phones and screens show that they are getting a game's files ready in the lobby. Paste everything under the line into Claude Design, on the "Party game redesign 2" canvas (https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511), as a new page. Attach screenshots of the lobby as it is now: the phone lobby, the host lobby with its player list, and the shared screen's lobby.

---

Design how a party quiz app gets its game ready in the lobby, on the phone, the host screen and the shared screen. The app is like Kahoot: a host runs a game on a shared screen (a TV) and players answer on their phones. Players join in a lobby and wait there until the host presses Start.

**What happens (already built)**
- Some games need big files before a round can play. Today that is the map: *Where in the world?* and *Territory* rounds need a map library of about 1 MB and our own country shapes of about 150 kB. Later this can also include the game's pictures, videos, songs and the style's fonts.
- As soon as a phone or screen is in the lobby of such a game, it downloads these files quietly, once. A game without such files downloads nothing extra.
- Nothing waits for it. A phone can join, pick its look, chat and play the side games while it downloads. The host can press Start at any time.
- If the download fails, the game still plays. The map round then uses the simple map, which is our own drawing with no outside service, so a failed download costs looks, not the round.
- Street maps, place names and street views are fetched up close during the round. They can't be prepared ahead of time, because a phone must not know the places before the round.

**What to design: a small, calm "getting ready" signal, never a blocking loader.**

**Follow the canvas rules (page 00 and DESIGN.md).**
- Phones and the shared screen keep the game's look (its style's colours, fonts and corners). The host's controls, the host lobby and room settings use the app's own colours (`--ui-*` tokens).
- Phones get compact screens: no extra full-width bars, and one pinned main action, as the lobby has now.
- No underlined text buttons: use real buttons, with icons where an icon is clear.
- Use plain words a guest at a party understands. Don't say "assets", "cache" or "MB".

**The screens**
1. **Phone lobby.** Something small near the player's own card or the room bar shows that this phone is getting the game ready, then that it is ready. It must not push the lobby's content down or move the pinned action. Show it in at least three game styles (Party, Pub quiz, Bright & playful).
2. **Host lobby, player list.** Per player: a small mark for "getting ready" and "ready", next to the existing connected mark. Above the list: one short line, such as "3 of 4 phones ready". Clicking it explains in one or two sentences that the game starts fine anyway. Show a list of 4 and of 40 players.
3. **Shared screen lobby.** Whether the TV needs anything at all: it downloads the same files. At most a tiny mark that disappears when it is ready. The TV is seen from across the room, so nothing that looks like an error.
4. **Host pressing Start while phones are not ready.** No dialog that blocks. At most a short note in the Start area ("2 phones are still getting the map ready, they'll catch up").

**Show these states for each screen**
- The game needs nothing extra: nothing shows (show that the lobby looks exactly as now).
- Getting ready: just started, and halfway, if a progress shape fits.
- Ready.
- Slow: still not ready after about 20 seconds (a weak Wi-Fi).
- Failed: the files could not be downloaded. Explain that the game still plays, with a simpler map.
- A phone that joins late, after the host pressed Start, while a map round is coming.
- A phone that lost its connection and came back.
- A long player name next to the mark (host list).
- The phone version of the host lobby (the host's phone as remote).

**What I want back**
- One board per screen (phone, host lobby, shared screen), with the states above, and the phone in three styles.
- The exact words for each state, in English.
- How the mark moves from getting ready to ready (a short animation, at most 400 ms, and without movement when reduced motion is on).
