-- A counter per room that the database raises whenever anything the game reads of that room changes (the room, its
-- rounds, answers, players, sign-ins, teams, scores, decisions, pictures), whoever wrote it. The server keeps a room's
-- live state in memory (AGENTS.md, owner 1 Jan 2027) only while this counter is what it was read with, so no write can
-- be missed, a direct SQL one included. Command records, audit rows, notices and device logs do not change what a room
-- shows and are not counted. One statement raises it once per room, however many rows it wrote.

CREATE TABLE "room_versions" (
    "sessionId" UUID NOT NULL,
    "version" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "room_versions_pkey" PRIMARY KEY ("sessionId")
);

CREATE FUNCTION bump_room_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO room_versions ("sessionId", version)
  SELECT DISTINCT changed."sessionId", 1 FROM changed WHERE changed."sessionId" IS NOT NULL
  ON CONFLICT ("sessionId") DO UPDATE SET version = room_versions.version + 1;
  RETURN NULL;
END $$;

CREATE FUNCTION bump_room_version_by_id() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO room_versions ("sessionId", version)
  SELECT DISTINCT changed.id, 1 FROM changed
  ON CONFLICT ("sessionId") DO UPDATE SET version = room_versions.version + 1;
  RETURN NULL;
END $$;

-- A trigger with a transition table takes one event, so each table gets one per event.
CREATE TRIGGER room_version_insert AFTER INSERT ON game_sessions REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION bump_room_version_by_id();
CREATE TRIGGER room_version_update AFTER UPDATE ON game_sessions REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION bump_room_version_by_id();

DO $$
DECLARE watched TEXT;
BEGIN
  FOREACH watched IN ARRAY ARRAY['stage_runs', 'submissions', 'session_players', 'player_credentials', 'room_credentials', 'session_teams',
    'team_lineups', 'team_members', 'score_entries', 'route_decisions', 'stage_judgments', 'answer_verdicts', 'assets', 'arcade_rounds'] LOOP
    EXECUTE format('CREATE TRIGGER room_version_insert AFTER INSERT ON %I REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION bump_room_version()', watched);
    EXECUTE format('CREATE TRIGGER room_version_update AFTER UPDATE ON %I REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION bump_room_version()', watched);
    EXECUTE format('CREATE TRIGGER room_version_delete AFTER DELETE ON %I REFERENCING OLD TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION bump_room_version()', watched);
  END LOOP;
END $$;
