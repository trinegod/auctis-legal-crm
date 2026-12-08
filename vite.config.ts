import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// This public frontend has no local service or live backend connection.
export default defineConfig({
  base: './',
  cacheDir: 'tmp/vite',
  plugins: [react()],
  define: { __AUCTIS_LOCAL_SNAPSHOT__: false },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['./tests/setup.ts'],
  },
});
