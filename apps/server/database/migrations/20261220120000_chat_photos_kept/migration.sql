-- Photos sent to the room's chat are kept with the room's other files, for the gallery of the finished game.
-- Additive: existing files keep their purpose.
ALTER TYPE "AssetPurpose" ADD VALUE 'CHAT';
