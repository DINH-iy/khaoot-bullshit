-- A player's photo for a map scene, added in the lobby, belongs to no round, like a kept chat photo.
-- (Purpose is compared as text, as in the earlier versions of this check.)
ALTER TABLE "assets" DROP CONSTRAINT "assets_purpose_round";
ALTER TABLE "assets" ADD CONSTRAINT "assets_purpose_round" CHECK (("purpose"::text = 'ANSWER' AND "stageRunId" IS NOT NULL) OR ("purpose"::text IN ('AVATAR', 'SOUND', 'CHAT', 'PHOTO') AND "stageRunId" IS NULL));
