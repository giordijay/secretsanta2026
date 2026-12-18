import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

// `npm run dev` avvia la SPA e il Worker (worker/index.ts) con il D1 locale di .wrangler/
export default defineConfig({
  plugins: [react(), cloudflare()],
});
