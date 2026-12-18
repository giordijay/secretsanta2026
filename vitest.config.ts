import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Config separata: i test del frontend non hanno bisogno del runtime Cloudflare
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
