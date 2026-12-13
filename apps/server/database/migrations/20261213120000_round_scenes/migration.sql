-- A round is its own scene type now (owner's decision, 13 Dec 2026): a Round scene (an info scene with `newRound`)
-- starts the round and is its intro. Drafts made before carry `newRound` on the first scene of a round. Here each such
-- scene (other than an info scene) gets a Round scene in front of it, with the round's name, that moves on by itself
-- after 5 seconds like the old round card; every connection into the scene, and the start, goes to the Round scene
-- first. An info scene that started a round becomes the Round scene itself, in its own design (`style: own`).
-- Data only, drafts only: published versions stay as they were (rooms play a fixed version and still show the old
-- round card); the owner publishes the updated draft. A draft that would pass 100 scenes is left as it is. The
-- revision goes up, so an editor left open cannot save the old game back over it.

DO $$
DECLARE
  draft RECORD;
  game jsonb;
  node jsonb;
  stage jsonb;
  nodes jsonb;
  edges jsonb;
  start text;
  round jsonb;
  round_key text;
  base text;
  suffix int;
  keys text[];
  edge_keys text[];
  edge_key text;
  stages jsonb;
  marked int;
BEGIN
  FOR draft IN SELECT "gameId", "definition" FROM "game_drafts"
    WHERE jsonb_path_exists("definition", '$.nodes[*].stages[*] ? (exists(@.newRound))')
  LOOP
    game := draft."definition";
    SELECT count(*) INTO marked FROM jsonb_array_elements(game->'nodes') n
      WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(n->'stages') s WHERE s ? 'newRound' AND s->>'kind' <> 'info');
    CONTINUE WHEN jsonb_array_length(game->'nodes') + marked > 100
      OR jsonb_array_length(COALESCE(game->'edges', '[]'::jsonb)) + marked > 300;
    SELECT array_agg(n->>'key') INTO keys FROM jsonb_array_elements(game->'nodes') n;
    SELECT COALESCE(array_agg(e->>'key'), '{}') INTO edge_keys FROM jsonb_array_elements(game->'edges') e;
    nodes := '[]'::jsonb;
    edges := COALESCE(game->'edges', '[]'::jsonb);
    start := game->>'startNodeKey';
    FOR node IN SELECT value FROM jsonb_array_elements(game->'nodes') LOOP
      round := NULL;
      stages := '[]'::jsonb;
      FOR stage IN SELECT value FROM jsonb_array_elements(node->'stages') LOOP
        IF stage ? 'newRound' AND stage->>'kind' <> 'info' THEN
          round := COALESCE(round, stage->'newRound');
          stage := stage - 'newRound';
        ELSIF stage ? 'newRound' AND jsonb_typeof(stage->'newRound') = 'object' AND NOT (stage->'newRound' ? 'style') THEN
          stage := jsonb_set(stage, '{newRound,style}', '"own"');
        END IF;
        stages := stages || jsonb_build_array(stage);
      END LOOP;
      node := jsonb_set(node, '{stages}', stages);
      IF round IS NOT NULL THEN
        base := left(node->>'key', 52) || '-round';
        round_key := base; suffix := 1;
        WHILE round_key = ANY(keys) LOOP suffix := suffix + 1; round_key := base || '-' || suffix; END LOOP;
        keys := keys || round_key;
        -- Every way into the scene goes through its Round scene.
        SELECT COALESCE(jsonb_agg(CASE WHEN e->>'to' = node->>'key' THEN jsonb_set(e, '{to}', to_jsonb(round_key)) ELSE e END), '[]'::jsonb)
          INTO edges FROM jsonb_array_elements(edges) e;
        edge_key := left(round_key, 58) || '-next'; suffix := 1;
        WHILE edge_key = ANY(edge_keys) LOOP suffix := suffix + 1; edge_key := left(round_key, 58) || '-next-' || suffix; END LOOP;
        edge_keys := edge_keys || edge_key;
        edges := edges || jsonb_build_array(jsonb_build_object('key', edge_key, 'from', round_key, 'to', node->>'key'));
        IF start = node->>'key' THEN start := round_key; END IF;
        nodes := nodes || jsonb_build_array(jsonb_build_object('key', round_key, 'stages', jsonb_build_array(
          jsonb_build_object('key', 'main', 'kind', 'info', 'title', 'Round', 'prompt', 'Get ready!', 'durationMs', 5000,
            'newRound', (CASE WHEN jsonb_typeof(round->'name') = 'string' THEN jsonb_build_object('name', round->'name') ELSE '{}'::jsonb END) || '{"auto": true}'::jsonb))));
      END IF;
      nodes := nodes || jsonb_build_array(node);
    END LOOP;
    game := jsonb_set(jsonb_set(jsonb_set(game, '{nodes}', nodes), '{edges}', edges), '{startNodeKey}', to_jsonb(start));
    UPDATE "game_drafts" SET "definition" = game, "revision" = "revision" + 1 WHERE "gameId" = draft."gameId";
  END LOOP;
END $$;
