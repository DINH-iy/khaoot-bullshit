# Places for Where in the world?

The editor's place search and the country under a phone's pin read the `geo_places` table on your own server. The
public Nominatim server is never used: its [usage policy](https://operations.osmfoundation.org/policies/nominatim/)
allows at most one request a second and forbids search-as-you-type. Without an import, authors drag the flag on the
map instead, and phones show *The sea* under every pin.

## Importing

1. Export Overture Maps divisions as GeoJSON, one feature per line. With [DuckDB](https://duckdb.org) and its
   spatial extension (replace `<release>` with a current Overture release, for example `2026-12-17.0`):

   ```sql
   INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs; SET s3_region = 'us-west-2';
   COPY (
     SELECT a.division_id, a.names, a.subtype, a.country, a.region, d.population, a.geometry
     FROM read_parquet('s3://overturemaps-us-west-2/release/<release>/theme=divisions/type=division_area/*', hive_partitioning = 1) a
     LEFT JOIN read_parquet('s3://overturemaps-us-west-2/release/<release>/theme=divisions/type=division/*', hive_partitioning = 1) d ON d.id = a.division_id
     WHERE a.subtype IN ('country', 'dependency', 'region', 'county', 'localadmin', 'locality', 'macrohood', 'neighborhood') AND a.class = 'land'
   ) TO 'divisions.geojsonseq' (FORMAT GDAL, DRIVER 'GeoJSONSeq');
   ```

   Leave out `neighborhood` (or more) for a smaller table on a Raspberry Pi. The import is tested with small files in
   this shape; a full Overture export has not been run through it yet (time and table size on a Pi are unmeasured).
2. Load it: `npm run geo:import -- divisions.geojsonseq` (uses `DATABASE_URL` from `.env`). Do it away from a live
   game: it reads the file twice and writes in batches of 50.

Each outline is simplified to at most 4,000 points, as a game saves it. Countries and dependencies are tagged
*Country*, regions and counties *Region*, localities *City*, neighbourhoods *Spot*. Results are ordered by population
(the area when there is none), an exact name first. Running the import again with a newer export replaces each place
by its id; places missing from the new export stay until removed by hand.

Overture Maps data is under [ODbL](https://opendatacommons.org/licenses/odbl/) and CDLA-Permissive-2.0 (per source);
the editor's maps show “© OpenStreetMap” up close. The maps in a game show no credit (the owner's choice, 25 Dec 2026).
