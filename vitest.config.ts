import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: ['src/**/*.test.ts', 'node_modules/**', 'dist/**'],
      // Ratchet pinned at the suite's level: dropping coverage fails CI
      // instead of silently eroding the 100% claim.
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
    globals: true,
    deps: {
      inline: ['@angular/common', '@angular/core', '@angular/forms', '@angular/compiler', '@angular/platform-browser-dynamic']
    },
    optimizeDeps: {
      include: ['@angular/common', '@angular/core', '@angular/forms', '@angular/compiler', '@angular/platform-browser-dynamic']
    }
  }
});
