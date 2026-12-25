# Product style

Visual standards for player phones, the host, the shared display, the editor, and their previews.

## Visual direction

Put one strong visual at the center of each round. A chart, board, gesture surface, or illustration should carry the state at a glance. Use a quiet background, a consistent type scale, and an accent for the current action or outcome. GuessDash is the reference for clarity, restraint, and the way a game has a recognizable visual idea. Match that level of clarity with our own layout, graphics, and identity. [GuessDash](https://guessdash.com/) · [Extraplot](https://guessdash.com/extraplot)

Keep the editor neutral and use the active game's theme in play. Theme choices can change colors and typography within the same layout budget. Keep touch targets, safe areas, and critical controls consistent. [Editor boards](redesign/BOARDS.md)

**Calm tools, loud stage.** Editor, host, admin and settings screens are quiet and use the app tokens below. The shared screen and player phones take their colours, fonts, shapes, timers and animations from the game's style (`--r-*`, set by Look & feel). The app tokens never change a game style's values; built-in and saved styles keep their meaning. [Redesign rules](redesign/DESIGN.md)

## Tokens

The app's own tokens live in [apps/web/src/ui/tokens.css](../../apps/web/src/ui/tokens.css) as `--ui-*` custom properties on `:root`. Use them in new and redesigned app screens instead of hand-picked values. Light and dark follow the organiser's theme choice (`theme.ts` sets the root's `color-scheme`; the tokens use `light-dark()`).

### Colours (app chrome: editor, host, settings, admin)

| Token | Use | Light | Dark |
| --- | --- | --- | --- |
| `--ui-bg` | page background | #F6F0E4 | #171410 |
| `--ui-chrome` | bars | #FBF7EE | #1F1B16 |
| `--ui-panel` | cards, dialogs | #FFFDF8 | #272219 |
| `--ui-soft` | segmented track, chips | #F0E8D8 | #2E2821 |
| `--ui-hover` | row and button hover | #F1EADC | #2E2821 |
| `--ui-border` | borders | #E4DAC7 | #3A332A |
| `--ui-border-soft` | dividers | #ECE4D4 | #322C24 |
| `--ui-border-strong` | switch off | #CDC0A9 | #4B4237 |
| `--ui-text` | text | #23201B | #F6F0E4 |
| `--ui-muted` | hints, section labels | #6C6456 | #B8AB96 |
| `--ui-accent` | primary action, selection | #B8430F | #FF7A55 |
| `--ui-accent-hover` | primary hover | #9F380A | #FF8E6E |
| `--ui-accent-text` | accent text and icons on soft | #9F380A | #FF9F84 |
| `--ui-accent-soft` | icon squares, selected rows | #FBE7DA | #3F2519 |
| `--ui-on-accent` | text on accent | #FFFFFF | #2A0B02 |
| `--ui-warn` / `--ui-warn-bg` | warnings | #8F5A00 / #FDEFC8 | #FBBF24 / #3A2C0C |
| `--ui-danger` | remove, delete, errors | #C0143C | #FF6B8B |
| `--ui-on-danger` | text on a filled delete button | #FFFFFF | #2A0B02 |
| `--ui-ok` | live, connected | #1B7F42 | #5FCF7F |
| `--ui-scrim` | behind dialogs and sheets | rgb(24 24 27 / .18) | rgb(0 0 0 / .45) |
| `--ui-shadow` | popovers, dialogs | 0 12px 40px rgb(24 24 27/.14), 0 2px 6px rgb(24 24 27/.06) | 0 12px 40px rgb(0 0 0/.5), 0 2px 6px rgb(0 0 0/.3) |
| `--ui-focus-ring` | keyboard focus | 3px accent ring at 18% + 1px accent | same |

Stage colours on the canvas boards (answer colours #E11D48, #2563EB, #D97706, #059669, #7C3AED, #0891B2, #DB2777, #65A30D; background #0E0E13 → #272043) are placeholders: real values come from the game style. Each answer also has a shape (▲ ◆ ● ■ …) so colour is never the only cue. Drawing always offers the 16 app colours (`DRAWING_COLORS`) and the brushes Fine, Medium, Thick and Huge, plus eraser, undo and clear.

### Type

Inter where the device has it, otherwise the system font (`--ui-font`). Sizes are in rem so browser text zoom keeps working. Numbers that change (timers, scores, counts) use `tabular-nums`.

| Use | Size / weight | Token |
| --- | --- | --- |
| Page title | 24 / 700 | `--ui-text-page` |
| Dialog title | 18 / 650 | `--ui-text-dialog` |
| Section label | 11 / 600, caps, muted, letter-spacing .04em | `--ui-text-section`, `--ui-section-tracking` |
| Body, row title | 14 / 500 | `--ui-text-body` |
| Hint, sub | 12 / 400, muted, line-height 1.45 | `--ui-text-hint` |
| Button | 13 desktop, 15–16 phone / 600 | `--ui-size-button`, `--ui-size-button-phone` |
| Room code | 18–20 / 800, monospace, letter-spacing .12em | `--ui-text-code`, `--ui-code-tracking` |
| Stage question | 40–56 TV, 22–26 phone / 800 | from the game style |

The `--ui-text-*` tokens are `font` shorthands: `font: var(--ui-text-body)`.

### Space, size, radius

- Spacing `--ui-space-1` … `--ui-space-8`: 4, 6, 8, 12, 16, 20, 24, 32 px.
- Control height: `--ui-control` 32 px on desktop, `--ui-control-phone` 44 px on phones; touch targets at least `--ui-target` 44 px.
- Radius: `--ui-radius-badge` 6, `--ui-radius-control` 8 (button, desktop input), `--ui-radius-card` 10 (segmented track, card), `--ui-radius-popover` 12 (popover, phone button), `--ui-radius-dialog` 16, `--ui-radius-sheet` 20 (phone sheet top).

## Layout and space

- Center the game area, the main graphic, the action group, and short state messages. Keep equal gutters on both sides. Align labels within forms and table cells so values are easy to scan.
- Start with **12–16 px** outer phone padding, **8–12 px** between related elements, and **16–24 px** between groups at default text size. Separate neighboring boxes and account for borders, outlines, and focus rings. Prefer a single main surface with breathing room.
- The entire active round fits in the visible area. The player can see the prompt, play surface, current state, and submit or restart action together. The shared screen fits its whole board and primary result above the fold. Host tools and editor popup actions stay inside their window.
- Budget for browser bars, the keyboard, safe areas, the room controls, and the editor dock. Size the main visual against the **remaining height and width**. Keep a drawing canvas square and a chart or board in its intended proportions as it shrinks.
- When space is tight, shorten copy, collapse decorative chrome, reduce padding to the small spacing step, and move supplementary content behind an explicit control. Then resize the visual. Keep primary buttons reachable at the new size. Keep keyboard focus visible and preserve browser text zoom.
- Use categories for finding a game. Paginate a category or a long results list when all items cannot fit. Keep Previous, Next, and the current page reachable and keyboard operable. Art and controls stay within the visible page. Page height depends on the actual layout and text size. The editor canvas may pan, and dedicated help or reference content may scroll within its own view. [GOV.UK pagination](https://design-system.service.gov.uk/components/pagination/) · [W3C reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)

## Text and results

- **Underlined UI text is forbidden.** This includes links, button labels, headings, and text on hover or focus. Make inline links recognizable with a contrasting color and a non-color cue such as a link icon. Use a button with a clear label for standalone navigation such as **Back to host menu**. Keep a visible focus outline for keyboard users.

| Element | Default phone sizing and limits |
| --- | --- |
| Round question or title | 18–24 px at default text size. Aim for one line, with room for two. |
| Instruction | One short sentence, typically 15–16 px. Put scoring rules and examples behind the info button. |
| Button label | Usually one to three words, typically 15–16 px. Use the action name, such as **Lock in**. |
| Status or secondary label | 14–16 px. Use a short phrase such as **Paused**, **Saved**, or **Time up**. |
| Highlighted metric | Up to 32 px for a single short value. Keep the number and unit together. Put its explanation on a separate short label at normal size. |

These are visual bounds at default zoom. Relative font units support larger text settings. Words and value–unit pairs stay intact, and headings and scores leave room for controls. Use tabular numerals for values that change. [MDN clamp and text sizing](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/clamp)

Show the personal outcome once on phones. Give the TV or host one compact group result, with rank, name, measurement, and points combined where practical. Keep public results paged when the full list cannot fit. Show the most useful outcome first. Use a bounded icon and a short action for waiting, timeout, and error states. Save detail for the info button or a secondary view.

## Icons, buttons, and gestures

- **One icon set: Lucide with the boards' drawings on top** (outline, 24 px grid, 2 px stroke, round caps), through the one `Icon` component in [apps/web/src/presentation/icons.tsx](../../apps/web/src/presentation/icons.tsx). Icons are named by their Lucide name; add one by copying its path from lucide-static 0.469.0. Where a redesign board draws its own icon (scene types, the editor's views and menu rows), that drawing is in [board-icons.ts](../../apps/web/src/presentation/board-icons.ts) and wins over Lucide's under the same name. The boards write icons as emoji in their sources (`data-i="👑"`); each stands for a Lucide icon (👑 crown, 🗳️ vote, 🎉 party-popper, 🪙 coins, 👀 eye…): use the icon, never the emoji. Without `size` an icon is 1em (a text icon); sizes are 16 px in desktop rows and buttons, 18–20 px on phones and 20–24 px inside a tile. In lists, put the icon in a rounded square: grey (`--ui-soft` background, `--ui-text` icon) by default, tinted when the row has its own colour (a game, an award); radius about 28% of the square. List rows are at least 52 px high on a computer (board 00).
- **Emoji are content, never UI icons.** They stay in reactions, chat, a game's own sound marks, card suits, chess pieces, team mascots, creature cards and slot symbols; never in navigation, buttons, list rows, tiles, badges or headers.
- **Answer marks are not icons.** Route arrows and shapes (▲ ◆ ● ■ …) belong to the game's look and keep their filled drawings ([mark-icons.tsx](../../apps/web/src/presentation/mark-icons.tsx)). Phone-menu glyph names saved in games (`phoneMenuIcons`) stay as they are; the app draws each with its Lucide icon.
- Use a recognizable icon, diagram, or original illustration when it communicates faster than a sentence. Use one icon family and consistent weight for controls. Use a fixed, centered square for game badges. Keep longer game names in their own text column. Decorative icons are hidden from assistive technology.
- Pair an unfamiliar symbol with a short label. Every interactive icon needs an accessible name and a visible focus indicator. Use shape, a checkmark, or a short label alongside color for selection and game cues.
- **Browser-default disclosure triangles are forbidden.** Use a labeled control with an explicit open and closed state, a styled indicator, and a visible keyboard focus ring.
- Keep one primary action per state. Align related controls and make destructive actions distinct, with a confirmation that explains the effect. **Remove and delete buttons are always outlined in red**: red border and red icon or label on the normal background, with a light red tint on hover. This includes icon-only trash buttons. The final confirm button in a confirmation dialog is solid red. In the editor, use `danger-icon` for icon buttons and `danger-outline` for buttons with a label. Provide **44 × 44 CSS px** touch targets as the project default, with at least 8 px of separation between neighboring actions. The visual icon may be smaller. Text and controls have sufficient contrast in light and dark themes. [W3C target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Prefer native range inputs for sliders and style the visible rail, thumb, and focus ring. Keep a full-height touch target around the smaller rail. Sliders support touch, dragging, arrow keys, and Home and End. In **Cut the Line**, always show the left endpoint as **0%** and the right as **100%**. Keep the target percent near the rail. Keep the internal scale and current percent out of the visual layout while guessing and preserve accessible range feedback. Show the target and cut at reveal. [MDN range input](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/range) · [W3C slider pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider/)
- For sliders where the exact value is useful, show it in a badge and offer one-step **− / +** controls. Limit tick labels to the ones that fit at the current width. In results, spell out units when an abbreviation would be unclear. Show **percentage points** for the distance between two percentages.

## Components

App screens (editor, host, admin, menus) are built from the shared components in [apps/web/src/ui/](../../apps/web/src/ui/), one file each, made from the tokens above. They match canvas page 00; open `/?components` to see them all, light and dark side by side. New screens use them instead of their own markup; older screens move over when their step is built.

| Component | File | Use |
| --- | --- | --- |
| Button | `button.tsx` | `kind` primary / dark (Add) / secondary / ghost / danger (outlined red, `solid` for the final confirm), `size` sm / md / lg, `icon`, `kbd`, `busy`, `disabled`, `full`; icon-only needs `aria` |
| Switch row | `switch-row.tsx` | label, hint, on, `locked` (who set it), phone size |
| Segmented | `segmented.tsx` | a few options side by side; arrow keys, Home, End |
| Stepper row | `stepper-row.tsx` | number with − / +, typing, min, max, unit |
| List row | `list-row.tsx` | icon in a tinted square (or an emoji glyph for content), title, one-line sub, chevron / check / ••• / badge |
| Toast | `toasts.tsx` (`useToasts`, `ToastStack`) | info, ok, warn, error, busy; Undo for 6 s with a countdown ring; errors and actions stay until handled |
| Dialog / phone sheet | `dialog.tsx` | title, sub, tabs, body, primary and secondary action; `surface="phone"` is a bottom sheet with a grabber |
| Avatar stack | `avatar-stack.tsx` | first 5 faces, then “+N”; no upper limit |

Every component has hover, press (.97), focus (3 px accent ring at 18%), disabled and busy where it applies. Labels never wrap; they truncate with … and show the full text as a tooltip. An area that needs its own light or dark (a preview, the components page) gets the class `ui-scheme` and its own `color-scheme`.

## Codes and keys

- **Room code:** 6 characters (A–Z, 2–9), always shown as `KX7-Q2M` (`formatRoomCode` in the contracts). The dash is only for reading: copying, links and QR codes use the plain code, and typing accepts both. Code entry is 3 boxes, a dash, 3 boxes.
- **Personal key:** 12 characters in 3 groups, `K7QM-4XPT-9RWD` (Crockford letters, no I, L, O or U). It never looks like a room code.

## Game covers

Every minigame and head-to-head game has a cover: 16:10, filling the width it gets, in game pickers, the lobby (the game being played) and round headers. *How it works* on the shared screen uses the pictures in [apps/web/src/how-it-works](../../apps/web/src/how-it-works/) in the style's own colours instead; an owner's uploaded cover replaces the poster's picture there. Use `GameCover` ([apps/web/src/presentation/game-cover.tsx](../../apps/web/src/presentation/game-cover.tsx)); small badges use `GameSymbol`, the same icon. The default cover is drawn, not an image: the game's colour from a light glow at the top left to a dark corner, a faint dot grid, its Lucide icon on a frosted tile and large in the right corner. Colours and icons are in [game-covers.ts](../../apps/web/src/presentation/game-covers.ts), one entry per game. An owner's own picture (Admin › Minigames, at least 640 × 400) replaces the default when it is set.

## Growing lists (no hard limits)

Nothing assumes a maximum number of players, answers, teams, games or songs. The rules live in [apps/web/src/ui/growing-lists.ts](../../apps/web/src/ui/growing-lists.ts) so every screen grows the same way. Small rooms keep the layout they always had.

- **Lobby seats on the shared screen:** up to 12 players big seats with a few empty ones; 13–20 smaller seats, 5 a row; 21–30 six a row; past 30 a wall of name chips, newest first (outlined), the first 48 and “and N more”.
- **Scoreboard on the shared screen:** everyone up to 12; then two columns of 8 (places 1–8 down the first) and “and N more · everyone sees their own place on their phone”. The host and the phones always list everyone.
- **Who answered (open answers, drawings, uploads):** up to 18 seats, then 17 and a “+N more” seat.
- **Host player list:** past 12 players a search field (case and accents do not matter) and All / Reconnecting filters; the list fills as many columns as fit.
- **Face stacks:** the first 5 faces, then “+N” (the Avatar stack component).
- **Answers:** 2–8 tiles; 2 and 4 as a 2 × 2 grid, 3 as a row, 5 and more as 3 columns on the TV and a scrolling list on phones. Vote ballots past about 8 entries page on the TV and scroll on phones.
- **Side games on a phone:** 3 personal quick picks (last or most played) and an “All N games” sheet, as list rows, never clipped tiles.

## Motion

Use motion for a game cue, direct feedback, or a reveal. Keep small responses around 120–200 ms and ordinary transitions around 200–300 ms. A graph reveal or coin toss can take longer when the result is the focus. Keep the surface and controls in place throughout, and keep the game state correct if playback is skipped or interrupted. Respect `prefers-reduced-motion` with instant or lower-motion feedback. Give the host playback controls for reveals they need to show again. [MDN reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion)

Game styles keep their own stage animations (Look & feel › Animations). The rules and tokens below are for the app around them.

### Timings and curves

One set of curves: standard `--ui-ease` cubic-bezier(.2,.8,.2,1), sheet `--ui-ease-sheet` cubic-bezier(.32,.72,0,1), and bounce `--ui-ease-bounce` cubic-bezier(.34,1.56,.64,1) only for small pops.

| What | Timing | Tokens |
| --- | --- | --- |
| Press | scale .97, 100 ms, standard curve | `--ui-press-scale`, `--ui-dur-press` |
| Hover, colour | 150 ms ease-out | `--ui-dur-hover` |
| Switch knob | 180 ms, standard curve | `--ui-dur-switch` |
| Popover, menu in / out | 180 ms from scale .96 and a 4 px slide / 120 ms | `--ui-dur-pop`, `--ui-dur-pop-out`, `--ui-pop-scale`, `--ui-pop-shift` |
| Tab content swap | 180 ms fade with a 6 px shift | `--ui-dur-tab`, `--ui-tab-shift` |
| Scrim fade | 160 ms ease-out | `--ui-dur-scrim` |
| Sidebar, panel | 220 ms | `--ui-dur-panel` |
| Phone sheet in / out | 400 ms / 280 ms, sheet curve | `--ui-dur-sheet`, `--ui-dur-sheet-out`, `--ui-sheet-from` |
| Toast in | 200 ms; stays 4 s, Undo toasts 6 s | `--ui-dur-toast`, `--ui-toast-stay`, `--ui-toast-undo-stay` |
| Reveal in app screens | 400–600 ms; scores count up over 800 ms | `--ui-dur-reveal`, `--ui-dur-count` |
| Card hover lift, error shake | 1 px up; 3 px once | `--ui-lift`, `--ui-shake` |

Out is faster than in (about 70%). Animate `transform` and `opacity` only, so a cheap phone and a Raspberry Pi shared screen stay at 60 fps. Never block input: the next thing can be clicked while something animates.

**Reduced motion.** Under `prefers-reduced-motion: reduce` the tokens remove all movement and scaling (scale 1, shifts 0, sheets appear in place) and keep only short crossfades of 120 ms or less; count-ups are instant. Icon state changes still swap. Components that use the tokens get this for free; anything that moves without them needs its own reduced-motion rule.

### Built in

Use these instead of writing motion per screen; they follow the tokens and reduced motion by themselves.

| What | Where |
| --- | --- |
| Where a popover or menu grows from, where a dialog grows from | `popoverOrigin`, `openerOrigin` in [ui/motion.ts](../../apps/web/src/ui/motion.ts); the app's Dropdown and Dialog use them |
| Grow-in, tab shift, lift on hover, shake, spin | classes `ui-pop-in`, `ui-tab-in`, `ui-lift`, `ui-shake`, `ui-spinning` in [ui/motion.css](../../apps/web/src/ui/motion.css) |
| Chevrons and + that turn; two icons that swap (menu ↔ ✕, play ↔ pause); copy → check | `TurnIcon`, `SwapIcon`, `CopyButton` in [ui/state-icons.tsx](../../apps/web/src/ui/state-icons.tsx) |
| Numbers that count up; rows that move to their new place and slide in | `useCountUp` / `CountUp`, `useListMotion` (rows with `data-flip-key`) in [ui/motion-hooks.tsx](../../apps/web/src/ui/motion-hooks.tsx) |
| Phone sheets that follow a drag down and close past a third | the Dialog with `surface="phone"` |

### Motion follows where things come from

- **Menus, popovers and dropdowns grow out of what opened them.** The transform origin is the trigger's corner: a menu under a top-left button opens down and to the right from its top-left corner; a menu above a bottom-right button grows up and to the left. In: scale .96 → 1, fade, 4 px slide away from the trigger, 180 ms. Out: back into the same corner, 120 ms.
- **Sidebars and panels slide from their edge** and the content next to them reflows smoothly (220 ms), never jumps. Folding to a rail shrinks the width; labels fade before the width moves.
- **Phone sheets rise from the bottom** with the sheet curve and follow your finger when dragged; let go past a third and they close.
- **Dialogs** scale from the button that opened them when there is one, otherwise from the centre.
- **Tabs and segmented controls**: the selected background slides to the new tab; the content crossfades with a 6 px shift in the direction you moved.

### Icons show the state they control

- Chevrons on dropdowns, accordions and "More options" rotate 180° when open.
- The menu icon morphs to ✕ while its menu is open; Add (+) turns 45° into ✕ while its picker is open.
- Sidebar toggles swap between "panel open" and "panel closed" icons (Lucide panel-left-open / panel-left-close) with a quick crossfade; same for the right panel and the scene-list rail.
- Play ↔ Pause and Mute ↔ Sound morph in place; volume waves follow the level.
- Copy → a check for 1.5 s; Save → a check after saving; Refresh spins while loading; Upload shows a progress ring around its icon.
- Switches slide their knob; checkboxes draw their tick; stars, hearts and bookmarks fill with a small pop.
- Notification-style icons (feedback, challenges, chat) get a short nudge when something new arrives, once, not looping.

**Built in, so screens get it for free** ([ui/motion.css](../../apps/web/src/ui/motion.css), loaded globally; [presentation/icons.tsx](../../apps/web/src/presentation/icons.tsx)):
- An `Icon` whose `name` changes (`playing ? 'pause' : 'play'`, `copied ? 'check' : 'copy'`) pops in as the new icon; the first icon renders still. With reduced motion it only fades.
- A `chevron-down` that is a direct child of an element with `aria-expanded="true"`, or of an open `<details>`'s `<summary>`, turns 180°; a `plus` there turns 45° into ✕. Set `aria-expanded` and it turns: no extra CSS. Write any own turn rule with `rotate`, never `transform: rotate()`, or the two add up.
- Every icon turn is animated (`rotate` and `transform` on `.app-icon`).
- An error line (`<p role="alert">`) shakes once when it appears.
- Room sheets (`room-extras/bottom-sheet.tsx`) rise from the bottom with the sheet curve over a fading scrim.
- A refresh button that reloads shows `busy` while it loads.
- A copy button shows a `copy` icon that turns into a `check` for about 1.5 s, then back.
- A menu button shows `x` while its menu is open (phone dock Menu, admin menu on a phone).
- A changing number counts to its new value with `CountUp` ([ui/motion-hooks.tsx](../../apps/web/src/ui/motion-hooks.tsx)): admin number tiles, chip balances, arcade totals. It renders the value as-is first; only changes count.
- A list whose rows come, go or reorder gets `useListMotion(ref, version)` and `data-flip-key` on each row: the host player list, chat, the arcade lobby's players and totals.
- A row of toggle buttons gets `useSlidingChoice(ref, value)`: the selected background slides to the new choice. The row's CSS sets `--seg-fill`, `--seg-radius` and `--seg-shadow` and drops the selected button's own background under `[data-seg-slide]` (admin `AdminSeg`, arcade `.ah-seg`, `.al-seg`). `ui/segmented.tsx` already slides.
- Something new pops in once, never loops: the Menu dot (`.dock-dot`) and a warning count in the admin sidebar (`.ui-nudge`, re-keyed on its text so it pops again only when the count changes). A checkbox pops a little when ticked.

### Small things that make it feel alive

- Lists: new rows slide in (staggered 30 ms, at most 6), removed rows collapse; reordering (scores, playlists, scenes) animates rows to their new place instead of jumping.
- Numbers that change (scores, points, timers, counts) tick or count up; the place change ↑1 / ↓1 slides in.
- Hover lifts cards 1 px with a slightly stronger shadow; press scales .97; focus rings fade in.
- Loading shows a shimmer in the shape of what is coming, not a spinner, when the shape is known.
- Drag and drop: the dragged item lifts (shadow + 2° tilt), the drop place opens up.
- Success moments draw (check marks, confetti only on the stage), errors shake once (3 px).

## CSS starting point

Use shared tokens and room/editor patterns. The measurements below illustrate how to give the focal visual the remaining space. Scope a fullscreen shell to the active surface. Inside an existing host, editor, or bench layout, use the parent’s allocated height.

```css
.round-shell {
  --round-gap: .75rem;
  box-sizing: border-box;
  block-size: 100dvh;
  min-block-size: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: var(--round-gap);
  padding: calc(var(--round-gap) + env(safe-area-inset-top))
    calc(var(--round-gap) + env(safe-area-inset-right))
    calc(var(--round-gap) + env(safe-area-inset-bottom))
    calc(var(--round-gap) + env(safe-area-inset-left));
}

.round-play-area {
  min-inline-size: 0;
  min-block-size: 0;
  container-type: size;
  display: grid;
  place-items: center;
}

.round-board {
  inline-size: min(100cqi, calc(100cqb * var(--board-ratio, 1)));
  aspect-ratio: var(--board-ratio, 1);
}

.round-title {
  margin: 0;
  font-size: clamp(1.125rem, 1rem + 1cqi, 1.5rem);
  line-height: 1.2;
  text-wrap: balance;
}

.round-action {
  min-inline-size: 44px;
  min-block-size: 44px;
}

.round-value {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
```

Use `minmax(0, 1fr)` and `min-inline-size: 0` in nested grids so content can shrink. Use a scoped height/container query to switch to compact spacing and smaller illustrations. Allocate a permanent row for primary actions and the pager. Use `object-fit: contain` for media. Content and visible keyboard focus stay within the bounds of the surface. [MDN viewport units](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length) · [MDN container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries)

## Phone previews (required)

Every phone preview must provide a visible **Phone model** picker whenever a phone is shown. Use the shared phone models and picker in `apps/web/src/ui/phone-devices.tsx` so the choice follows the user across the editor, preview dialogs, Look & feel, and Test Bench.

Use the chosen model’s exact logical screen dimensions and aspect ratio at every viewport size. Use the native CSS screen size when space allows and scale the entire viewport uniformly when space is tight. Keep the frame and its safe areas. A narrow or short window still shows the selected phone in its correct proportions. The picker stays outside the scaled screen.

Reserve space for the complete phone frame before showing the preview. The frame must stay the same size and in the same position as authoring controls change or practice starts. Refit it when the available viewport or the chosen model changes.

## Reference viewport sizes

| Surface | CSS viewport sizes |
| --- | --- |
| Phone | 320 × 568, 360 × 640, and 390 × 844. Landscape reference of 667 × 375. |
| Host and editor | Compact desktop reference of 1024 × 600. Embedded panels use their allocated width and height. |
| Shared screen | 1280 × 720 and 1920 × 1080. Editor and Test Bench frames can allocate less space. |
