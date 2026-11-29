ALTER TABLE "game_media" ADD COLUMN "youtubeVideoId" VARCHAR(11);

-- Old full imports used the canonical URL as their initial credit. Trims inherited
-- that credit, so use the earliest file and its byte-identical copies only.
WITH originals AS (
  SELECT DISTINCT ON ("credit") "credit", "sha256"
  FROM "game_media"
  WHERE "kind" = 'AUDIO' AND "contentType" = 'audio/mpeg'
    AND "credit" ~ '^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$'
  ORDER BY "credit", "createdAt", "id"
)
UPDATE "game_media" AS media
SET "youtubeVideoId" = right(originals."credit", 11)
FROM originals
WHERE media."kind" = 'AUDIO' AND media."contentType" = 'audio/mpeg'
  AND media."credit" = originals."credit" AND media."sha256" = originals."sha256";

CREATE INDEX "game_media_youtubeVideoId_removedAt_idx" ON "game_media"("youtubeVideoId", "removedAt");
