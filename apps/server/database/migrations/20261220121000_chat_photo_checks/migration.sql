-- A photo kept from the room's chat belongs to no round, like a player's picture or a team's sound.
-- (Purpose is compared as text, as in the earlier versions of this check.)
ALTER TABLE "assets" DROP CONSTRAINT "assets_purpose_round";
ALTER TABLE "assets" ADD CONSTRAINT "assets_purpose_round" CHECK (("purpose"::text = 'ANSWER' AND "stageRunId" IS NOT NULL) OR ("purpose"::text IN ('AVATAR', 'SOUND', 'CHAT') AND "stageRunId" IS NULL));
