import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { sourceTags } from './tooling/source-tags.js';
import { patchNotes } from './tooling/patch-notes.js';
import { splitTexts } from './tooling/split-texts.js';
import { compressAssets } from './tooling/compress-assets.js';
// The proxy keeps the page's own Host header (Vite's string shorthand would rewrite it to the target), so the server's
// same-origin check accepts GETs that come without an Origin header.
const server = 'http://127.0.0.1:3001';
export default defineConfig({
  plugins: [splitTexts(), sourceTags(), react(), patchNotes(), compressAssets()],
  // The size report recompresses the bundles on every Pi release without changing the files served.
  // Built beside the live files, which the running server keeps serving; tooling/publish-dist.mjs swaps them in when done.
  build: { reportCompressedSize: false, outDir: 'dist-next', emptyOutDir: true },
  server: { port: 5173, strictPort: true, proxy: { '/api': { target: server, changeOrigin: false }, '/socket.io': { target: server, changeOrigin: false, ws: true } } },
});
