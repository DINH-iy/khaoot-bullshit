// The small moments of a scene (canvas page 65) with made-up players, to put next to their boards without playing a round:
//   npx vite --config scripts/design/moments-bench/vite.config.mjs
//   http://127.0.0.1:5181/?view=lead&look=party   (view: a board's name without "moment-"; n: players; teams=2; lang=nl; scale=1.3)
import { join } from 'node:path';
import { mergeConfig } from 'vite';
import app from '../../../apps/web/vite.config.ts';
import { root, work } from '../check/paths.mjs';

export default mergeConfig({ ...app, server: { ...app.server, proxy: {} } }, { root: import.meta.dirname, publicDir: join(root, 'apps/web/public'), cacheDir: join(work, 'vite-cache-moments'),
  server: { host: '127.0.0.1', port: 5181, strictPort: true, fs: { allow: [root] } } });
