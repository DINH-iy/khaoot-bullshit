-- Step 5.1: each person's best result per minigame ("Your best ever" on the phone's result). A new table only:
-- nothing existing changes, and it starts empty (bests count from live rooms played after this upgrade).
CREATE TABLE "minigame_bests" (
    "personId" UUID NOT NULL,
    "game" VARCHAR(32) NOT NULL,
    "bestKey" INTEGER NOT NULL,
    "value" INTEGER NOT NULL,
    "achievedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "minigame_bests_pkey" PRIMARY KEY ("personId","game")
);

-- AddForeignKey
ALTER TABLE "minigame_bests" ADD CONSTRAINT "minigame_bests_personId_fkey" FOREIGN KEY ("personId") REFERENCES "people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
