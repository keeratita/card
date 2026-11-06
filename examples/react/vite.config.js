import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative asset URLs so the built demo works from any subpath — GitHub
  // Pages serves it under /<repo>/examples/react/, not the domain root.
  base: './',
  server: {
    port: 3001,
  },
});