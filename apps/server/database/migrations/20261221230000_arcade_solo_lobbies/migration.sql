-- Play alone: a lobby only its opener is in, left out of the open lobbies.
ALTER TABLE "arcade_lobbies" ADD COLUMN "solo" BOOLEAN NOT NULL DEFAULT false;
