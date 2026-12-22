-- Where in the world?: places the editor searches, imported from Overture Maps divisions (npm run geo:import).
-- A new table only; nothing existing changes.
-- CreateTable
CREATE TABLE "geo_places" (
    "id" VARCHAR(64) NOT NULL,
    "kind" VARCHAR(8) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "searchKey" VARCHAR(200) NOT NULL,
    "country" VARCHAR(200) NOT NULL,
    "countryCode" VARCHAR(2) NOT NULL,
    "region" VARCHAR(200) NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "south" DOUBLE PRECISION NOT NULL,
    "north" DOUBLE PRECISION NOT NULL,
    "west" DOUBLE PRECISION NOT NULL,
    "east" DOUBLE PRECISION NOT NULL,
    "rank" BIGINT NOT NULL,
    "areaKm2" INTEGER,
    "outline" JSONB,

    CONSTRAINT "geo_places_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "geo_places_searchKey_idx" ON "geo_places"("searchKey" text_pattern_ops);

-- CreateIndex
CREATE INDEX "geo_places_kind_south_north_idx" ON "geo_places"("kind", "south", "north");

