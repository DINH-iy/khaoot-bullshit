-- Games started on Studio between 8 and 9 December 2026 copied that day's Studio values into their own look: raised
-- (filled) tiles, the star-first answer shapes and lighter success/danger colours. Studio now has the boards' look:
-- flat tiles, the boards' marks (triangle, diamond, circle, square, star, pentagon) and the boards' green and red
-- (owner's decision 2, 11 Dec 2026). Data only, drafts only: published versions stay as they were (rooms play a fixed
-- version); the owner publishes the updated draft. A game is updated only while its colours are still Studio's, and
-- each value only while it still is the old default, so anything the author changed stays. The revision goes up, so an
-- editor left open cannot save the old look back over it.

UPDATE "game_drafts"
SET "definition" = jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            jsonb_set("definition", '{presentation,theme,tiles}',
              CASE WHEN "definition"#>>'{presentation,theme,tiles}' = 'filled' THEN '"flat"'::jsonb ELSE "definition"#>'{presentation,theme,tiles}' END),
            '{presentation,theme,markers}',
            CASE WHEN "definition"#>>'{presentation,theme,markers}' = 'shapes' THEN '"custom"'::jsonb ELSE "definition"#>'{presentation,theme,markers}' END),
          '{presentation,theme,customMarks}',
          CASE WHEN "definition"#>>'{presentation,theme,markers}' = 'shapes' THEN '["▲","◆","●","■","★","⬟"]'::jsonb
            ELSE COALESCE("definition"#>'{presentation,theme,customMarks}', 'null'::jsonb) END),
        '{presentation,theme,colors,success}',
        CASE WHEN "definition"#>>'{presentation,theme,colors,success}' = '#4ade80' THEN '"#059669"'::jsonb ELSE "definition"#>'{presentation,theme,colors,success}' END),
      '{presentation,theme,colors,danger}',
      CASE WHEN "definition"#>>'{presentation,theme,colors,danger}' = '#fb7185' THEN '"#e11d48"'::jsonb ELSE "definition"#>'{presentation,theme,colors,danger}' END),
    "revision" = "revision" + 1
WHERE "definition"#>>'{presentation,theme,colors,background}' = '#231d3d'
  AND "definition"#>>'{presentation,theme,colors,background2}' = '#0e0e13'
  AND "definition"#>>'{presentation,theme,colors,surface}' = '#1c1b25'
  AND "definition"#>>'{presentation,theme,colors,accent}' = '#a796ff'
  AND "definition"#>'{presentation,theme,colors,answers}' = '["#e11d48","#2563eb","#b45309","#047857","#7c3aed","#0e7490"]'::jsonb
  AND ("definition"#>>'{presentation,theme,tiles}' = 'filled' OR "definition"#>>'{presentation,theme,markers}' = 'shapes'
    OR "definition"#>>'{presentation,theme,colors,success}' = '#4ade80' OR "definition"#>>'{presentation,theme,colors,danger}' = '#fb7185');

-- A look that had no customMarks and kept its own markers got a JSON null above: take it out again.
UPDATE "game_drafts"
SET "definition" = "definition" #- '{presentation,theme,customMarks}'
WHERE "definition"#>'{presentation,theme,customMarks}' = 'null'::jsonb;
