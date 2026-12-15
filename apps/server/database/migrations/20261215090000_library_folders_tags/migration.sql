-- Library folders (also sound sets) and tags. Additive: existing files keep no folder and no tags.
ALTER TABLE "game_media" ADD COLUMN "folder" VARCHAR(60);
ALTER TABLE "game_media" ADD COLUMN "tags" VARCHAR(30)[] NOT NULL DEFAULT ARRAY[]::VARCHAR(30)[];
