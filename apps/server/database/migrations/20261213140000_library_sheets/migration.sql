-- Spreadsheets in the media library (owner's decision, 13 Dec 2026): the answers given before the game that a host
-- uploads for Who wrote this? (with the answers read from the file), and each Who wrote this? round's results.
-- Additive only: a new kind and a nullable column.
ALTER TYPE "GameMediaKind" ADD VALUE 'SHEET';

ALTER TABLE "game_media" ADD COLUMN "answers" JSONB;
