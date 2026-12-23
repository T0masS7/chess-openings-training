import { expect, it } from 'vitest';
import { corDoEvento } from '../src/interface/barra-desenho.ts';

it.each([
  [{}, 'green'],
  [{ shiftKey: true }, 'red'],
  [{ ctrlKey: true }, 'red'],
  [{ altKey: true }, 'blue'],
  [{ shiftKey: true, altKey: true }, 'yellow'],
])('as teclas %o dão a cor do Lichess', (teclas, cor) => {
  expect(corDoEvento(teclas, 'green')).toBe(cor);
});

it('sem teclas, usa a cor escolhida', () => {
  expect(corDoEvento({}, 'blue')).toBe('blue');
});
