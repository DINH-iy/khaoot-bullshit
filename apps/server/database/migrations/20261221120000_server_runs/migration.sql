-- Admin → Health's uptime (owner, 21 Dec 2026): one row per server start, its last minute seen kept up to date.
-- CreateTable
CREATE TABLE "server_runs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "startedAt" TIMESTAMPTZ(3) NOT NULL,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "server_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "server_runs_lastSeenAt_idx" ON "server_runs"("lastSeenAt");
