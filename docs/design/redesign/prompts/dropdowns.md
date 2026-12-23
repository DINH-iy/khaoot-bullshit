# Dropdowns · build spec (page 55, canvas part 2)

Canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511. Boards: `BOARDS.md`, section 55. Every screen is also a picture at its real size in `boards/55-dropdowns/views/`.

No list in the app is the browser's own any more. The app's `Dropdown` (`apps/web/src/ui/dropdown.tsx`) becomes the only one, with a few extras.

## Read this first

- **Extend the existing `Dropdown`, don't write a second one.** Its 38 users keep working. New things are optional: an icon, a line under the name, a sample, a number on the right, a search field, a row at the bottom that does something else, a grid for times and numbers.
- The sound picker that exists already (every sound moment, with ▶) keeps its behaviour. It gets the same look, nothing else.
- Values, saved games and settings don't change. Only how you choose.

## Order: one part at a time

1. **The part itself**: the new look, the extras, the sheet on phones, light and dark, the game's style on players' phones. Show it on the components page.
2. **Places**: Pack, Level and Area with the maps, flags, numbers and search.
3. **The other 27 lists** (19 files in all; the table on board 7 says which kind each one becomes). Afterwards `grep -rn "<select" apps/web/src` finds nothing. Add a check so a new one can't slip in.

## Rules for building

- **Keep the keyboard and screen reader behaviour** the dropdown has now (select-only combobox). With a search field it is a combobox with a list: the cursor stays in the field, arrows move the highlight, Enter chooses, Esc closes, and the number of results is announced.
- The list never leaves the window, also inside a dialog that scrolls or moves. While you type it keeps its height, so nothing jumps.
- On a phone it is a sheet from the bottom, in the editor and for the host too. The search field doesn't open the keyboard by itself.
- More than 12 choices: search by itself. Two to four short choices that fit: buttons next to each other (`Segmented`) instead.
- Long names end in … in the field, never on two lines. The full name is in the list and for screen readers.
- Longest texts of the four languages, *Bigger text*, reduced motion (it just appears).

**Places**

- **Numbers per country, pack and level**: `scripts/geo/build-packs.ts` writes a small file next to the packs, so the browser doesn't load a pack or ask the server for it. A test compares it with the packs. Rebuild it when the packs change.
- The app already has the text “This choice has only {count} places.” Use it for the yellow line, and show it as soon as the choice is made.
- **Flags**: `scripts/geo/build-flags.ts` also makes one small picture with all flags (about 60 kB) for the editor and the host. It never loads on a player's phone or the shared screen: in *Whose flag?* it would help them.
- North Korea, Oman and Saint Barthélemy have no flag file. Find out why and add them from the same source, or show a plain box.
- The six small maps are drawn from our own country shapes, in the app's colours.
- Search finds the names in all four languages, without accents: the start of the name first, then the start of a word, then anywhere from three letters on. Countries before territories.
- The pack *The Netherlands* fixes Area, with a lock. The earlier choice comes back with another pack.

## Small mistakes to fix along the way

Check first if they are still there.

- The arrow turns twice when a dropdown is open (`rotate` and `transform` in `dropdown.css`), so it doesn't look turned.
- “1 places” in the Places window and on the scene's card.
- On a phone the last of the four tabs in Places is cut off.

## Tests that matter

- Open near the bottom, the top and the right edge; inside a dialog; on a phone with the keyboard open.
- Only the keyboard: open, search, choose, close; the focus comes back to the field.
- “duits”, “aland”, “ned”, nonsense; a country with no places can't be chosen.
- Every replaced list saves the same value as before.

The map and the eight places behind the fields on the boards are a picture; in the app they change as they do now.

---

The design notes from the canvas follow, word for word.

DROPDOWNS
Never the browser's own list. The app already has its own dropdown (ui/dropdown.tsx, used in 38 files); 30 lists in 19 files still use the browser's. They all move to the one part, which gets a few extras.

THE SAME EVERYWHERE
• The field: 40 px high (44 on phones), the arrow turns when it's open, a bright edge while open.
• The list: rows of 38 px (56 with a line under the name), the choice has a soft colour and a tick on the right. With a number on the right the colour is enough.
• It opens under the field, or above it when there's more room, from the field's corner, and never outside the window.
• On a phone it is a sheet from the bottom with rows of 50 px. × or a tap outside closes it.
• More than 12 choices: a search field on top, by itself.
• Two to four short choices with room for them: buttons next to each other instead of a dropdown.

AREA (Places)
• The world and its parts as six small maps, one country under it.
• Every country has its flag and how many places this pack and level have. None: dimmed and can't be chosen. Fewer than you want: yellow.
• Search in all four languages, without accents. The best match is on top: the start of the name, then the start of a word; countries before territories.
• Too few places after choosing: a yellow line under the field.
• The pack The Netherlands has one country, so Area is fixed and has a lock. Your choice comes back with another pack.
• Pack and Level show the numbers for what you chose in the others.

KEYBOARD AND SCREEN READERS
Everything the dropdown does now stays: arrows, Home and End, typing to jump, Enter, Tab, Esc. With search, the cursor stays in the field while the arrows move through the list. The number is read with the name: “Norway, 3 places”.

LOOK
App colours in the editor and for the host, light and dark. On players' phones it follows the game's style.

FUNCTIONAL CHANGES
1. How many places there are per country, pack and level: a small table made by the pack script, so the window doesn't have to ask the server.
2. The country search in four languages.
3. The warning when there are too few places.
4. Area is fixed for the pack The Netherlands.
5. Flags as one small picture (60 kB for all of them), only loaded in the editor and by the host. Never on players' phones or the big screen: in Whose flag? it would help them. North Korea, Oman and Saint Barthélemy have no flag file yet; they get a plain box.

SMALL THINGS I FOUND
• The arrow of your own dropdown turns twice (rotate and transform in dropdown.css), so it doesn't look turned.
• “1 places” should be “1 place”, in the Places window and on the scene's card.
• On a phone the four tabs in Places don't fit; the last one is cut off.

HOW THE BOARDS WERE MADE
The Places window is a picture of the real app (version c0b9bf1) with the new fields on top. The numbers come from your real packs. The map and the eight places behind it don't change when you choose something else.
