import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { nodePolyfills } from 'vite-plugin-node-polyfills'
import fs from 'fs'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the built site works under GitHub Pages project paths
  // (e.g. https://4208178.github.io/xiangqi-h5/) without 404s.
  base: './',
  plugins: [
    svelte(),
    nodePolyfills({
      include: ['path', 'crypto', 'fs', 'stream', 'buffer', 'process'],
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
    }),
    // Ensure WASM files are served with correct MIME type and not intercepted by SPA fallback
    {
      name: 'wasm-mime-type',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.endsWith('.wasm')) {
            res.setHeader('Content-Type', 'application/wasm');
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
          next();
        });
      },
    },
  ],
  optimizeDeps: {
    include: ['ffish'],
    exclude: ['ffish'], // Don't pre-bundle ffish, let it load WASM at runtime
  },
  worker: {
    format: 'es',
  },
  server: {
    // Don't fallback to index.html for WASM files
    fs: {
      strict: false,
    },
    // Allow localtunnel and other tunnel hosts
    allowedHosts: ['.loca.lt'],
  },
})