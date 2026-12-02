import { mergeConfig } from 'vite';
import base from '../../apps/web/vite.config.ts';
// A second copy of the web app for board checks: port 5174, talking to the check server on 3002.
export default mergeConfig({ ...base, server: { ...base.server, proxy: {} } }, { root: '/Users/dinnyvanhuizen/Projects/khaoot-bullshit/apps/web', server: { port: 5174, strictPort: true, proxy: { '/api': 'http://127.0.0.1:3002', '/socket.io': { target: 'http://127.0.0.1:3002', ws: true } } } });
