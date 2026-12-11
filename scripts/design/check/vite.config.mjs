// A second copy of the web app for board checks: port 5175, talking to the check server on 3003.
// The proxy keeps the page's own Host, so the server's same-origin check passes for GETs without an Origin header.
import { join } from 'node:path';
import { mergeConfig } from 'vite';
import app from '../../../apps/web/vite.config.ts';
import { root, work } from './paths.mjs';

const to = { target: 'http://127.0.0.1:3003', changeOrigin: false };
export default mergeConfig({ ...app, server: { ...app.server, proxy: {} } }, { root: join(root, 'apps/web'), cacheDir: join(work, 'vite-cache'),
  server: { host: '127.0.0.1', port: 5175, strictPort: true, proxy: { '/api': to, '/socket.io': { ...to, ws: true } } } });
