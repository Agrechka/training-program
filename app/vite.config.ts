import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// GitHub Pages serves the app under /<repo>/; set VITE_BASE at build time (OV-13).
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [svelte()],
  test: { environment: 'node', include: ['test/**/*.test.ts'] },
});
