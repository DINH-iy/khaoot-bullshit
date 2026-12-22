# Map data for the design boards

- `geo-data.json`: TopoJSON, `{ hi, lo }`, object `countries` with `properties.name`. Hi about 400 kB, lo about 100 kB. Every border here follows the Dutch government's view.
- `world-dark.svg`, `world-light.svg`, `world-coast-light.svg`: the same world as a flat Mercator picture, 2000 px wide (scale 318.30989, translate 1000, 938.6004).
- `country-rules.json`: which places are never an answer, and what belongs to what, with the date it was checked. The app's own copy is `packages/contracts/data/country-rules.json` (with names per language); `npm run geo:countries` (scripts/geo/build-countries.ts) builds the app's shapes (`packages/contracts/data/countries.topo.json`) and country list from it and checks every *part of* point.
- `map-colours.js`: how the map's colours follow a game style (page 47).
- `geo-lib.js`: d3-geo and topojson for the boards only. The app uses MapLibre.

## How geo-data.json was made

1. From github.com/nvkelso/natural-earth-vector, folder geojson (public domain): `ne_10m_admin_0_countries_nld` and `ne_10m_admin_0_disputed_areas`.
2. Western Sahara (both parts in the disputed areas) cut out of Morocco as its own area.
3. Golan Heights, Shebaa Farms and the UNDOF zone added to Syria; East Jerusalem taken from Israel and added to Palestine.
4. Akrotiri and Dhekelia merged into Cyprus, Guantanamo Bay into Cuba; loose reefs and Clipperton left out.
5. mapshaper: dissolve by name, clean, simplify to 9% (hi) and 1.6% (lo), `keep-shapes`, quantization 20000.
