import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { afterAll, expect, it } from 'vitest';
import pg from 'pg';

const connection = process.env['DATABASE_URL'];
if (!connection || !new URL(connection).pathname.endsWith('_test')) throw new Error('Upgrade test requires a dedicated test database.');
const admin = new pg.Pool({ connectionString: connection, max: 1, connectionTimeoutMillis: 2000 });
afterAll(async () => { await admin.end(); });

it('upgrades populated initial tables without losing existing game data', async () => {
  // Only this newly generated disposable test database is ever dropped.
  const name = `upgrade_${randomUUID().replaceAll('-', '')}_test`;
  await admin.query(`CREATE DATABASE "${name}"`);
  const target = new URL(connection); target.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: target.toString(), max: 1 });
  try {
    const directory = new URL('../../../database/migrations/', import.meta.url);
    const migrations = (await readdir(directory, { withFileTypes: true })).filter(item => item.isDirectory()).map(item => item.name).sort();
    expect(migrations).toContain('20261119222000_idle_room_closing');
    await pool.query(await readFile(new URL(`${migrations[0]}/migration.sql`, directory), 'utf8'));
    const { rows: creators } = await pool.query('INSERT INTO creators (issuer, subject) VALUES ($1, $2) RETURNING id', ['https://identity.example/', randomUUID()]);
    const { rows: games } = await pool.query('INSERT INTO games ("creatorId", title) VALUES ($1, $2) RETURNING id', [creators[0].id, 'Preserved game']);
    await pool.query('INSERT INTO game_drafts ("gameId", definition) VALUES ($1, $2)', [games[0].id, { schemaVersion: 1, nodes: [] }]);
    for (const migration of migrations.slice(1)) await pool.query(await readFile(new URL(`${migration}/migration.sql`, directory), 'utf8'));
    const { rows } = await pool.query('SELECT title, definition FROM games JOIN game_drafts ON games.id = game_drafts."gameId" WHERE games.id = $1', [games[0].id]);
    expect(rows).toEqual([{ title: 'Preserved game', definition: { schemaVersion: 1, nodes: [] } }]);
    await expect(pool.query('UPDATE game_drafts SET revision = -1 WHERE "gameId" = $1', [games[0].id])).rejects.toThrow();
    expect((await pool.query("SELECT to_regclass('stage_judgments') AS name")).rows).toEqual([{ name: 'stage_judgments' }]);
    // Existing rooms start with no pending idle closure.
    expect((await pool.query("SELECT is_nullable, column_default FROM information_schema.columns WHERE table_name = 'game_sessions' AND column_name = 'idleCloseAt'")).rows)
      .toEqual([{ is_nullable: 'YES', column_default: null }]);
    // Player looks are optional: earlier players keep the default look made from their ID.
    expect((await pool.query("SELECT is_nullable FROM information_schema.columns WHERE table_name = 'session_players' AND column_name = 'look'")).rows).toEqual([{ is_nullable: 'YES' }]);
    // Feedback is a table of its own: adding it leaves every game table as it was.
    expect((await pool.query("SELECT to_regclass('feedback_items') AS name")).rows).toEqual([{ name: 'feedback_items' }]);
    // Prefabs and phone challenges are tables of their own.
    expect((await pool.query("SELECT to_regclass('side_challenges') AS name")).rows).toEqual([{ name: 'side_challenges' }]);
    expect((await pool.query("SELECT to_regclass('scene_prefabs') AS name")).rows).toEqual([{ name: 'scene_prefabs' }]);
    // The owner's own versions of built-in games: at most one per built-in game.
    expect((await pool.query("SELECT to_regclass('\"games_creatorId_builtInKey_key\"') AS name")).rows).toEqual([{ name: '"games_creatorId_builtInKey_key"' }]);
    // The arcade is tables of its own, with one unfinished round per lobby at most.
    expect((await pool.query("SELECT to_regclass('arcade_rounds_one_open_per_lobby') AS name")).rows).toEqual([{ name: 'arcade_rounds_one_open_per_lobby' }]);
    // Challenge stakes may be bets and payouts without a side-game round; slot and blackjack ones still need their round.
    const rule = (await pool.query("SELECT pg_get_constraintdef(oid) AS rule FROM pg_constraint WHERE conname = 'chips_valid_amount'")).rows[0].rule as string;
    expect(rule).toContain('tictactoe'); expect(rule).toContain('"roundId" IS NOT NULL');
    // Keys and editor rights only add columns: nobody becomes an editor by upgrading.
    expect((await pool.query("SELECT column_name, is_nullable, column_default FROM information_schema.columns WHERE table_name = 'people' AND column_name IN ('canEdit', 'keySealed') ORDER BY column_name")).rows).toEqual([{ column_name: 'canEdit', is_nullable: 'NO', column_default: 'false' }, { column_name: 'keySealed', is_nullable: 'YES', column_default: null }]);
  } finally {
    await pool.end();
    await admin.query(`DROP DATABASE "${name}"`);
  }
});

it('moves Studio games of 8–9 December to the boards’ look in their drafts, keeps what authors changed, and the games still open', async () => {
  const { THEME_PRESETS } = await import('@party/contracts');
  const { builtInGames } = await import('../../../src/game/templates.js');
  const { parseDefinition } = await import('../../../src/game/definition.js');
  const name = `upgrade_${randomUUID().replaceAll('-', '')}_test`;
  await admin.query(`CREATE DATABASE "${name}"`);
  const target = new URL(connection); target.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: target.toString(), max: 1 });
  try {
    const directory = new URL('../../../database/migrations/', import.meta.url);
    const migrations = (await readdir(directory, { withFileTypes: true })).filter(item => item.isDirectory()).map(item => item.name).sort();
    const studio = '20261211120000_studio_boards_look'; expect(migrations).toContain(studio);
    for (const migration of migrations.filter(item => item < studio)) await pool.query(await readFile(new URL(`${migration}/migration.sql`, directory), 'utf8'));
    // Studio as a new game copied it on 8 December: filled tiles, the star-first shapes, the lighter green and red.
    const { customMarks: _marks, ...today } = THEME_PRESETS['studio']!.theme;
    const old = { ...today, tiles: 'filled', markers: 'shapes', colors: { ...today.colors, success: '#4ade80', danger: '#fb7185' } };
    const quiz = builtInGames.find(game => game.key === 'timed-quiz')!.definition;
    const drafts = {
      untouched: { ...quiz, presentation: { ...quiz.presentation, theme: old } },
      ownTiles: { ...quiz, presentation: { ...quiz.presentation, theme: { ...old, tiles: 'outline', colors: { ...old.colors, danger: '#ff0000' } } } },
      otherColours: { ...quiz, presentation: { ...quiz.presentation, theme: { ...old, colors: { ...old.colors, accent: '#ffcf4a' } } } },
      preset: { ...quiz, presentation: { ...quiz.presentation, theme: { preset: 'studio' } } },
    };
    const { rows: creators } = await pool.query('INSERT INTO creators (issuer, subject) VALUES ($1, $2) RETURNING id', ['https://identity.example/', randomUUID()]);
    const ids: Record<string, string> = {};
    for (const [key, definition] of Object.entries(drafts)) {
      expect(() => parseDefinition(definition)).not.toThrow();
      const { rows } = await pool.query('INSERT INTO games ("creatorId", title) VALUES ($1, $2) RETURNING id', [creators[0].id, key]);
      ids[key] = rows[0].id; await pool.query('INSERT INTO game_drafts ("gameId", definition, revision) VALUES ($1, $2, 3)', [ids[key], definition]);
    }
    for (const migration of migrations.filter(item => item >= studio)) await pool.query(await readFile(new URL(`${migration}/migration.sql`, directory), 'utf8'));
    const read = async (key: string) => (await pool.query('SELECT definition, revision FROM game_drafts WHERE "gameId" = $1', [ids[key]])).rows[0] as { definition: typeof quiz; revision: number };

    const untouched = await read('untouched');
    expect(untouched.definition.presentation?.theme).toEqual(THEME_PRESETS['studio']!.theme);
    expect(untouched.revision).toBe(4);
    // What the author changed stays; the rest moves.
    const own = (await read('ownTiles')).definition.presentation?.theme as typeof old;
    expect(own).toMatchObject({ tiles: 'outline', markers: 'custom', customMarks: THEME_PRESETS['studio']!.theme.customMarks, colors: { success: today.colors.success, danger: '#ff0000' } });
    // Other colours: not Studio's any more, left alone; a game on the Studio style follows the style by itself.
    expect(await read('otherColours')).toMatchObject({ definition: drafts.otherColours, revision: 3 });
    expect(await read('preset')).toMatchObject({ definition: drafts.preset, revision: 3 });
    // Every game still opens after the upgrade.
    for (const key of Object.keys(drafts)) { const { definition } = await read(key); expect(() => parseDefinition(definition)).not.toThrow(); }
  } finally {
    await pool.end();
    await admin.query(`DROP DATABASE "${name}"`);
  }
});

it('gives each scene that started a round in a draft a Round scene in front of it, and the games still open', async () => {
  const { parseDefinition } = await import('../../../src/game/definition.js');
  const name = `upgrade_${randomUUID().replaceAll('-', '')}_test`;
  await admin.query(`CREATE DATABASE "${name}"`);
  const target = new URL(connection); target.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: target.toString(), max: 1 });
  try {
    const directory = new URL('../../../database/migrations/', import.meta.url);
    const migrations = (await readdir(directory, { withFileTypes: true })).filter(item => item.isDirectory()).map(item => item.name).sort();
    const rounds = '20261213120000_round_scenes'; expect(migrations).toContain(rounds);
    for (const migration of migrations.filter(item => item < rounds)) await pool.query(await readFile(new URL(`${migration}/migration.sql`, directory), 'utf8'));
    const quiz = (key: string, extra: object = {}) => ({ key: 'main', kind: 'collect', prompt: `Question ${key}?`, durationMs: 20000,
      input: { kind: 'choice', layout: 'tiles', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '10000' }, ...extra });
    const old = { formatVersion: 2, title: 'Rounds', startNodeKey: 'one', nodes: [
      { key: 'one', stages: [quiz('one', { newRound: { name: 'Music' } })] },
      { key: 'two', stages: [quiz('two')] },
      { key: 'one-round', stages: [quiz('taken')] },
      { key: 'hello', stages: [{ key: 'main', kind: 'info', title: 'Hi', prompt: 'Round two', durationMs: null, newRound: {} }] },
      { key: 'three', stages: [quiz('three', { newRound: {} })] }],
      edges: [{ key: 'a', from: 'one', to: 'two' }, { key: 'b', from: 'two', to: 'one-round' }, { key: 'c', from: 'one-round', to: 'hello' }, { key: 'd', from: 'hello', to: 'three' }] };
    const plain = { ...old, nodes: old.nodes.slice(1, 3), startNodeKey: 'two', edges: [{ key: 'b', from: 'two', to: 'one-round' }] };
    expect(() => parseDefinition(old)).not.toThrow(); expect(() => parseDefinition(plain)).not.toThrow();
    const { rows: creators } = await pool.query('INSERT INTO creators (issuer, subject) VALUES ($1, $2) RETURNING id', ['https://identity.example/', randomUUID()]);
    const ids: Record<string, string> = {};
    for (const [key, definition] of Object.entries({ old, plain })) {
      const { rows } = await pool.query('INSERT INTO games ("creatorId", title) VALUES ($1, $2) RETURNING id', [creators[0].id, key]);
      ids[key] = rows[0].id; await pool.query('INSERT INTO game_drafts ("gameId", definition, revision) VALUES ($1, $2, 3)', [ids[key], definition]);
    }
    for (const migration of migrations.filter(item => item >= rounds)) await pool.query(await readFile(new URL(`${migration}/migration.sql`, directory), 'utf8'));
    const read = async (key: string) => (await pool.query('SELECT definition, revision FROM game_drafts WHERE "gameId" = $1', [ids[key]])).rows[0] as { definition: typeof old; revision: number };

    const moved = await read('old');
    expect(moved.revision).toBe(4);
    const round = (name?: string) => [{ key: 'main', kind: 'info', title: 'Round', prompt: 'Get ready!', durationMs: 5000, newRound: { ...(name ? { name } : {}), auto: true } }];
    expect(moved.definition.nodes.map(node => [node.key, node.stages])).toEqual([
      ['one-round-2', round('Music')], ['one', [quiz('one')]], ['two', [quiz('two')]], ['one-round', [quiz('taken')]],
      // An info scene that started a round is the Round scene itself, in its own design.
      ['hello', [{ key: 'main', kind: 'info', title: 'Hi', prompt: 'Round two', durationMs: null, newRound: { style: 'own' } }]],
      ['three-round', round()], ['three', [quiz('three')]]]);
    // The start and every way in go through the Round scene.
    expect(moved.definition.startNodeKey).toBe('one-round-2');
    expect(moved.definition.edges).toEqual([{ key: 'a', from: 'one', to: 'two' }, { key: 'b', from: 'two', to: 'one-round' }, { key: 'c', from: 'one-round', to: 'hello' },
      { key: 'd', from: 'hello', to: 'three-round' },
      { key: 'one-round-2-next', from: 'one-round-2', to: 'one' }, { key: 'three-round-next', from: 'three-round', to: 'three' }]);
    expect(() => parseDefinition(moved.definition)).not.toThrow();
    // A game without rounds is left alone.
    expect(await read('plain')).toEqual({ definition: plain, revision: 3 });
  } finally {
    await pool.end();
    await admin.query(`DROP DATABASE "${name}"`);
  }
});
