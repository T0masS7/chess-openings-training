import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Caminhos relativos: a app funciona em qualquer subpasta (ex.: GitHub Pages).
  base: './',
  test: { include: ['testes/**/*.test.ts'] },
});
