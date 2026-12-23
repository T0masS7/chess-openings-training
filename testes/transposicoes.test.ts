import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Jogo } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';

const london = new Repertorio(
  lerAbertura(readFileSync(new URL('../aberturas/london.pgn', import.meta.url), 'utf8'), 'london.pgn'),
);

/** Joga os lances e diz o que o repertório manda jogar a seguir. */
function aSeguir(lances: string): string[] {
  const jogo = new Jogo();
  for (const san of lances.split(' ')) expect(jogo.jogarSan(san), san).toBeTruthy();
  return london.jogadasEm(jogo.chave).map((j) => j.san);
}

it.each([
  ['1...Cf6 e 2...d5 em vez de 1...d5 e 2...Cf6', 'd4 Nf6 Bf4 d5', 'e3'],
  ['...c5 antes de ...Cf6', 'd4 d5 Bf4 c5 e3 Nf6', 'c3'],
  ['...c5 antes de ...e6', 'd4 Nf6 Bf4 d5 e3 c5 c3 Nc6 Nd2 e6', 'Ngf3'],
  ['...d6 antes de ...O-O', 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 Be2 O-O h3 c5', 'c3'],
])('reconhece a posição por outra ordem: %s', (_, lances, esperado) => {
  expect(aSeguir(lances)).toEqual([esperado]);
});
