import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      $lib: fileURLToPath(new URL('./src/lib', import.meta.url)),
      '$app/env/private': fileURLToPath(new URL('./test/env.ts', import.meta.url))
    }
  },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.js', 'test/**/*.test.ts'],
    environment: 'node'
  }
});
