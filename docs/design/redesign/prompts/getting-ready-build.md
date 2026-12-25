# Getting ready · build spec (page 56, canvas part 2)

Canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511. Boards: `BOARDS.md`, section 56. Every screen is also a picture at its real size in `boards/56-getting-ready/views/`.

Phones and the shared screen download a game's big files once, in the lobby. This is how everyone sees that: a thin ring around the player's face that fills up. It is a signal, never a loader: nothing waits for it.

## Read this first

- **The download itself is already built.** This step only shows it, and tells the host. Don't change what is downloaded or when, except where a rule below needs it.
- The phone on the boards has **the new lobby of page 53** (step 10.5). If that isn't built yet, put the ring around the face of the lobby there is now and change the line under the name. Build it so that 10.5 can take it over as it is.
- The host's lobby on the boards is the one of today. Everything that isn't the ring, the line above the list, the text under a name, the filter or the row on the host's phone stays as it is.
- Names, faces, numbers and the QR code are samples. Match layout, sizes, colours, icons, texts, motion and states.

## Order

1. **What a device knows about itself**: nothing needed, getting ready (with how far), ready, simpler map. One place that all screens read, with tests.
2. **The phone**: the ring, the line, the connection sheet, the get-ready screen of a map round.
3. **Telling the room, and the host's screens**: the list, the line above it, the filter, the host's phone, the note after Start.
4. **The shared screen.**

## Rules for building

**What counts as how far**

- Count what is really in, not time. Until something can be counted a small piece goes round (view *just started*). The ring never goes backwards; after a lost connection it goes on where it was.
- Done within half a second, or everything was already there: no ring, no text.
- 20 seconds is counted from the moment it starts, not while the connection is gone.
- It didn't work: after the retries that exist now, the state is *simpler map*. *Try again* in the connection sheet starts once more; the ring comes back while it runs.
- A round never changes its map while it is played. A map that comes in during a round is used from the next one.

**Telling the room**

- A device sends its state only when it changes, and how far in quarters at most. So 40 phones send a few messages each, not a stream. Limit it on the server too.
- The server accepts it only from the device itself, and only these values. It is not kept after the room closes and nothing depends on it: Start, rounds and points never look at it.
- Only the host (and the host's phone) receives it per player. Other players and the shared screen don't.
- A phone with the old page open sends nothing. Then the host sees *Phone* under the name, as now, and that phone isn't counted: “3 of 3 phones ready”.
- A game that needs nothing sends nothing, and every lobby looks exactly as it does now.

**For the host**

- *Simpler map* counts as ready. Reconnecting doesn't.
- *Just joined* wins for its first seconds, then the new text comes.
- The line above the list is a button with an explanation; keyboard and screen reader as other popovers. The text “All phones ready” is read out once.
- The Start button doesn't change and is never blocked. The note after Start uses the toasts that exist, 5 seconds, only when a round of this game needs the files.

**Look and movement**

- One ring part with a size and a thickness: 194 / 6 on the phone, 44 / 3 around a face in the list, 38 / 3 on the host's phone, 24 / 4 on the shared screen, 18 / 3 in the line and the note.
- Players' phones and the shared screen take the colours from the game's style (accent; ready is the style's own green), the host's screens the app's colours. The grey part needs enough contrast on every background, also a picture; check all built-in styles.
- Getting ready to ready takes 400 ms, as on board 7. Reduced motion: no turning, no pop; the ring takes its next step at once.
- Texts in en, nl, de and ro. They fit on one line on a phone 320 px wide, also with *Bigger text*. A maker's own text for the waiting line stays and comes back after it.
- “the map” and “the game” are two texts, not a word put together, so it stays right in every language.

## Tests that matter

- A game without a map; a map already downloaded; slow Wi-Fi; no connection to the files; the connection gone at 60% and back.
- Joining during a quiz with a map round next; the map round starting at 60%.
- 40 phones at once: how many messages the room gets, and whether the host's list stays smooth.
- A player's phone claiming to be another player's; nonsense values.
- The lobby doesn't move a pixel between the states, on 390, 375 and 320 px.
- Start at every moment.

## Not checked

- How long the download takes on real phones. The version with it wasn't on GitHub when this was designed. If it is nearly always over within half a second, tell the owner before building parts 2 to 4: then part 3 may be enough.

---

The design notes from the canvas follow, word for word.

GETTING READY
One sign everywhere: a thin ring around the player's face that fills up. The face is already on the phone, in the host's list and on the host's phone, so nothing is added and nothing moves.

ON THE PHONE
• The ring is around your own face; the line “Waiting for the host” says what happens. Same place, same height, so the lobby doesn't jump.
• Side games, chat, your look: all of it works while the ring fills. The edit button stays on top of it.
• First a small piece goes round, until there is something to count. Then it fills, never backwards.
• Done within half a second: no ring and no text at all, so nothing flashes.
• Ready: two seconds, then the ring is gone. It didn't work: no ring, four seconds of text, then “Waiting for the host”.
• 20 seconds: other words, same ring. Never a warning colour: the player can't do anything about it and doesn't have to.
• Connection lost: the ring stops and dims. Back: it goes on where it was.
• After Start the lobby is gone, so there is nothing to see. The phone goes on in the background. If the map round comes first, the round has the simpler map and says so on the get-ready screen. A round never changes its map halfway.
• “Try again” is only in the connection sheet (tap the bars).

THE LOBBY ON THE BOARDS
This is the new lobby of page 53. If that one isn't built yet: the ring goes around the face of the lobby you have now, and the line under the name changes (“Waiting for the host to start. Keep this screen open.”).

LOOK
The ring has the game's accent colour, ready is the style's green. On top of any background the grey part of the ring keeps it visible. A maker's own text for the waiting line comes back when the phone is ready.

SCREEN READERS
The line is read once per change (“Getting the map ready”, “Ready to play”). The ring itself is not read, and not every step of it.

FOR THE HOST
• The same ring around each face; the text under the name says the rest. The green or yellow dot still only means connected or not.
• One line above the list with a small ring for the whole room. Click it: what it means, and who isn't ready yet. Everyone ready: a tick, and it stays, so you know.
• “Ready · simpler map” counts as ready: that phone can play.
• 40 players: one more filter, Getting ready, only while there is someone in it.
• The host's phone: a row in the list with checks that is already there. The players' sheet opens with the same explanation.
• The Start button never changes and never waits. Pressed too early: the game starts, and a note says so for 5 seconds.
• Reconnecting players don't count as ready, but as before you can start without them.

FUNCTIONAL CHANGES
1. A phone tells the room how far it is: getting ready, ready, or simpler map. Only when it changes, and at most four steps in between (a quarter each), so 40 phones don't flood the room.
2. The host's screen gets that per player. Other players and the shared screen don't.
3. The shared screen's own state for the host: “Shared screen connected · Getting the map ready” or “· Simpler map” under it.
4. “Try again” on the phone.
5. The filter Getting ready.
A game that needs nothing sends nothing and shows nothing.

LATER
The words change to “Getting the game ready” when there is more than the map (pictures, songs, fonts). The rest stays the same.

ON THE SHARED SCREEN
A TV is read from across the room, so there is nothing to read here: a ring of 24 px behind the game's name. After 20 seconds, or when it didn't work, it just goes away. The host sees what is going on.

THE MOVEMENT
• 0–150 ms the ring closes, 150–200 ms it turns green, 200–400 ms the tick pops in.
• Two seconds later both fade in 260 ms (one second on the shared screen).
• In the host's list the ring closes and fades; “Ready” with a small tick comes in its place.
• Reduced motion: no turning, no pop. The ring jumps to its next step and disappears at once.

NOT CHECKED
The download isn't in the version on GitHub yet, so the timing is a guess: with good Wi-Fi it can be over before anyone sees it.
