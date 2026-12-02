# Party game redesign — design rules

The rules we agreed while designing. Tokens and motion now live in [docs/design/style.md](../style.md); the other sections move there as their build steps land. Canvas: "Party game redesign". Page numbers here match the screen map (01–28).

## 1. Principles

- Calm tools, loud stage. Editor, host and settings screens are quiet (Linear-like). The shared screen and player phones are where the game's own style lives.
- Colours on the shared screen and phones are placeholders. The host picks the game style in Look (04). Judge those screens on layout, not colour.
- No fixed limits. Nothing in the design assumes a maximum number of players, answers, teams, games or songs. Every list has a "grows" plan (see 6).
- Every "Add" shows its result. Each add button has a board showing what appears after pressing it (popover, new row, sheet).
- Fewer menus. One p. menu per surface. Settings live in short tabs whose names say what's inside.
- Desktop and phone are designed together. Every screen has both, built from the same parts.

## 2. Tokens

Merged into the app's style guide (step 1.1): [docs/design/style.md › Tokens](../style.md#tokens). Colours (light/dark), type, space, size and radius are there with their CSS names (`--ui-*` in apps/web/src/ui/tokens.css), together with the stage placeholders. That is the one source; the canvas boards use the same values.

## 3. Motion

Merged into [docs/design/style.md › Motion](../style.md#motion): timings and curves with their tokens, reduced motion, “motion follows where things come from”, icons that show their state, and the small things that make it feel alive.

## 4. Components (shared files on the canvas, page "00 Components")

Merged into [docs/design/style.md › Components](../style.md#components) (step 1.3): the eight components live in apps/web/src/ui/, one file each, and `/?components` shows them as on page 00. A board or screen that needs one uses it; copying the markup is not allowed.

## 5. Keys

- Shortcuts are detected per platform: Ctrl on Windows/Linux, ⌘ on Mac. Show the key on buttons where it exists (kbd chip).
- Single-key actions while hosting: P pause, C close answers, A add scene (editor), Esc closes the top layer.

## 6. Growing lists (no hard limits)

Merged into [docs/design/style.md › Growing lists](../style.md#growing-lists-no-hard-limits) (step 1.4); the rules are code in apps/web/src/ui/growing-lists.ts.

## 7. Agreed screen rules

- Numbering on the canvas matches the screen map.
- Settings in short tabs. Room settings has 6: During the game, Sounds & music, Host tools, While waiting, Joining & invite, This room.
- Team rounds: only the captain answers. Others see "Your captain Mila answers for Sharks" and then the captain's answer when it's in.
- Host actions that can't be undone ask first; ones that can show an Undo toast instead.
- Network: actions are kept while reconnecting ("Not confirmed yet… Check again"), never silently lost.
- Profile pictures will replace letter avatars later; keep avatar slots round and 1:1.

## 8. Formats and fixed patterns (from the app)

Room code and personal key formats are merged into [docs/design/style.md › Codes and keys](../style.md#codes-and-keys) (step 1.6).

- Phone dock: always at the bottom (lobby, between rounds, during a round). During a round it is slimmer: Menu, React, Break.
- Break vote uses the game’s break icon (🚬 Smoke break by default, editable in Look → Texts).
- Reactions: Recent first, then the game’s own (up to 12: emoji, short text, GIF), then the 20 standard ones (12 emoji + 8 text stickers). The host picks which are allowed; 6 per 10 s. Sounds are a separate tab (8 built-in, 6 s max, 20 s wait).
- Side games: Solo = teal, Against someone = orange, Chips = yellow, on both the tags and the filter chips (dot + word, never colour alone).
- Drawing: always all 16 app colours and 4 brush sizes.

## 9. Game kit (every minigame, now and new)

The full spec is the “Game kit” board on page 22. In short:
- Phone: status bar · header (icon + name, time) 36 px · time bar 6 px · team banner 48 px (team rounds only) · play area · action zone (58–76 px button + 28 px).
- Shared screen: header chip + status · one-line title (40 px) · stage · footer counts (“and N more”). 56 px side margins.
- Moments: How to play → Ready (all ready or 15 s) → 3-2-1 → Play → Done (waiting) → Result. Pause freezes and keeps progress.
- One control pattern per game: big pad · choices (colour + symbol, sized to content, never stretched to fill) · aim then Lock in · number pick · draw (16 colours + sizes, eraser, undo, clear) · board/keys · stop the moment · turns.
- Reuse the app's real game visuals, never a look-alike: the pool table is the app's own canvas drawing; roulette is the app's wheel (real pocket order, CSS conic wheel, bowl, turret, ball) and RouletteBoard (0 + 1–18 | 19–36 halves, dozens/columns row, outside row, Free/1/5/10/25/100 chips + your own chip) everywhere it appears.
- Teams: everyone plays and the team scores (best / average / total), or one shared move (anyone / vote / captain). Team banner on phones; screens race teams.
- Roles: go/right green, stop/wrong red, lock-in = game accent, hurry amber, team = the team’s colour.

## 10. Icons and covers

Icons are merged into [docs/design/style.md › Icons, buttons, and gestures](../style.md#icons-buttons-and-gestures) (step 1.2): Lucide everywhere through one `Icon` component, emoji only as content, list icons in tinted rounded squares.

Covers are merged into [docs/design/style.md › Game covers](../style.md#game-covers) (step 1.5): `GameCover` draws the 24 defaults; uploading your own picture per game comes with Admin › Content › Minigames (32, step 9.3).
