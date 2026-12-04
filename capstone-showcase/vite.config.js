import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const resolvedRoot = fs.realpathSync(fileURLToPath(new URL('.', import.meta.url)));

export default defineConfig({
  root: resolvedRoot,
  server: {
    host: '127.0.0.1',
    port: 5175,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: {
        showcase: fileURLToPath(new URL('index.html', import.meta.url)),
        poster: fileURLToPath(new URL('poster.html', import.meta.url)),
      },
    },
  },
});
