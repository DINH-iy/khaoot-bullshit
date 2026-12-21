-- Page 40 (host round tools): a judgment can change until the round's reveal. Judgments stay history (the
-- immutable_stage_judgments trigger still refuses every UPDATE and DELETE): a change is a new row naming the one it
-- replaces. Adding a nullable column rewrites no rows; every existing judgment is a first one.
ALTER TABLE "stage_judgments" ADD COLUMN "replacesId" UUID;

-- One first judgment per player and round, as before; the changes chain from it, each row replaced at most once.
DROP INDEX "stage_judgments_stageRunId_playerId_key";
CREATE INDEX "stage_judgments_stageRunId_playerId_idx" ON "stage_judgments"("stageRunId", "playerId");
CREATE UNIQUE INDEX stage_judgments_first_once ON stage_judgments ("stageRunId", "playerId") WHERE "replacesId" IS NULL;
CREATE UNIQUE INDEX "stage_judgments_replacesId_key" ON "stage_judgments"("replacesId");

ALTER TABLE "stage_judgments" ADD CONSTRAINT "stage_judgments_replacesId_fkey" FOREIGN KEY ("replacesId") REFERENCES "stage_judgments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
