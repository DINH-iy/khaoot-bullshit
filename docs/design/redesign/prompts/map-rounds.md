# Map rounds · build spec (pages 42 to 49, canvas part 2)

Canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511. Boards: `BOARDS.md`, sections 42 to 49. Every screen is also a picture at its real size in `boards/<page>/views/`.

## Read this first

**Where pages disagree, the newer one wins:** 48, then 46, 47, 45, 44, 43, 42. In particular:

- The editor on page 42 and the editor look on page 43 are replaced by page 46. Page 43 still says what the packs, photos and data must do.
- Page 42 says a team scores its closest pin. That is now the setting that exists already: a team's result is its average or its best player.
- Page 42 says a dropped pin must be locked in. A dropped pin counts, locked or not (48).
- Any text that still calls a battle "the next question" is old. A battle has its own questions about the country (44, 46).
- The purple map is only the Studio style. Colours follow the game's style (47).

- **In a hosted room the phone keeps its round bar and dock (Menu, React, Break).** The phone boards on pages 42 to 48 leave them out to show the map; page 49 shows how the map fits between them. The Lock in button and the cards always sit above the dock.

**The editor, host and arcade boards were redrawn from the running app at f7f04ab.** Everything without a green "New" label exists already: reuse those parts, do not rebuild them. The app may have changed since; where today's app differs from the board outside the new parts, keep the app.

The map on the boards is a drawn stand-in, and so is the street. Match layout, colours, type and states, not the coastline pixel by pixel.

## Order (BUILD_PLAN 5.8, 5.7, 5.9 to 5.15)

One step at a time, each playable on its own and approved by the owner before the next. 5.8 comes first because everything stands on it.

## Rules for building

**Map**

- MapLibre GL JS 5 or newer is a new runtime package. Review it as AGENTS.md asks, load it only on screens with a map, and check phones that are a few years old. If a phone has no WebGL, it gets the simple map.
- The simple map (our own shapes from `assets/geo`) ships with the app, shows at once, and is enough to play a whole round. OpenFreeMap's detail fades in over it. The room works without internet for everything except detail, street view and new photos.
- Turn off the country borders and disputed-border layers in the outside map; draw only ours. Show "© OpenStreetMap" whenever its detail shows. Allow only the needed hosts in the content security policy.
- Reduced motion: the reveal jumps from view to view instead of flying.

**Fair play**

- The server measures distance, checks inside or outside, and gives the points. Phones never get the answer, other teams' pins, or a battle's right answer before the reveal.
- Watch for leaks: a flag or shape picture must not have the country in its file name, address or alt text; the clue photo has its location removed; no place name in what the phones receive.
- A Mapillary picture ID can be looked up by someone determined. Accept that, but don't send its coordinates.

**Data**

- `country-rules.json` is the one list of what a country is called, what belongs to it and whether it can be an answer. Flags, shapes, neighbours, territory and battles all read it. Neighbours are worked out from our own shapes, with a test for a few known ones.
- Country and place names in the game's language: en, nl, de, ro. Natural Earth and GeoNames carry them; English is the fallback.
- Battle questions, packs and country data are made by scripts in `scripts/`, committed as files, and never fetched while playing. Each fact has its source and year. Print a report of what was left out and why.
- Credits page: Natural Earth, OpenStreetMap, GeoNames, World Bank, Wikidata, Wikimedia Commons per photo, Mapillary.

**Old games** open and play exactly as before. New fields are optional. Unknown minigame keys and steps in an old app version must fail politely, not break the editor.

**Also update** texts in four languages, docs/guides/using-the-app.md, the AI instructions in docs/guides/importing-games.md with the text import and its example, and the in-app guide.

**Tests that matter:** distance and points (also across the date line and near the poles), inside a country with islands, no pin and late joining, a pin sent after a lost connection, team average and best, a battle that stays level and one nobody answers, a team without land, who may see what, land against sea at least 1.6 : 1 in every dark built-in style, every old built-in game unchanged.

## Not decided or not checked

- Today's five (page 49) was the designer's idea. Ask the owner before building it.
- No Dutch government text was found on Northern Cyprus or Somaliland; they follow the map data.
- The free services' terms and limits were read in December 2026. Check them again when a step starts.
- How the map runs on the Raspberry Pi and on older phones has not been measured.

---

The design notes from the canvas follow, word for word. The note for page 42 is in [where-in-the-world.md](where-in-the-world.md).

## Page 43 · places

WHERE THE PLACES COME FROM (Places tab of the minigame)
Four ways, picked with one card each. Every way ends in the same list of rounds, and any round can still be opened and changed by hand.
• Pick them myself: search a place or drag the flag; the clue is your photo, a name or a line of text (page 42 editor).
• From a pack: World cities, Capitals, Famous landmarks, Islands, Netherlands, Mountains & volcanoes, Countries, Stadiums, and your own packs (save any game’s rounds as a pack). Area chips (Everywhere, Europe, Asia, Africa, Americas, Oceania, A country…), How hard (Easy: big cities and capitals · Medium: from 250,000 people · Hard: towns from 15,000 · Mixed), Rounds, The clue (Place name / Flag / Outline).
  · Draw now: the list shows the places; per round “Draw another” (dice) and “Keep” (lock); Draw all again keeps the kept ones.
  · Live in the room: every room gets new places and a place never comes twice in one room. The host’s Round tab shows the next place first, with Draw another and Start round.
• Surprise me: a place from a pack, with a real photo near it as the clue. Sources are switches: Mapillary street photos (free, CC BY-SA), Wikimedia Commons (landmarks, when no street photo is near), Google Street View (only when the owner adds a Google key in Admin). A place with no photo is swapped for another; the photo’s credit stays on the shared screen while it shows.
• Players’ photos: holiday photos. The place comes from the photo’s own location (GPS). A photo without one shows “No location in this photo · Drop a pin”, which opens a map with search. The answer is the spot or the city. “Say whose photo it is”: after the reveal / right away / never. Players can add photos from their phone before the game. The location data is stripped from the file on upload; only the answer pin is kept, and only the host sees it.
• Where, then how many: after the pin, a second question about the same place with a number answer from real data (the Guess the number slider, ×10 per step for big numbers). Choices: people living there, height above the sea, year founded (Wikidata) · bridges, windmills, cafés counted inside the city (OpenStreetMap) · live: temperature now (Open-Meteo), local time, free share bikes (the city’s bike share feed). Or your own question with your own numbers. Each round shows its second answer and source; “Check” marks places where sources disagree (city or metro). Points: Equal / Map more / Number more.
• Map tab: what players see. Full map · Coastlines only (no borders) · Fog of war (dark until you tap; each tap clears a spot; Small / Medium / Large; the fog can lift by itself; taps can cost points) · Blind (only a grid and north). Shared screen while guessing: the clue only or the same map. Place names on the map on/off. The reveal always shows the full map; with fog it lifts from the answer outward.

FUNCTIONAL CHANGES
1. Places tab with the four sources; a round stores its place, its clue and where it came from (hand, pack, photo source).
2. Packs: built from GeoNames (cities with population, CC BY, credit GeoNames) and Natural Earth; difficulty from population. Own packs saved per owner.
3. Draw live: the server draws when the round starts, avoids places already used in that room; the host can draw another before starting.
4. Surprise me: Mapillary API (image search within 50 m of a point; credit “Mapillary, CC BY-SA, by @user”), then Wikimedia Commons geosearch as a fallback; Google Street View only with the owner’s key, after a check of Google’s terms.
6. Second question: pack places carry Wikidata facts (population, elevation, inception) and OpenStreetMap counts, fetched when the pack is built and checked; live answers (weather, time, bike share) are fetched when the round starts and frozen for that round. Number scoring on a log scale: points halve each time the guess is 2× off.
7. Map visibility is a round setting the phone map reads (borders layer, fog mask, blind = grid only); the server never sends the answer before the reveal.
5. Photo upload: read EXIF GPS on the server, reverse-geocode to a place name with our own place data, strip all location and camera data from the stored file.

## Page 44 · map games, fog, Territory and battles

MAP GAMES (all on the globe from page 42: same map, look, phones, reveal and points)

DESIGNED ON THIS PAGE
1. Flag → country. The shared screen shows a flag; phones tap a country (it lights up with its name; tap another to change). Reveal: the right country gold, everyone’s picks as faces on their countries. Right 1,000 · a neighbour 700 · two countries away 500 · further less.
2. Shape → country. The same game with the country’s outline as the clue (white shape, no map around it).
3. Compass. “From Amsterdam, which way is Istanbul, and how far?” Only city A is on the map, with 500 / 1,000 / 2,000 km rings. Players drag an arrow from A; the phone says “2,132 km · east” live. The tip is the guess: points halve every 500 km from the real city. Reveal: everyone’s arrows fan out from A, the real one in gold. Hard mode: no map, only the rings and a compass.
4. Neighbours. “Tap every country that borders Germany” in 30 s. Right taps turn green, wrong ones red and cost 2 seconds; “I’m done” ends early. 100 per right country, fastest first on a tie. Reveal shows how many found each one (“Luxembourg 3/9”).
5. Hot & cold. A hidden city; each tap answers Cold / Warmer / Hot! with the km and a ring. Fewest taps to get within 300 km wins. The shared screen shows everyone’s last tap but never the warm words.
6. Paint it. “Paint the Sahara” with two brush sizes, a rubber and undo; one finger paints, two move the map. Score = the share of the real area you covered minus what you painted outside it. Reveal: the real area in gold, the host flips through the paintings.
7. Territory (a team mode around normal rounds; set in Game settings › Teams, page 46).
   · Start: the map (Europe, say) and 2–4 teams. Each team starts with one country; all others are grey and free.
   · Play every scene as normal. After the reveal, the best team of that scene gets one move: its captain (or a team vote) taps a country next to its land. Only those light up gold.
   · A free country is theirs at once.
   · A country of another team is a BATTLE. Both teams get the same questions about that country, straight away, in the Territory step.
     – A choice (“Which of these bridges is in Switzerland?”): right beats wrong. Both right or both wrong: the next question.
     – A number (“How many people live there?”): the closest wins. Equally close: the next question.
     – A place (“Where is the Chapel Bridge?”): the closest pin wins.
     – It goes on until one team is better. Order: choice, number, pin, and again; after two level choices always a number, so it ends.
     – One answer per team: everyone sees their team’s picks live, the captain locks in. Time up: the team’s most chosen answer counts. A team that gives nothing twice in a row loses the battle; if neither does, the owner keeps the country.
   · The other teams guess who wins: +50 for each right guess (page 48 has their phones for the picking part).
   · Owning a whole region (all the Nordics, Benelux) gives +300. On a tied round the team with the least land moves.
   · At the end, most countries wins, and every player gets 100 points per country of their team. Boards 1 to 12 show it in order.
   · The questions: a script makes them once from free data (page 46, board 13) and they ship with the app.
8. Map visibility (for every map game). Full map, Coastlines only, Fog of war or Blind, set per round in the Map tab (page 43). Fog of war: the map is dark; each tap clears a circle so you explore before pinning; on the reveal the fog burns away from the answer and the closest pins appear first.
9. Where & how many. Step 1 the pin, step 2 a number about that place from real data: “How many people live in Kyoto?” on a ×10 slider (10k · 100k · 1M · 10M). The reveal shows the map lines and a number line with everyone’s guesses next to the real 1.46M; the round’s points are map + number.

WHAT REAL DATA CAN BE ASKED (and what can’t)
• Wikidata (free, CC0): population, area, elevation, year founded, height of a building, length of a river, visitors per year. Good for most cities and landmarks; values are checked when a pack is built.
• OpenStreetMap (free, credit OpenStreetMap): counts of mapped things inside a city: bridges, windmills, cafés, bike parking, playgrounds, traffic lights. Say “on the map” in the question: it counts what volunteers mapped, not the real world exactly.
• Live feeds: weather now (Open-Meteo), local time, free share bikes and docks (city bike share feeds, the open GBFS standard; many cities publish one).
• Not possible from data: things like the colour of bikes (“how many red bikes”). Those work as the host’s own question with their own number.

MORE IDEAS (not drawn yet; same parts)
• Capital tap: “Where is the capital of Australia?” (Canberra, not Sydney).
• Further north? Two cities, pick the one further north / east / bigger. Quick fire, 10 in a row.
• Order by distance: drag 4 cities into order from closest to furthest from home.
• Same latitude: “Which city is as far north as Amsterdam?” (Calgary, Kyiv…). Tap it.
• Trace it: draw the Nile / the Danube / Route 66; scored by how close your line stays.
• Time zone: “Where is it 6 in the morning right now?” Tap anywhere in that band.
• Population guess: a city on the map, guess its people on a slider (Guess the number with a map).
• Two-player duel: both pin, closest takes the other’s points; best of 5 (head-to-head, page 24).
• Clues that get easier: a photo, then the language, then the flag, then the country; the sooner you lock in, the more it’s worth.
• Where’s the host? The host’s own trips (players’ photos, page 43) as a whole round.

FUNCTIONAL CHANGES
1. One map engine (page 42: MapLibre globe + OpenStreetMap tiles) with three answer types: a point, a country (tap = point in polygon on our country outlines), and a drawn shape (brush strokes saved as a polygon for Paint it and Trace it).
2. Scoring kinds next to “halve”: country distance (0 right, then neighbours by steps through the border graph), share of area (Paint it), count right (Neighbours), taps to target (Hot & cold).
3. Country data: names in every app language, flags (SVG, public domain) and outlines, from the Overture / Natural Earth set we already import.
4. Each game is a minigame on the game kit (page 22) with its own How to play card; Territory is a room mode that wraps other rounds.

## Page 45 · street view

STREET VIEW ROUND (a clue type for Where in the world, page 42–43)
• The clue is a street you can look around in, like GeoGuessr. The street on the boards is drawn as a stand-in; the real one is a photo panorama.
• Who looks around (setting): Everyone on their own phone, or Only the host (the shared screen shows it; the host drags on their phone or screen and taps ▲ to walk).
• On the phone: two tabs, Look around and Map. Look around fills the screen: drag to turn, pinch to zoom, the white arrow on the road walks forward, a compass strip says which way you face. Map is the normal guess map with the street small in a corner (tap it to go back).
• Settings: Moving: Look and walk / Look only / Not even turning (the photo stays still: hard). Time. The usual map settings (page 43 Map tab) still apply.
• The photo’s credit stays on screen: “Mapillary · CC BY-SA · @photographer”.
• The reveal is the normal one (page 42); the street stays as a small picture next to the answer.

WHERE THE STREETS COME FROM
1. Mapillary (free): 360° panoramas and photo sequences, viewer MapillaryJS (walk along the sequence). Pack places are only used where a panorama is within 50 m; others are swapped.
2. Google Street View (optional): only with the owner’s own key in Admin (Maps JavaScript API, a billing account, key limited to the app’s domain, a budget alert). “Everyone on their own phone” costs one panorama load per player per round; “Only the host” one per round. Check Google’s terms first (only the panorama ID may be stored).
3. KartaView and Panoramax as extra free sources later.

## Page 46 · the editor

HOW THE MAP GAMES FIT THE EDITOR
Redrawn from screenshots of the real app (repo at f7f04ab, 1440 × 900, dark). Everything without a green “New” label is there today and stays the same.

WHERE THINGS ARE
1. Add scene › Games › Minigame, and Change game…: one new group, Maps, with nine games.
2. A map game is a normal Minigame scene. The scene list, its steps, the top bar, the panel’s tabs and the bar under the canvas are the ones we have.
3. The bar under the canvas: Question › Reveal, with “Place 1 of 8” to choose which place the canvas shows.
4. Game tab, Rules: a Places card (like the Obstacle course card), Clue, Answer, Fog of war. Choose places opens its own window, like Customize course.
5. Configure minigame: Settings and Text & timing as now, plus Map.
   · Fog of war: “One tap clears” sets the radius, 100 to 2,000 km (standard 700). The same slider shows under the Fog of war switch in the Game tab once it is on; both boards are live. The radius is real distance on the map, so it stays the same when players zoom.
6. Media, Players & time, Music and Notes do not change, so they are not drawn.
7. Page 43 (places) shows what the packs, photos and data can do; its own editor screen is replaced by the Choose places window here.

STEPS BEFORE AND AFTER
· They play once: the steps before come before place 1, the steps after come after the last place.
· Title card and How it works: nothing new, only the map’s own words and picture.
· Who got it right: a map has no right or wrong, so it shows who was closest, with kilometres and points.
· Points this round: all places of the scene added up.
· Territory: a new step (pick a country, and the battle if there is one), only in the menu when Territory is on in Game settings › Teams.

FUNCTIONAL CHANGES
0. Map settings: fogRadiusKm, 100–2,000, standard 700, used by phones, the shared screen and Try alone.
1. minigame-groups.ts: a “Maps” group with nine keys; contracts: a settings schema for each, and a places list (1 to 20) on the stage.
2. The Reveal panel gets “The map’s reveal”: pins, lines, fly to the closest three, speed.
3. Points gets a third choice, By distance: points when spot on, the distance at which they halve, and how close is full points.
4. The “right” step: order and values for a scene without right answers (closest first; kilometres, points or both).
5. ConfigurationDialog gets a Map tab, only for map games.
6. Game settings › Teams: Territory. New after step “territory” with its own time and battles on or off; the room keeps who owns each country.

BATTLE QUESTIONS (board 13)
· A build script writes one file per language with questions for every country that can be an answer: Wikidata (free, no conditions), World Bank (name the source), Wikimedia Commons photos (name the maker), GeoNames (name the source), and our own map for neighbours.
· Each question: country, kind (number, choice, pin), text, answer, wrong choices, source, year. Wrong choices come from countries nearby, and are checked to be wrong.
· At least three number questions per country stay on.
· The host can switch a question off or add one; that is saved with the game.

## Page 47 · map colours

WHAT HAPPENS WHEN THE STYLE CHANGES
The purple globe was only our Studio style. The map has no colours of its own: it takes them from the game’s style, so it changes with it, on the shared screen and on the phones. A scene with its own look gets its own map too.

THE RULES
· Sea, land, borders, glow, labels, fog, buttons and fonts come from the style (the table on the board).
· Two things never change, because they mean something: the answer is gold, and players and teams keep their own colour.
· Light styles turn it around: a tinted sea, near-white land, dark borders and a darker gold.
· Land is made lighter until it stands out from the sea, so a new or saved style works without setting anything.
· Photos and street view keep their real colours.

FUNCTIONAL CHANGES
1. themeStyle() (presentation/look.tsx) adds --m-sea1, --m-sea2, --m-land, --m-line, --m-hit and --m-fog, worked out from the style’s colours the way defaultTimerColors() does it for the timer. All map screens read only these.
2. Look gets a section Map: Follow the style (standard), or Your own for sea, land, borders and glow; a glow and a stars switch. Saved in the theme as mapColors, like timerColors. Choosing another style puts it back to following.
3. MapLibre: the map’s style is built from these variables, and changes without loading the map again.
4. Tests: land against sea at least 1.6 : 1 for every dark built-in style.

## Page 48 · when things go differently, and borders

THE RULES
1. No pin
· A dropped pin counts when the time is up, locked in or not. In the last 5 seconds a phone without a pin says so.
· No pin: 0 points, no line on the map, at the bottom of the ranking.
· Joining halfway: with 10 seconds or more left you play this place, otherwise you wait for the next. Earlier places are 0.

2. Big groups
· Pins that would touch on the screen become one circle with a number; it splits when the map zooms in. The circle nearest the answer opens on the reveal.
· The ranking shows eight and “and N more”. Your phone shows your own place with the player above and below you.

3. Teams
· Everyone drops their own pin and sees their teammates’ pins move. Hold the map to point at a spot: teammates see a ring for 3 seconds.
· Which pin counts is the setting that is already there (Points: its average / its best player). Best: that pin is big on the reveal. Average: the points are averaged, not the pins.

4. Loading
· The simple map ships with the app and is there at once; the detailed one fades in over it. If it never comes, the round goes on.
· Street view that doesn’t load within 5 seconds becomes a photo of the same place, with Try again. Only that phone changes.
· No connection: the pin stays on the phone and is sent later. It counts if it was locked in on time and arrives before the reveal.

5. The host (screens copied from the app as it runs now)
· Round tab: this place, with its answer hidden from the players; Swap, Skip, and the places to come.
· Skip gives nobody points. Swap starts the place again with a new one.
· In a battle: see both answers, ask another question, or decide yourself. Undo works as everywhere.

6. Territory, the other teams
· While a team picks, the others guess where it goes: +50 each when right.
· No free neighbour: you have to attack. No land left: win one scene and pick any country, free or not (not free is a battle).
· Every country has its team’s letter, so colour is never the only sign.

BORDERS: AS THE DUTCH GOVERNMENT SEES THEM
· The map data is Natural Earth’s Dutch point of view (ne_10m_admin_0_countries_nld, free to use), with three corrections by us: Western Sahara and the Palestinian Territories as their own dashed areas, East Jerusalem with the latter, and the Golan with Syria. All map pages here already use it.
· “Never” places are drawn and named, but are no flag, shape, neighbour, territory or battle answer. A pin there scores by distance as normal.
· The detailed map (OpenFreeMap) must have its own country borders switched off, so ours are the only ones.
· Governments change their minds: keep this list in one file with the date it was checked (22 December 2026).

SOURCES
Kosovo: zoek.officielebekendmakingen.nl/kst-29478-8.pdf
Golan: …/ah-tk-20182019-2341.pdf
South Ossetia: …/ah-tk-20112012-959.pdf and …/ah-tk-20132014-212.pdf
Taiwan: …/ah-tk-20222023-261.pdf
Palestinian Territories: rijksoverheid.nl, Nederlands beleid over Israël en Palestijnse Gebieden
Western Sahara: rijksoverheid.nl, Gezamenlijke verklaring Marokko, 8 April 2026
Not found: a Dutch text on Northern Cyprus or Somaliland. These follow the map data.

FUNCTIONAL CHANGES
1. Pins are saved when dropped, not only when locked in.
2. Clustering on the shared screen and the phone reveal.
3. Live team pins and the pointing ring, only sent to the own team.
4. Host commands: swap place, skip place, photo for everyone, another battle question, decide a battle.
5. Territory guesses, and the way back for a team without land.
6. A country list with what it is called, who it belongs to and whether it can be an answer.

## Page 49 · the arcade

THE ARCADE AS IT IS NOW stays: the lobby, the leader, Choose a game, Game settings, Alone or In teams, How it works with Got it, the round bar with the Leader menu, the dock and the result page (copied from the running app). New is marked New or listed below.

WHAT IS DIFFERENT WITHOUT A HOST
1. Nobody may know the answers. The leader plays along, so places can’t be picked by hand and the coming places are never shown. The leader chooses a pack, an area and how hard; the server draws the places.
2. Everything is on the phone. First the photo fills the screen, then the map with the photo small in the bar (tap it to see it big again). The answer flies in on every phone at the same moment: pins, lines, the star, your distance and points.
3. Nothing waits for a person. Every step has a time and something that happens when it runs out:
   · guessing: a dropped pin counts, no pin is 0
   · the answer: 8 seconds, then the next place. The leader can tap Next.
   · picking a country: a free neighbour is drawn for you; with none left, nothing happens
   · a battle: the rules of page 44
4. When everyone has locked in, the answer comes at once.
5. If the leader’s phone is gone, the round goes on by itself; the lobby’s existing rule gives a new leader.

SETTINGS (Game settings, the sheet we have, with − and + and choice buttons)
Places · Where · How hard · The clue (photo, name, street view) · The map (full, coastlines, fog, blind) · One tap clears (only with fog) · How many places · Time per place. Standard: World cities, the world, medium, photo, full map, 5 places, 30 s. The row in the lobby shows what differs. Each other map game shows its own three or four from page 46, board 14.

THE RESULT
· The result page we have: place, points for the round, lobby total. Under each name the total of all places (“4,120 of 5,000”).
· New: your places, each with distance and points.
· In teams: the average or the best pin, as on page 48. Best results on the leaderboards count only when played alone with the standard settings, so they can be compared.

TERRITORY AS ONE GAME
· In a hosted game Territory runs around the other rounds. Here it is a game of its own: a number of turns (standard 10).
· One turn: everyone plays one short map question (flag, place, shape, direction). The best team picks a country. Someone else’s country is a battle. Then the next turn.
· Picking goes round: every turn another player of the team picks, and sees what the others would take.
· Alone with 2 to 6 players, everyone is their own colour.
· Most countries wins; level is decided by the last battle question about the whole map. The lobby gives points for the place, as for other games.
· Someone who joins later watches, as now, and plays in the next round.

COUNTRY DUEL (head-to-head)
Two players get the battle questions; the first to 3 wins. The others vote for the winner first, as in the other duels.

ON YOUR OWN
· Play alone: every map game except Territory.
· TODAY’S FIVE IS AN EXTRA IDEA, not something that was asked for. Five places a day, the same for everyone, standard settings, one go. New places at midnight, Amsterdam time. People with a personal key are in the day’s list; without one you see only your own score. Days in a row count when you play before midnight. Share my score sends five blocks and the total, never the places.

FUNCTIONAL CHANGES
1. ArcadeGameSchema gets the map games and Territory (minigames) and the country duel (head-to-head), with covers.
2. Settings that are a choice instead of a number in the arcade’s settings sheet.
3. A round with several places that moves on by itself; the leader’s Next and Another place (the place is replaced for everyone and its points are dropped).
4. The reveal on phones, started by the server so everyone sees it together.
5. A list per place on the result page.
6. Territory without a host: turns, time limits, picking in turn.
7. If you want it: Today’s five, with its places drawn by the server and stored per day.
8. On a laptop the map fills the window with the photo beside it.
