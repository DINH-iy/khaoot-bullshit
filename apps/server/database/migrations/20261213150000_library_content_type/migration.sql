-- An Excel file's content type (application/vnd.openxmlformats-officedocument.spreadsheetml.sheet) is 65 characters:
-- the library's content type column grows from 64 to 100. Widening keeps every value as it is.
ALTER TABLE "game_media" ALTER COLUMN "contentType" SET DATA TYPE VARCHAR(100);
