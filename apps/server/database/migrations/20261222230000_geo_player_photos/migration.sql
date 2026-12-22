-- Where in the world?: photos players add in the lobby are kept as room files with their own purpose.
-- Adds one enum value only; nothing existing changes.
ALTER TYPE "AssetPurpose" ADD VALUE 'PHOTO';
