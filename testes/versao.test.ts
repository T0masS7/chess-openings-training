import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { VERSAO } from '../src/versao.ts';

const ler = (ficheiro: string) => JSON.parse(readFileSync(new URL(`../${ficheiro}`, import.meta.url), 'utf8'));

it('a versão que a app mostra é a do package.json', () => {
  expect(VERSAO).toMatch(/^\d+\.\d+\.\d+$/);
  expect(VERSAO).toBe(ler('package.json').version);
  expect(VERSAO).toBe(ler('package-lock.json').version);
});
