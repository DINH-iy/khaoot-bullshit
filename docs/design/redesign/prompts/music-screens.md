# Claude Design prompt: the music screens

The owner asked (14 December 2026) for a prompt to rework the music screens in Claude Design later. Paste everything under the line into Claude Design, on the "Party game redesign" canvas. Attach screenshots of the screens as they are now (the list at the end says which).

---

Rework the music screens of a party quiz app on this canvas, desktop and phone together. The app is like Kahoot: a host runs a game on a shared screen (a TV) and players answer on their phones. Authors build games in an editor. The music screens are where an author or host chooses the songs and sounds of a game. Today they were built one at a time and don't feel like one family. Design them as one family, after the host room's Music tab (page 16), which the owner likes.

**Follow the canvas rules (page 00 and DESIGN.md).**
- These are tool screens: calm and Linear-like, in the app's own colours (`--ui-*` tokens), never in the game's look. Only the stage inside the mixer's preview may use the game's colours.
- No underlined text buttons: use real buttons, with icons where an icon is clear.
- Every remove, delete or trash button is red.
- Phones get compact screens: lists behind an icon or a sheet, short switches that open into more, and one pinned main action.
- No fixed limits: show how each list grows (30 playlist songs, 6 sound tracks with 12 clips each, any number of library files and folders).
- Every "Add" shows what appears after pressing it.

**The language of the host's Music tab to carry over**
- A "now playing" card: a 44 px accent art square with a note, the title and a small grey line under it, a thin progress bar with times, and round transport buttons (the main one filled).
- Song rows 44 px high, with a 30 px grey art square, the name, a ▶ to listen, and a soft accent background on the row that is playing.
- Small uppercase section titles in grey.
- A round ✕ to close.

**The screens (all built; redesign them, keep what they do)**
1. **Music & sounds page** (editor menu). It has three parts:
   - *Background music*: the playlist. Rows with ▶, move up, a red remove, and a "Plays" choice per row: the song itself, or one at random from a library folder (a "sound set", picked once per room). Under it: *Add songs from the library*, shuffle, fade between songs, autoplay in the lobby, and *Mixer…*.
   - *Moment sounds*: Scene starts, Countdown, Round end, Reveal and Winner. Each is Standard, Silent, Soft percussion, a built-in sound, a library file (trimmed, at most 12 s; ticks 1 s) or one at random from a folder. Each has a ▶.
   - *Sound sets*: every library folder holding audio is a set. Folders open to their files, each with a ▶.
2. **A scene's Music tab** (editor side panel, about 340 px wide):
   - Four cards: Background music / Its own song / Quieter / Silence.
   - With its own song: the song card (art, name, ▶, *Change song…*, "Plays: this song / one at random from a folder"), *Crossfade with the playlist*, and two rows that open the mixer: *Mixer…* with the levels, and *Moment sounds* with "Same as the game" or "2 own sounds".
3. **The mixer** (a large dialog; the same one in the editor and for the host in the room). It has two tabs.
   - *Tracks*:
     - The tracks are a timeline under each other: Playlist, Scene song (its clips can sit on several rows), up to 6 sound tracks, and a *Moment sounds* track. On that track the scene's own sounds are solid chips and the game's are dashed; the countdown spans its last 5 seconds.
     - Each track has its volume, M (mute) and S (solo).
     - Clips have volume points and can be split, joined, moved and trimmed.
     - The scene's moments (Scene opens, Question starts, Answers close, Reveal) are markers.
     - A selected-clip bar holds: Starts at, Ends at, Length, Gap before, Trim start, Plays (this sound / random from a folder), volume points and a red remove.
     - The toolbar holds: add/remove track, play, time, Split, Join, earlier/later, and zoom.
   - *Sounds*: the scene's own moment sounds, each "Same as the game" until it is changed.
   - On a phone: the timeline scrolls sideways, track names shorten, and the selected-clip bar keeps only Starts at and Length.
4. **The mixer's library picker** (*Add a track*, and a moment sound's "From the library…"): search, files grouped by folder, a ▶ on each, and a tap picks one. The room's host uses it too.
5. **The media library** (editor menu, and wherever a picture, video or song is chosen):
   - Tabs: Library, From YouTube and Trim a song.
   - Search, kind chips (All, Pictures, Videos, Songs, Spreadsheets), and folder, game and sort dropdowns.
   - A drop zone, then tiles: pictures show themselves; songs show an accent note square with a ▶ on the tile.
   - A details column: preview, *Used in*, Credit, Folder (type a new name to make one) and Tags.
   - A storage bar.

**Show these states for each screen**
- Empty: no songs, no folders.
- One item, and many items (more than 40 files, 30 playlist songs, 6 tracks).
- A song playing.
- A folder chosen as "one at random".
- Loading and failed loading.
- A long file name.
- The phone version.
- In the mixer: a clip selected, a volume point dragged, solo on, a muted track, and moment sounds that are all the game's.

**What I want back**
- One board per screen, desktop and phone, with the states above.
- A short list of the shared parts: song row, art square, section title, ▶ button, "Plays" choice and moment chip, so each is designed once and used everywhere.
- Notes on anything you'd change about what a screen does, marked separately from the visual redesign.

Screenshots to attach (take them from the app as it is):
- Music & sounds;
- a scene's Music tab with its own song;
- the mixer (Tracks and Sounds);
- *Add a track*;
- the media library with a song selected;
- the host room's Music tab as the reference.
