# Where in the world? · build spec (page 42, canvas part 2)

> Newer decisions are in [map-rounds.md](map-rounds.md). Where the two disagree, that file wins.

Boards: `boards/42-where-in-the-world/GG_board.jpg` (the globe: live versions on the canvas, press Play) and `GEO_board.jpg` (first flat version; the zoomed-in screens and the editor still hold). Sources: `canvas-src/GeoGlobe.dc.html`, `canvas-src/Geo.dc.html`. Canvas: https://claude.ai/artifact/FkkMXLUrgW4vRsf32Hv511 (page 42).

The text below is the design note from the canvas, word for word.

---

THE CORE MECHANIC (everything else builds on this)
- The clue is on the shared screen: a picture, a place name or a line of text. Phones get the map.
- Phone: drag to move, pinch or + / − to zoom, the globe button goes back to the whole area. Tap to drop the pin, drag it to fine-tune. The country under the pin shows bottom left (a setting). Lock in. Until time is up, Move my pin unlocks it.
- While guessing, the shared screen hides the pins and only shows who has locked in, so nobody copies.
- The reveal, in three beats: every pin drops on the world map one by one, then the flag lands on the answer, then the camera zooms to the closest three with lines, km and points. Rings at 300 and 1,000 km show the scale. The list on the right is sorted by distance.
- Distance: in a straight line over the globe (great circle), in km.
- Points: 1,000 for spot on, halving every N km. World 1,500 km, Europe 300, a country 50, a city 2. Far guesses still get a little, so there is always an order. The same distance gets the same points. No pin: 0 and “No pin” in the list.
- Globe, like Google Earth: zoomed out you see the whole Earth as a ball that you spin with a finger; pinch or scroll in and it flattens into a normal map, with no switch in between. The map library does this by itself (see HOW TO BUILD THE MAP), so the pin, the lines and the country label work the same at every zoom. The globe button flies back out.
- The reveal is a fly-over: the globe turns past everyone’s pins, the flag lands, lines fly in along the curve of the Earth (great circles), then the camera dives to the closest three and the list slides in.
- Globe or flat map: a switch at the top right of the phone (globe / map icons) flips between them at any time; the pin stays put. The host picks what the shared screen shows in the editor (Players see: Globe / Flat map). Both views use the same pins, paths, areas and points.
- Flight paths, not rulers: lines follow the curve of the Earth and lift a little off the surface; zoomed in or on the flat map they keep a soft bow. They grow from each pin to the answer; pins on the far side of the globe are shown when the globe turns past them.
- The answer can be a spot, a city, a region or a country. An area lights up gold on the reveal. A pin anywhere inside it is spot on (1,000); outside, the distance is measured to the nearest edge and the path goes to that edge. Points halve per area: a city every 10 km, a country every 500 km. The list says “inside” or “6 km outside”.
- Up close to a city the map gains detail, fading in as you zoom: water (rivers, canals, lakes), parks, the ring road, main roads, a faint street grid and district names; closer still, smaller places (a station, a park). Far out it stays the clean globe. This works for every city in the world, because the detail comes from map data (below); the hand-drawn Amsterdam on the boards is only a stand-in.
- Teams: everyone pins; the team scores its closest pin.

FUNCTIONAL CHANGES
1. A new minigame, “Where in the world?”, with a map answer (lat, lon) per player.
2. A new scoring kind next to within and scale: halve (distance in km, points). Closeness gets the unit km.
3. Areas: the answer stores its outline (GeoJSON) inside the game, so a round never needs the internet to score. The inside test and the distance to the edge run on the server.
4. Editor: drag the flag, or search a place. Each result says what it is (spot, city, region, country); picking a city, region or country saves its outline with the game.

HOW TO BUILD THE MAP (all free, no hand-drawn cities)
- Map library: MapLibre GL JS (open source, version 5 or newer). Its globe view is a ball when zoomed out and becomes a normal street map as you zoom in, which is exactly the effect on the boards. The Globe / Flat map switch is one setting (globe or mercator). Pins, flight paths, the gold area and the rings are layers on top of it. The d3 globe on the boards is only the prototype for the look.
- Map data (streets, water, parks, buildings, names for every city): vector tiles made from OpenStreetMap, recoloured to the game look (dark purple, gold highlights), as a MapLibre style.
  - Start: OpenFreeMap. Free, no API key, no sign-up, no view limits; no uptime promise.
  - Later, to own it: Protomaps. The whole world is one file (about 120 GB, or only the countries you need) on cheap storage such as Cloudflare R2 or S3, served with no tile server.
  - Paid with a free tier, if a company should stand behind it: Mapbox, MapTiler or Stadia Maps (API key).
- City, region and country outlines: Overture Maps “divisions” (free download, millions of countries, regions, cities and neighbourhoods with their outlines). Import once into our own database, so the editor search and the outlines come from our server.
- Place search in the editor: our own search over that database, or Photon (made for search-as-you-type on OpenStreetMap; its public server is for fair use only, so run our own if it gets busy).
- Nominatim (OpenStreetMap’s public search) only for an occasional lookup, never as the main search: at most 1 request per second, the app must identify itself, results must be cached, and search-as-you-type is not allowed. Usage policy: operations.osmfoundation.org/policies/nominatim
- Credit: maps built on OpenStreetMap must show a small “© OpenStreetMap” on the map (the ODbL licence). Put it in the bottom corner of the phone map and the shared screen.
- The design canvas can’t load outside map services, so the boards show the look with a stand-in map; the real map only appears in the app.

LATER, ON THE SAME PIN, MAP AND POINTS
Place names (“Where is Timbuktu?”) · a flag or a country’s outline · clues that get easier every 10 s · Europe, country and city maps · several pins in one round (“find 3 capitals”) · a closest-wins duel.
