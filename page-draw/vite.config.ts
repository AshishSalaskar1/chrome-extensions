import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

// Content script and service worker are built separately as self-contained
// classic scripts: executeScript injects the content script without module support.
export default defineConfig(({ mode }) => {
  const entry = mode === 'background' ? 'src/background.ts' : 'src/content/index.ts';
  const name = mode === 'background' ? 'background' : 'content';
  return {
    publicDir: mode === 'content' ? 'public' : false,
    build: {
      outDir: 'dist',
      emptyOutDir: mode === 'content',
      minify: false,
      target: 'es2022',
      lib: {
        entry: resolve(__dirname, entry),
        formats: ['iife'],
        name: `pageDraw_${name}`,
        fileName: () => `${name}.js`,
      },
    },
    test: { environment: 'node' },
  };
});
