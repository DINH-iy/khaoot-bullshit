# Party game redesign — design rules

The one place for tokens, components, motion and the rules we agreed while designing. Canvas: "Party game redesign". Page numbers here match the screen map (01–28).

## 1. Principles

- Calm tools, loud stage. Editor, host and settings screens are quiet (Linear-like). The shared screen and player phones are where the game's own style lives.
- Colours on the shared screen and phones are placeholders. The host picks the game style in Look (04). Judge those screens on layout, not colour.
- No fixed limits. Nothing in the design assumes a maximum number of players, answers, teams, games or songs. Every list has a "grows" plan (see 6).
- Every "Add" shows its result. Each add button has a board showing what appears after pressing it (popover, new row, sheet).
- Fewer menus. One p. menu per surface. Settings live in short tabs whose names say what's inside.
- Desktop and phone are designed together. Every screen has both, built from the same parts.

## 2. Tokens

### App chrome (editor, host, settings)

| Token | Light | Dark |
|---|---|---|
| bg | #F6F0E4 | #171410 |
| chrome (bars) | #FBF7EE | #1F1B16 |
| panel (cards, dialogs) | #FFFDF8 | #272219 |
| soft (segmented track, chips) | #F0E8D8 | #2E2821 |
| hover | #F1EADC | #2E2821 |
| border | #E4DAC7 | #3A332A |
| borderSoft | #ECE4D4 | #322C24 |
| borderStrong (switch off) | #CDC0A9 | #4B4237 |
| text | #23201B | #F6F0E4 |
| muted | #6C6456 | #B8AB96 |
| accent | #B8430F | #FF7A55 |
| accentHover | #9F380A | #FF8E6E |
| accentText | #9F380A | #FF9F84 |
| accentSoft | #FBE7DA | #3F2519 |
| onAccent | #FFFFFF | #2A0B02 |
| warn / warnBg | #8F5A00 / #FDEFC8 | #FBBF24 / #3A2C0C |
| danger | #C0143C | #FF6B8B |
| onDanger (a filled delete button) | #FFFFFF | #2A0B02 |
| ok (live, connected) | #1B7F42 | #5FCF7F |
| scrim | rgb(24 24 27 / .18) | rgb(0 0 0 / .45) |
| shadow (popover, dialog) | 0 12px 40px rgb(24 24 27/.14), 0 2px 6px rgb(24 24 27/.06) | 0 12px 40px rgb(0 0 0/.5), 0 2px 6px rgb(0 0 0/.3) |

### Stage (placeholder — real values come from the game style)

- Answer colours, in order: #E11D48, #2563EB, #D97706, #059669, #7C3AED, #0891B2, #DB2777, #65A30D. Each answer also has a shape (▲ ◆ ● ■ …) so colour is never the only cue.
- Drawing: the 16 app colours from DRAWING_COLORS, brushes Fine / Medium / Thick / Huge, plus eraser, undo, clear.
- Stage background placeholder: #0E0E13 → #272043 gradient.

### Type (Inter)

| Use | Size / weight |
|---|---|
| Page title | 24 / 700 |
| Dialog title | 18 / 650 |
| Section label | 11 / 600 caps, muted, letter-spacing .04em |
| Body / row title | 14 / 500 |
| Hint / sub | 12 / 400 muted, line-height 1.45 |
| Button | 13 desktop, 15–16 phone / 600 |
| Room code | 18–20 / 800 mono-like, letter-spacing .12em |
| Stage question | 40–56 TV, 22–26 phone / 800 |

Numbers that change (timers, scores, counts) use tabular-nums.

### Space, size, radius

- Spacing: 4, 6, 8, 12, 16, 20, 24, 32.
- Control height: 32 desktop, 44 phone (min tap target 44).
- Radius: 6 (badge), 8 (button, input desktop), 10 (segmented track, card), 12 (popover, phone button), 16 (dialog), 20 (phone sheet top).

## 3. Motion

| What | Timing |
|---|---|
| Press | scale .97, 100ms cubic-bezier(.2,.8,.2,1) |
| Hover / colour | 150ms ease-out |
| Switch knob | 180ms cubic-bezier(.2,.8,.2,1) |
| Popover / menu in | 160–200ms, from scale .96 + 4px, cubic-bezier(.2,.8,.2,1) |
| Tab content swap | 180ms ease-out fade |
| Scrim fade | 160ms ease-out |
| Phone sheet | 400ms cubic-bezier(.32,.72,0,1) |
| Toast in | 200ms, stays 4s, Undo toasts 6s |
| Stage reveal | 400–600ms; scores count up over 800ms |

Out is faster than in (about 70%). Everything respects prefers-reduced-motion (no transform, instant swaps).

### Motion follows where things come from

- **Menus, popovers and dropdowns grow out of what opened them.** The transform origin is the trigger’s corner: a menu under a top-left button opens down and to the right from its top-left corner; a menu above a bottom-right button grows up and to the left. In: scale .96 → 1, fade, 4 px slide away from the trigger, 180 ms. Out: back into the same corner, 120 ms.
- **Sidebars and panels slide from their edge** and the content next to them reflows smoothly (220 ms), never jumps. Folding to a rail shrinks the width; labels fade before the width moves.
- **Phone sheets rise from the bottom** with the sheet curve and follow your finger when dragged; let go past a third and they close.
- **Dialogs** scale from the button that opened them when there is one, otherwise from the centre.
- **Tabs and segmented controls**: the selected background slides to the new tab; the content crossfades with a 6 px shift in the direction you moved.

### Icons show the state they control

- Chevrons on dropdowns, accordions and “More options” rotate 180° when open.
- The menu icon morphs to ✕ while its menu is open; Add (+) turns 45° into ✕ while its picker is open.
- Sidebar toggles swap between “panel open” and “panel closed” icons (Lucide panel-left-open / panel-left-close) with a quick crossfade; same for the right panel and the scene-list rail.
- Play ↔ Pause and Mute ↔ Sound morph in place; volume waves follow the level.
- Copy → a check for 1.5 s; Save → a check after saving; Refresh spins while loading; Upload shows a progress ring around its icon.
- Switches slide their knob; checkboxes draw their tick; stars, hearts and bookmarks fill with a small pop.
- Notification-style icons (feedback, challenges, chat) get a short nudge when something new arrives, once, not looping.

### Small things that make it feel alive

- Lists: new rows slide in (staggered 30 ms, at most 6), removed rows collapse; reordering (scores, playlists, scenes) animates rows to their new place instead of jumping.
- Numbers that change (scores, points, timers, counts) tick or count up; the place change ↑1 / ↓1 slides in.
- Hover lifts cards 1 px with a slightly stronger shadow; press scales .97; focus rings fade in.
- Loading shows a shimmer in the shape of what is coming, not a spinner, when the shape is known.
- Drag and drop: the dragged item lifts (shadow + 2° tilt), the drop place opens up.
- Success moments draw (check marks, confetti only on the stage), errors shake once (3 px).

### Rules for all motion

- Animate transform and opacity only (60 fps on a cheap phone and a Raspberry Pi shared screen).
- Never block input: you can click the next thing while something animates.
- One set of curves: standard cubic-bezier(.2,.8,.2,1), sheet cubic-bezier(.32,.72,0,1), bounce cubic-bezier(.34,1.56,.64,1) only for small pops.
- prefers-reduced-motion: no movement or scaling, only short crossfades; icon state changes still swap.
- Game styles keep their own stage animations (Look & feel › Animations); these rules are for the app around them.

## 4. Components (shared files on the canvas, page "00 Components")

| Component | File | Props |
|---|---|---|
| Button | UiButton | label, kind primary/secondary/ghost/danger, size sm/md/lg, icon, kbd, busy, disabled |
| Switch row | UiSwitch | label, hint, on, disabled, locked |
| Segmented | UiSeg | options, cur, full, hint |
| Stepper | UiStepper | label, hint, value, unit, step |
| List row | UiRow | icon, title, sub, trail chevron/check/badge/switch/more, badge, selected, disabled |
| Toast | UiToast | tone info/ok/warn/error, text, action, undo |
| Dialog shell | UiDialog | title, sub, tabs, rows, primary, secondary, surface desktop/phone (phone = bottom sheet with grabber) |
| Avatar stack | UiFaces | names, max, size — shows first N and "+N" |

Rules for components:
- A board that needs one of these imports it. Copying the markup is not allowed for new boards; older boards move over when touched.
- Every component has hover, press, focus (3px accent ring at 18%), disabled and loading where it applies.
- Labels never wrap to 2 lines. Tabs and segments truncate with … and get a tooltip; settings tab names stay 1–2 words.

## 5. Keys

- Shortcuts are detected per platform: Ctrl on Windows/Linux, ⌘ on Mac. Show the key on buttons where it exists (kbd chip).
- Single-key actions while hosting: P pause, C close answers, A add scene (editor), Esc closes the top layer.

## 6. Growing lists (no hard limits)

- Shared screen seats: 4/5/6 per row as the room grows; past 30 it turns into a name-chip wall, newest first, "and N more".
- Open-answer walls: up to 18 seats visible, then "+N more".
- Host player list: 3 columns, search and filters appear past 12.
- Face stacks: first 5 faces then "+N".
- Answers: 2–8 tiles. 2/4 as a 2×2 grid, 3 as a row, 5+ as 3 columns on the TV and a scrolling list on phones.
- Side games on phone: 3 personal quick picks (last or most played) plus "All N games" sheet. A game can be solo, against someone, or both — shown as tags and filters. List rows, never clipped tiles.
- Vote ballots past ~8 entries page on the TV and scroll on phones.

## 7. Agreed screen rules

- Numbering on the canvas matches the screen map.
- Settings in short tabs. Room settings has 6: During the game, Sounds & music, Host tools, While waiting, Joining & invite, This room.
- Team rounds: only the captain answers. Others see "Your captain Mila answers for Sharks" and then the captain's answer when it's in.
- Host actions that can't be undone ask first; ones that can show an Undo toast instead.
- Network: actions are kept while reconnecting ("Not confirmed yet… Check again"), never silently lost.
- Profile pictures will replace letter avatars later; keep avatar slots round and 1:1.

## 8. Formats and fixed patterns (from the app)

- Room code: 6 characters (A–Z, 2–9), shown as KX7-Q2M. The dash is only for reading. Code entry = 3 boxes, a dash, 3 boxes.
- Personal key: 12 characters in 3 groups, like K7QM-4XPT-9RWD (Crockford letters, no I, L, O, U). Never confused with the room code.
- Phone dock: only in the lobby. During the whole game, in a round and between rounds, there is no bar at the bottom: Menu (left) and React (right) sit in the line at the top, 44 px each; Break is in the menu and joins the line once someone votes (page 50).
- Dropdowns: never the browser’s own list. The app’s `Dropdown`, a sheet from the bottom on phones; more than 12 choices get a search field; two to four short choices become buttons next to each other (page 55).
- Phone menus: one sheet from the bottom, ‹ title ×, sliding sideways when you go deeper (page 51).
- Phone rounds: a picture, face or number first, with a few words. Never only text, never only a picture. One “answer is in” row and one result order for every kind of round (page 53).
- Break vote uses the game’s break icon (🚬 Smoke break by default, editable in Look → Texts).
- Reactions: Recent first, then the game’s own (up to 12: emoji, short text, GIF), then the 20 standard ones (12 emoji + 8 text stickers). The host picks which are allowed; 6 per 10 s. Sounds are a separate tab (8 built-in, 6 s max, 20 s wait).
- Side games: Solo = teal, Against someone = orange, Chips = yellow, on both the tags and the filter chips (dot + word, never colour alone).
- Drawing: always all 16 app colours and 4 brush sizes.

## 9. Game kit (every minigame, now and new)

The full spec is the “Game kit” board on page 22. In short:
- Phone (page 50 replaces the head of page 22): status bar · line 60 px (Menu, icon + name 16 px, time 18 px, React; in teams the team’s letter in place of the icon) · time bar 6 px · play area · action zone (58–76 px button + 20 px and the safe area).
- Shared screen: header chip + status · one-line title (40 px) · stage · footer counts (“and N more”). 56 px side margins.
- How to play on the shared screen: a poster (name, one line, one moving picture) for 3 seconds, then three steps of at most four words; in the game’s style with one of its answer colours, no long text. Phones show the three steps with the same pictures (page 58).
- Moments: How to play → Ready (all ready or 15 s) → 3-2-1 → Play → Done (waiting) → Result. Pause freezes and keeps progress.
- One control pattern per game: big pad · choices (colour + symbol, sized to content, never stretched to fill) · aim then Lock in · number pick · draw (16 colours + sizes, eraser, undo, clear) · board/keys · stop the moment · turns.
- Reuse the app's real game visuals, never a look-alike: the pool table is the app's own canvas drawing; roulette is the app's wheel (real pocket order, CSS conic wheel, bowl, turret, ball) and RouletteBoard (0 + 1–18 | 19–36 halves, dozens/columns row, outside row, Free/1/5/10/25/100 chips + your own chip) everywhere it appears.
- Teams: everyone plays and the team scores (best / average / total), or one shared move (anyone / vote / captain). Team banner on phones; screens race teams.
- Roles: go/right green, stop/wrong red, lock-in = game accent, hurry amber, team = the team’s colour.

## 10. Icons and covers

- Icons come from one icon pack: **Lucide** (24 px grid, 2 px stroke, round caps). Never use emoji as UI icons: not in navigation, buttons, list rows, tiles, badges or headers.
- Icon sizes: 16 in desktop rows and buttons, 18–20 on phones, 20–24 inside a tile. In lists, put the icon in a tinted rounded square (accentSoft background, accentText icon, radius about 28% of the size), like the editor’s scene list.
- Emoji stay only where they are content: reactions, chat, a game’s own sound marks, card suits, chess pieces, team mascots, creature cards and slot symbols.
- In the app this replaces the Font Awesome solid set in presentation/icons.tsx with Lucide (outline). One icon component, one set.
- Every minigame and head-to-head game has a **cover** (16:10, at least 640 × 400). The default cover is the game’s colour and its Lucide icon. The owner can upload their own picture per game in Admin › Content › Minigames (32). Covers show in game pickers, the lobby (the game being played), round headers and the shared-screen intro.
