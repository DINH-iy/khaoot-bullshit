// The board-check copy: npm run design:check -- <command> [args]
//   start                 a throwaway app on 5175 (server 3003) with its own database; runs until stopped
//   stop                  stops it (frees 5175 and 3003, drops its database)
//   setup [built-in key]  signs in as owner and makes the main check game (a copy of Friday Night Chaos by default)
//   types | ed | empty    more check games: one scene of every type · Speed run, Brick Rally, 8-ball · an empty game
//   media | studio        fills the media library · puts the main game in the Studio look
//   people | content      what the admin People / Content boards show (people, roles, phones · feedback reports)
//   prep-bench [Board]    rehearsal rooms for the test bench boards (writes m8x.json in .local/design-check)
//   presets | pair | crop | strip   before | after sheets and crops (see each file's first line)
// Then compare: npm run design:compare -- <manifest.json> [Board…]
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { work } from './paths.mjs';

const scripts = { start: 'start.mjs', setup: 'setup.mjs', types: 'build-types.mjs', ed: 'build-ed.mjs', empty: 'make-empty.mjs', media: 'media-fill.mjs', studio: 'studio.mjs', people: 'people-fill.mjs', content: 'content-fill.mjs',
  'prep-bench': 'prep-bench.mjs', presets: 'presets-sheet.mjs', pair: 'pair.mjs', crop: 'crop.mjs', strip: 'strip.mjs' };
const [command, ...rest] = process.argv.slice(2);
if (command === 'stop') {
  const file = join(work, 'check.pid');
  if (!existsSync(file)) { console.log('No check copy is running.'); process.exit(0); }
  try { process.kill(Number(readFileSync(file, 'utf8')), 'SIGTERM'); console.log('Stopping the check copy (5175, 3003).'); } catch { console.log('The check copy had already stopped.'); }
} else if (scripts[command]) {
  process.exitCode = spawnSync(process.execPath, [join(import.meta.dirname, scripts[command]), ...rest], { stdio: 'inherit' }).status ?? 1;
} else {
  console.error(readFileSync(import.meta.filename, 'utf8').split('\n').filter(line => line.startsWith('//')).map(line => line.slice(3)).join('\n'));
  process.exitCode = 1;
}
